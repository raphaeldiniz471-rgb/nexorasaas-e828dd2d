import { createFileRoute } from "@tanstack/react-router";
import { markPaidIfApproved as _ntMarkPaid } from "@/lib/nexoratreinar/treinar.server";

// Webhook do Mercado Pago: nunca confia no corpo; reconsulta o pagamento na API antes de liberar.
export const Route = createFileRoute("/api/public/treinar-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const url = new URL(request.url);
        const body: any = await request.json().catch(() => ({}));
        const type = body?.type ?? url.searchParams.get("type") ?? url.searchParams.get("topic");
        const id = String(body?.data?.id ?? url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? "").replace(/\D/g, "");
        if (type === "payment" && id) await _ntMarkPaid(id).catch((e) => console.error("[treinar webhook]", e));
        return new Response("ok");
      },
    },
  },
});
