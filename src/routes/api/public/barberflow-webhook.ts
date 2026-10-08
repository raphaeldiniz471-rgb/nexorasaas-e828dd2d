import { createFileRoute } from "@tanstack/react-router";
import { bfSyncPayment } from "@/lib/barberflow/bf.server";

// Webhook Mercado Pago: ignora o corpo e reconsulta o pagamento na API antes de qualquer mudança.
export const Route = createFileRoute("/api/public/barberflow-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const url = new URL(request.url);
        const body: any = await request.json().catch(() => ({}));
        const type = body?.type ?? url.searchParams.get("type") ?? url.searchParams.get("topic");
        const id = String(body?.data?.id ?? url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? "").replace(/\D/g, "");
        if (type === "payment" && id) await bfSyncPayment(id).catch((e) => console.error("[barberflow webhook]", e));
        return new Response("ok");
      },
    },
  },
});
