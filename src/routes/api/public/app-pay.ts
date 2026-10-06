import { createFileRoute } from "@tanstack/react-router";

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type" } });

export const Route = createFileRoute("/api/public/app-pay")({
  server: {
    handlers: {
      OPTIONS: async () => json({}),
      POST: async ({ request }) => {
        const url = new URL(request.url);
        const pay = await import("@/lib/nexora-engine-v2/payments.server");
        const body = (await request.json().catch(() => ({}))) as Record<string, any>;
        // Webhook do provedor: status reconsultado no provedor, nunca aceito do corpo.
        if (url.searchParams.get("webhook")) {
          const app = url.searchParams.get("app") ?? "";
          if (!app) return json({ ok: false }, 400);
          return json({ ok: true, result: await pay.confirmFromWebhookV2(app, body) });
        }
        // Comprador logado pede o link de pagamento do próprio pedido.
        const token = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
        const appId = String(body.app ?? ""), orderId = String(body.order ?? "");
        if (!token || !appId || !orderId) return json({ ok: false, error: "dados ausentes" }, 400);
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: u } = await supabaseAdmin.auth.getUser(token);
        if (!u?.user) return json({ ok: false, error: "faça login" }, 401);
        const { data: o } = await supabaseAdmin.from("nx_app_orders" as never).select("id,items,total,status,user_id").eq("id", orderId).eq("app_id", appId).maybeSingle();
        const order = o as { id: string; items: Array<{ name: string }>; total: number; status: string; user_id: string } | null;
        if (!order || order.user_id !== u.user.id) return json({ ok: false, error: "pedido não encontrado" }, 404);
        if (order.status !== "Aguardando pagamento") return json({ ok: false, error: "pedido já processado" }, 409);
        const ret = String(body.returnUrl ?? "").startsWith("https://") ? String(body.returnUrl) : url.origin;
        try {
          const r = await pay.createCheckoutV2({ appId, orderId, title: (order.items ?? []).map((i) => i.name).join(", ").slice(0, 120) || "Pedido", total: Number(order.total), email: u.user.email ?? null, origin: url.origin, returnUrl: ret });
          await supabaseAdmin.from("nx_app_orders" as never).update({ pay_ref: r.ref } as never).eq("id", orderId);
          return json({ ok: true, url: r.url });
        } catch (e) {
          console.warn("[app-pay]", (e as Error).message);
          return json({ ok: false, error: "não foi possível gerar o pagamento" }, 502);
        }
      },
    },
  },
});
