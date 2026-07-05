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
        if (!gateway) return jsonResponse({ error: "unknown gateway" }, 404);

        const sigHeader = request.headers.get("stripe-signature") ?? "";
        const parts = Object.fromEntries(
          sigHeader.split(",").map((p) => {
            const [k, ...rest] = p.trim().split("=");
            return [k, rest.join("=")];
          }),
        );

        if (!gateway.webhook_secret)
          return jsonResponse({ error: "webhook secret not configured" }, 401);
        {
          const t = parts.t;
          const v1 = parts.v1;
          if (!t || !v1) return jsonResponse({ error: "missing signature" }, 401);
          // tolerance: 5 min
          const age = Math.abs(Date.now() / 1000 - Number(t));
          if (!Number.isFinite(age) || age > 300)
            return jsonResponse({ error: "stale signature" }, 401);
          const expected = hmacHex(gateway.webhook_secret, `${t}.${body}`);
          if (!safeEqual(expected, v1)) return jsonResponse({ error: "invalid signature" }, 401);
        }

        let payload: Record<string, unknown> = {};
        try {
          payload = JSON.parse(body);
        } catch {
          return jsonResponse({ error: "invalid json" }, 400);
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
