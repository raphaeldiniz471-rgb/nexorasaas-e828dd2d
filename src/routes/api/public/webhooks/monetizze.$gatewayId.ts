// Monetizze webhook — validates `chave` field (or `verificador` header) against webhook_secret.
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

export const Route = createFileRoute("/api/public/webhooks/monetizze/$gatewayId")({
  server: {
    handlers: {
      OPTIONS: async () => optionsResponse(),
      POST: async ({ request, params }) => {
        const gateway = await loadGateway(params.gatewayId, "monetizze");
        if (!gateway) return rejectWebhook("monetizze", params.gatewayId, null, "unknown_gateway");

        const payload = await parseBody(request);

        if (!gateway.webhook_secret)
          return rejectWebhook("monetizze", params.gatewayId, gateway.user_id, "secret_not_configured");
        {
          const chave = String(payload.chave ?? "") || (request.headers.get("verificador") ?? "");
          if (!safeEqual(chave, gateway.webhook_secret)) {
            return rejectWebhook("monetizze", params.gatewayId, gateway.user_id, "invalid_chave");
          }
        }

        const venda = (payload.venda as Record<string, unknown>) ?? payload;
        const comprador = (payload.comprador as Record<string, string>) ?? {};
        const produto = (payload.produto as Record<string, string>) ?? {};

        const codigo = String((venda as { codigo?: string }).codigo ?? payload.id ?? "");
        const eventId = String(payload.evento_id ?? codigo);
        const eventType = String(payload.evento ?? (venda as { status?: string }).status ?? "");

        const fresh = await recordEvent(gateway.user_id, "monetizze", eventId, eventType, payload);
        if (!fresh) return jsonResponse({ ok: true, duplicate: true });

        const amount = Number((venda as { valor?: number }).valor ?? payload.valor ?? 0);
        await upsertSale(gateway.user_id, "monetizze", {
          external_id: codigo || eventId,
          event_id: eventId,
          event_type: eventType,
          status: mapStatus(String((venda as { status?: string }).status ?? eventType)),
          amount: isFinite(amount) ? amount : 0,
          product_name: produto.nome ?? "Monetizze product",
          customer_name: comprador.nome,
          customer_email: comprador.email,
          payment_method:
            String((venda as { formapagamento?: string }).formapagamento ?? "") || undefined,
        });

        return jsonResponse({ ok: true });
      },
    },
  },
});
