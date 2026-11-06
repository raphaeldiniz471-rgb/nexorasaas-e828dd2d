/**
 * Canal Transacional: pedidos/assinaturas/reservas dos apps de abas vão para o banco do dono.
 * Pedido nasce sempre pendente/aguardando pagamento — nunca "pago" pelo cliente.
 * Limites: 30 pedidos/hora por rede+app; itens e valores com teto.
 */
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const ipOf = (r: Request) => r.headers.get("cf-connecting-ip") ?? r.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";

const body = z.object({
  p: z.string().uuid(),
  c: z.string().regex(/^P[A-Z0-9]{4,16}$/),
  k: z.enum(["order", "plan", "reserve"]),
  m: z.enum(["pix", "whatsapp", "manual"]),
  s: z.string().min(10).max(1000).optional(),
  it: z.array(z.object({ i: z.string().trim().min(1).max(120), v: z.number().min(0).max(100000), q: z.number().int().min(1).max(99) })).min(1).max(40),
});

export const Route = createFileRoute("/api/public/app-orders")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: cors }),
      POST: async ({ request }) => {
        const r = body.safeParse(await request.json().catch(() => null));
        if (!r.success) return json({ ok: false }, 400);
        const d = r.data, ip = ipOf(request);
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: proj } = await supabaseAdmin.from("ai_builder_projects").select("id").eq("id", d.p).maybeSingle();
        if (!proj) return json({ ok: false }, 404);
        const { count } = await supabaseAdmin.from("nx_app_tab_orders").select("id", { count: "exact", head: true })
          .eq("project_id", d.p).eq("ip", ip).gte("created_at", new Date(Date.now() - 3600_000).toISOString());
        if ((count ?? 0) >= 30) return json({ ok: false, error: "limite" }, 429);
        let uid: string | null = null, name: string | null = null;
        if (d.s) {
          try {
            const { verifyToken } = await import("@/lib/app-auth");
            const t = await verifyToken<{ u: string; p: string; k: string }>(d.s, process.env.APP_AUTH_SECRET ?? "");
            if (t && t.k === "s" && t.p === d.p) {
              const { data: u } = await supabaseAdmin.from("app_end_users").select("id,name").eq("id", t.u).eq("project_id", d.p).maybeSingle();
              if (u) { uid = u.id; name = u.name; }
            }
          } catch { /* sessão inválida: pedido segue anônimo */ }
        }
        const total = Math.round(d.it.reduce((s, x) => s + x.v * x.q, 0) * 100) / 100;
        const { error } = await supabaseAdmin.from("nx_app_tab_orders").insert({
          project_id: d.p, code: d.c, kind: d.k, method: d.m, items: d.it, total, ip, end_user_id: uid, customer_name: name,
          status: d.m === "pix" ? "aguardando_pagamento" : "pendente",
        });
        if (error) return json({ ok: false }, error.code === "23505" ? 409 : 500);
        const { dispatchAppWebhook } = await import("@/lib/app-webhooks.server");
        await dispatchAppWebhook(d.p, "order.created", { code: d.c, kind: d.k, method: d.m, items: d.it, total, customer_name: name, status: d.m === "pix" ? "aguardando_pagamento" : "pendente" });
        return json({ ok: true, code: d.c });
      },
    },
  },
});
