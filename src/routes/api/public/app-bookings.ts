/**
 * Canal de Agenda: GET devolve só intervalos ocupados (sem dados do cliente);
 * POST grava o horário — o banco recusa conflito (gatilho com trava). 10 reservas/hora por rede+app.
 */
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const ipOf = (r: Request) => r.headers.get("cf-connecting-ip") ?? r.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";

const body = z.object({
  p: z.string().uuid(),
  sv: z.string().trim().min(1).max(120),
  pr: z.string().trim().max(60).default(""),
  at: z.number().int(),
  min: z.number().int().min(10).max(480),
  n: z.string().trim().min(2).max(80),
  t: z.string().regex(/^\d{10,13}$/),
});

export const Route = createFileRoute("/api/public/app-bookings")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: cors }),
      GET: async ({ request }) => {
        const p = z.string().uuid().safeParse(new URL(request.url).searchParams.get("p"));
        if (!p.success) return json({ ok: false }, 400);
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data } = await supabaseAdmin.from("nx_app_bookings").select("pro,starts_at,minutes")
          .eq("project_id", p.data).neq("status", "cancelado").gte("starts_at", new Date(Date.now() - 86400_000).toISOString())
          .lte("starts_at", new Date(Date.now() + 15 * 86400_000).toISOString()).limit(1000);
        return json({ ok: true, taken: (data ?? []).map((b) => ({ pro: b.pro, at: Date.parse(b.starts_at), min: b.minutes })) });
      },
      POST: async ({ request }) => {
        const r = body.safeParse(await request.json().catch(() => null));
        if (!r.success) return json({ ok: false }, 400);
        const d = r.data, ip = ipOf(request);
        if (d.at < Date.now() - 60_000 || d.at > Date.now() + 60 * 86400_000) return json({ ok: false }, 400);
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: proj } = await supabaseAdmin.from("ai_builder_projects").select("id").eq("id", d.p).maybeSingle();
        if (!proj) return json({ ok: false }, 404);
        const { count } = await supabaseAdmin.from("nx_app_bookings").select("id", { count: "exact", head: true })
          .eq("project_id", d.p).eq("ip", ip).gte("created_at", new Date(Date.now() - 3600_000).toISOString());
        if ((count ?? 0) >= 10) return json({ ok: false, error: "limite" }, 429);
        const { error } = await supabaseAdmin.from("nx_app_bookings").insert({
          project_id: d.p, service: d.sv, pro: d.pr, starts_at: new Date(d.at).toISOString(), minutes: d.min,
          ends_at: new Date(d.at + d.min * 60_000).toISOString(), customer_name: d.n, customer_phone: d.t, ip,
        });
        if (error) return json({ ok: false, error: error.code === "23P01" ? "ocupado" : "erro" }, error.code === "23P01" ? 409 : 500);
        const { dispatchAppWebhook } = await import("@/lib/app-webhooks.server");
        await dispatchAppWebhook(d.p, "booking.created", { service: d.sv, pro: d.pr, starts_at: new Date(d.at).toISOString(), minutes: d.min, customer_name: d.n, customer_phone: d.t, status: "confirmado" });
        return json({ ok: true });
      },
    },
  },
});
