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
        if (!gateway) return jsonResponse({ error: "unknown gateway" }, 404);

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
          return jsonResponse({ error: "invalid json" }, 400);
        }
        const dataId = (payload?.data as { id?: string | number })?.id ?? "";

        if (!gateway.webhook_secret)
          return jsonResponse({ error: "webhook secret not configured" }, 401);
        {
          if (!parts.ts || !parts.v1) return jsonResponse({ error: "missing signature" }, 401);
          const manifest = `id:${dataId};request-id:${requestId};ts:${parts.ts};`;
          const expected = hmacHex(gateway.webhook_secret, manifest);
          if (!safeEqual(expected, parts.v1))
            return jsonResponse({ error: "invalid signature" }, 401);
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
