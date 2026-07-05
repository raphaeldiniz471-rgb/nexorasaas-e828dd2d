// Mercado Pago webhook
// Docs: https://www.mercadopago.com/developers/en/docs/your-integrations/notifications/webhooks
import { createFileRoute } from "@tanstack/react-router";
import {
  hmacHex,
  jsonResponse,
  loadGateway,
  mapStatus,
  optionsResponse,
  recordEvent,
  rejectWebhook,
  safeEqual,
  upsertSale,
} from "@/lib/payment-webhooks.server";

export const Route = createFileRoute("/api/public/webhooks/mercadopago/$gatewayId")({
  server: {
    handlers: {
      OPTIONS: async () => optionsResponse(),
      POST: async ({ request, params }) => {
        const body = await request.text();
        const gateway = await loadGateway(params.gatewayId, "mercadopago");
        if (!gateway) return rejectWebhook("mercadopago", params.gatewayId, null, "unknown_gateway");

        // Verify x-signature (ts=..., v1=...)
        const sigHeader = request.headers.get("x-signature") ?? "";
        const requestId = request.headers.get("x-request-id") ?? "";
        const parts = Object.fromEntries(
          sigHeader.split(",").map((p) => p.trim().split("=") as [string, string]),
        );
        let payload: Record<string, unknown> = {};
        try {
          payload = JSON.parse(body);
        } catch {
          return rejectWebhook("mercadopago", params.gatewayId, gateway.user_id, "invalid_json");
        }
        const dataId = (payload?.data as { id?: string | number })?.id ?? "";

        if (!gateway.webhook_secret)
          return rejectWebhook("mercadopago", params.gatewayId, gateway.user_id, "secret_not_configured");
        {
          if (!parts.ts || !parts.v1)
            return rejectWebhook("mercadopago", params.gatewayId, gateway.user_id, "missing_signature");
          // replay protection: reject signatures older than 5 min
          const age = Math.abs(Date.now() / 1000 - Number(parts.ts) / 1000);
          if (!Number.isFinite(age) || age > 300)
            return rejectWebhook("mercadopago", params.gatewayId, gateway.user_id, "stale_signature", { age });
          const manifest = `id:${dataId};request-id:${requestId};ts:${parts.ts};`;
          const expected = hmacHex(gateway.webhook_secret, manifest);
          if (!safeEqual(expected, parts.v1))
            return rejectWebhook("mercadopago", params.gatewayId, gateway.user_id, "invalid_signature");
        }

        const eventId = String(payload.id ?? `mp-${parts.ts ?? ""}-${dataId}`);
        const fresh = await recordEvent(
          gateway.user_id,
          "mercadopago",
          eventId,
          String(payload.type ?? ""),
          payload,
        );
        if (!fresh) return jsonResponse({ ok: true, duplicate: true });

        // Optional: fetch payment details via access_token (skipped here; rely on payload)
        const status = mapStatus(
          ((payload as { action?: string }).action ?? "").includes("updated")
            ? "pending"
            : "pending",
        );
        await upsertSale(gateway.user_id, "mercadopago", {
          external_id: String(dataId || eventId),
          event_id: eventId,
          status,
          amount: 0,
          product_name: "Mercado Pago payment",
        });

        return jsonResponse({ ok: true });
      },
    },
  },
});
