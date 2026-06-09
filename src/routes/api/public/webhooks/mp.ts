import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/webhooks/mp")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = process.env.MP_ACCESS_TOKEN;
        if (!token) return new Response("no token", { status: 500 });

        let payload: { type?: string; action?: string; data?: { id?: string } } = {};
        try { payload = await request.json(); } catch { /* ignore */ }
        const url = new URL(request.url);
        const type = payload.type || payload.action?.split(".")[0] || url.searchParams.get("type") || url.searchParams.get("topic") || "";
        const id = payload.data?.id || url.searchParams.get("id") || url.searchParams.get("data.id");
        if (!id) return new Response("ok");

        if (type.startsWith("preapproval")) {
          const r = await fetch(`https://api.mercadopago.com/preapproval/${id}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          const pa = (await r.json()) as { status?: string; external_reference?: string };
          if (pa.external_reference) {
            const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
            const plan = pa.status === "authorized" ? "pro" : "free";
            await supabaseAdmin.from("profiles").update({ plan }).eq("id", pa.external_reference);
          }
        }
        return new Response("ok");
      },
      GET: async () => new Response("ok"),
    },
  },
});
