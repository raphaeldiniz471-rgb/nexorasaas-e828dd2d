// Eduzz webhook — validates `api_key` field in the payload against webhook_secret.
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

async function parseBody(request: Request): Promise<Record<string, unknown>> {
  const ct = request.headers.get("content-type") ?? "";
  if (ct.includes("application/json")) {
    try {
      return await request.json();
    } catch {
      return {};
    }
  }
  const form = await request.formData();
  const out: Record<string, unknown> = {};
  form.forEach((v, k) => {
    out[k] = typeof v === "string" ? v : v.name;
  });
  return out;
}

export const Route = createFileRoute("/api/public/webhooks/eduzz/$gatewayId")({
  server: {
    handlers: {
      OPTIONS: async () => optionsResponse(),
      POST: async ({ request, params }) => {
        const gateway = await loadGateway(params.gatewayId, "eduzz");
        if (!gateway) return rejectWebhook("eduzz", params.gatewayId, null, "unknown_gateway");

        const payload = await parseBody(request);

        if (!gateway.webhook_secret)
          return rejectWebhook("eduzz", params.gatewayId, gateway.user_id, "secret_not_configured");
        {
          const apiKey = String(payload.api_key ?? payload.apiKey ?? "");
          if (!safeEqual(apiKey, gateway.webhook_secret)) {
            return rejectWebhook("eduzz", params.gatewayId, gateway.user_id, "invalid_api_key");
          }
        }

        const transCod = String(payload.trans_cod ?? payload.id ?? "");
        const eventId = String(payload.event_id ?? transCod);
        const eventType = String(payload.trans_status ?? payload.event ?? "");

        const fresh = await recordEvent(gateway.user_id, "eduzz", eventId, eventType, payload);
        if (!fresh) return jsonResponse({ ok: true, duplicate: true });

        const amount = Number(payload.trans_value ?? payload.value ?? 0);
        await upsertSale(gateway.user_id, "eduzz", {
          external_id: transCod || eventId,
          event_id: eventId,
          event_type: eventType,
          status: mapStatus(String(payload.trans_status ?? "")),
          amount: isFinite(amount) ? amount : 0,
          product_name: String(payload.product_name ?? payload.content_title ?? "Eduzz product"),
          customer_name: String(payload.client_name ?? "") || undefined,
          customer_email: String(payload.client_email ?? "") || undefined,
          payment_method: String(payload.trans_paymentmethod ?? "") || undefined,
        });

        return jsonResponse({ ok: true });
      },
    },
  },
});
