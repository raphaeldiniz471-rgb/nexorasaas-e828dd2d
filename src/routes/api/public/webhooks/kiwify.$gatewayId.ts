// Kiwify webhook — validates query string `signature` (HMAC-SHA1 of raw body w/ webhook_secret).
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

export const Route = createFileRoute("/api/public/webhooks/kiwify/$gatewayId")({
  server: {
    handlers: {
      OPTIONS: async () => optionsResponse(),
      POST: async ({ request, params }) => {
        const url = new URL(request.url);
        const sigQuery = url.searchParams.get("signature") ?? "";
        const body = await request.text();
        const gateway = await loadGateway(params.gatewayId, "kiwify");
        if (!gateway) return rejectWebhook("kiwify", params.gatewayId, null, "unknown_gateway");

        if (!gateway.webhook_secret)
          return rejectWebhook("kiwify", params.gatewayId, gateway.user_id, "secret_not_configured");
        {
          const expected = hmacHex(gateway.webhook_secret, body, "sha1");
          if (!safeEqual(expected, sigQuery))
            return rejectWebhook("kiwify", params.gatewayId, gateway.user_id, "invalid_signature");
        }

        let payload: Record<string, unknown> = {};
        try {
          payload = JSON.parse(body);
        } catch {
          return rejectWebhook("kiwify", params.gatewayId, gateway.user_id, "invalid_json");
        }

        const orderId = String((payload.order_id as string) ?? (payload.id as string) ?? "");
        const eventId = String((payload.webhook_event_id as string) ?? orderId);
        const eventType = String(payload.webhook_event_type ?? payload.order_status ?? "");

        const fresh = await recordEvent(gateway.user_id, "kiwify", eventId, eventType, payload);
        if (!fresh) return jsonResponse({ ok: true, duplicate: true });

        const customer = (payload.Customer as Record<string, string>) ?? {};
        const commissions = (payload.Commissions as Record<string, unknown>) ?? {};
        const product = (payload.Product as Record<string, string>) ?? {};
        const amount =
          Number((commissions.charge_amount as number) ?? (payload.charge_amount as number) ?? 0) /
          100;

        await upsertSale(gateway.user_id, "kiwify", {
          external_id: orderId || eventId,
          event_id: eventId,
          status: mapStatus(String(payload.order_status ?? eventType)),
          amount: isFinite(amount) ? amount : 0,
          product_name: product.product_name ?? "Kiwify product",
          customer_name: customer.full_name,
          customer_email: customer.email,
          payment_method: String(payload.payment_method ?? "") || undefined,
        });

        return jsonResponse({ ok: true });
      },
    },
  },
});
