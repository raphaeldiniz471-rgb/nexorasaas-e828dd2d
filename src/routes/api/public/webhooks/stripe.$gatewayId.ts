// Stripe webhook — verifies stripe-signature header (t=,v1=) with webhook_secret.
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
  type NormalizedSale,
} from "@/lib/payment-webhooks.server";

export const Route = createFileRoute("/api/public/webhooks/stripe/$gatewayId")({
  server: {
    handlers: {
      OPTIONS: async () => optionsResponse(),
      POST: async ({ request, params }) => {
        const body = await request.text();
        const gateway = await loadGateway(params.gatewayId, "stripe");
        if (!gateway) return rejectWebhook("stripe", params.gatewayId, null, "unknown_gateway");

        const sigHeader = request.headers.get("stripe-signature") ?? "";
        const parts = Object.fromEntries(
          sigHeader.split(",").map((p) => {
            const [k, ...rest] = p.trim().split("=");
            return [k, rest.join("=")];
          }),
        );

        if (!gateway.webhook_secret)
          return rejectWebhook("stripe", params.gatewayId, gateway.user_id, "secret_not_configured");
        {
          const t = parts.t;
          const v1 = parts.v1;
          if (!t || !v1)
            return rejectWebhook("stripe", params.gatewayId, gateway.user_id, "missing_signature");
          // tolerance: 5 min (replay protection)
          const age = Math.abs(Date.now() / 1000 - Number(t));
          if (!Number.isFinite(age) || age > 300)
            return rejectWebhook("stripe", params.gatewayId, gateway.user_id, "stale_signature", { age });
          const expected = hmacHex(gateway.webhook_secret, `${t}.${body}`);
          if (!safeEqual(expected, v1))
            return rejectWebhook("stripe", params.gatewayId, gateway.user_id, "invalid_signature");
        }

        let payload: Record<string, unknown> = {};
        try {
          payload = JSON.parse(body);
        } catch {
          return rejectWebhook("stripe", params.gatewayId, gateway.user_id, "invalid_json");
        }
        const eventId = String(payload.id ?? crypto.randomUUID());
        const eventType = String(payload.type ?? "");

        const fresh = await recordEvent(gateway.user_id, "stripe", eventId, eventType, payload);
        if (!fresh) return jsonResponse({ ok: true, duplicate: true });

        const obj = ((payload.data as { object?: Record<string, unknown> })?.object ??
          {}) as Record<string, unknown>;
        const amount = Number(obj.amount_total ?? obj.amount_received ?? obj.amount ?? 0) / 100;
        const sale: NormalizedSale = {
          external_id: String(obj.id ?? eventId),
          event_id: eventId,
          event_type: eventType,
          status: eventType.includes("refund")
            ? "refunded"
            : eventType.includes("failed")
              ? "refused"
              : mapStatus(String(obj.status ?? "")),
          amount: isFinite(amount) ? amount : 0,
          product_name: String((obj.description as string) ?? "Stripe payment"),
          customer_email: String((obj.customer_email as string) ?? "") || undefined,
          payment_method: String((obj.payment_method_types as string[])?.[0] ?? "") || undefined,
        };
        await upsertSale(gateway.user_id, "stripe", sale);
        return jsonResponse({ ok: true });
      },
    },
  },
});
