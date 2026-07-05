// Hotmart webhook — validates `x-hotmart-hottok` header against webhook_secret (Hottok).
import { createFileRoute } from "@tanstack/react-router";
import {
  jsonResponse,
  loadGateway,
  mapStatus,
  optionsResponse,
  recordEvent,
  rejectWebhook,
  safeEqual,
  upsertSale,
} from "@/lib/payment-webhooks.server";

export const Route = createFileRoute("/api/public/webhooks/hotmart/$gatewayId")({
  server: {
    handlers: {
      OPTIONS: async () => optionsResponse(),
      POST: async ({ request, params }) => {
        const body = await request.text();
        const gateway = await loadGateway(params.gatewayId, "hotmart");
        if (!gateway) return rejectWebhook("hotmart", params.gatewayId, null, "unknown_gateway");

        if (!gateway.webhook_secret)
          return rejectWebhook("hotmart", params.gatewayId, gateway.user_id, "secret_not_configured");
        {
          const hottok = request.headers.get("x-hotmart-hottok") ?? "";
          if (!safeEqual(hottok, gateway.webhook_secret)) {
            return rejectWebhook("hotmart", params.gatewayId, gateway.user_id, "invalid_hottok");
          }
        }

        let payload: Record<string, unknown> = {};
        try {
          payload = JSON.parse(body);
        } catch {
          return rejectWebhook("hotmart", params.gatewayId, gateway.user_id, "invalid_json");
        }

        const data = (payload.data as Record<string, unknown>) ?? {};
        const purchase = (data.purchase as Record<string, unknown>) ?? {};
        const buyer = (data.buyer as Record<string, string>) ?? {};
        const product = (data.product as Record<string, string>) ?? {};
        const transaction = String(
          (purchase.transaction as string) ?? (payload.id as string) ?? "",
        );
        const eventId = String((payload.id as string) ?? transaction);
        const eventType = String(payload.event ?? "");

        const fresh = await recordEvent(gateway.user_id, "hotmart", eventId, eventType, payload);
        if (!fresh) return jsonResponse({ ok: true, duplicate: true });

        const price = (purchase.price as Record<string, number>) ?? {};
        const amount = Number(price.value ?? 0);

        await upsertSale(gateway.user_id, "hotmart", {
          external_id: transaction || eventId,
          event_id: eventId,
          event_type: eventType,
          status: eventType.toUpperCase().includes("REFUND")
            ? "refunded"
            : eventType.toUpperCase().includes("CHARGEBACK")
              ? "chargeback"
              : mapStatus(String(purchase.status ?? "")),
          amount: isFinite(amount) ? amount : 0,
          product_name: product.name ?? "Hotmart product",
          customer_name: buyer.name,
          customer_email: buyer.email,
          payment_method:
            String((purchase.payment as Record<string, string>)?.type ?? "") || undefined,
        });

        return jsonResponse({ ok: true });
      },
    },
  },
});
