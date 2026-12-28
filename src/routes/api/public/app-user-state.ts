import { createFileRoute } from "@tanstack/react-router";
import { userStateRequest } from "@/lib/app-user-state";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, authorization", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const reply = (data: unknown, status = 200) => Response.json(data, { status, headers: { ...cors, "Cache-Control": "no-store" } });

export const Route = createFileRoute("/api/public/app-user-state")({
  server: { handlers: {
    OPTIONS: async () => new Response(null, { status: 204, headers: cors }),
    POST: async ({ request }) => {
      if (Number(request.headers.get("content-length")) > 150000) return reply({ error: "Registro muito grande" }, 413);
      const text = await request.text();
      if (new TextEncoder().encode(text).length > 150000) return reply({ error: "Registro muito grande" }, 413);
      let raw: unknown;
      try { raw = JSON.parse(text); } catch { return reply({ error: "Dados inválidos" }, 400); }
      const parsed = userStateRequest.safeParse(raw);
      if (!parsed.success) return reply({ error: "Dados inválidos" }, 400);
      const token = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
      const secret = process.env.APP_AUTH_SECRET;
      if (!secret) return reply({ error: "Serviço indisponível" }, 503);
      const { verifyToken } = await import("@/lib/app-auth");
      const claims = await verifyToken<{ u: string; p: string; k: string }>(token, secret);
      const d = parsed.data;
      if (!claims || claims.k !== "s" || claims.p !== d.p) return reply({ error: "Entre novamente" }, 401);
      const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
      const { data: account } = await db.from("app_end_users").select("id").eq("id", claims.u).eq("project_id", d.p).maybeSingle();
      if (!account) return reply({ error: "Entre novamente" }, 401);
      if (d.a === "read") {
        const { data, error } = await db.from("nx_app_user_state").select("key,value,updated_at").eq("project_id", d.p).eq("end_user_id", account.id).limit(1000);
        return error ? reply({ error: "Não foi possível carregar" }, 500) : reply({ ok: true, entries: data });
      }
      if (!d.key || d.value === undefined || !d.mutation) return reply({ error: "Dados inválidos" }, 400);
      const { error } = await db.rpc("nx_app_user_state_write", { p_project: d.p, p_user: account.id, p_key: d.key, p_value: d.value, p_mutation: d.mutation });
      return error ? reply({ error: "Não foi possível salvar" }, 500) : reply({ ok: true });
    },
  } },
});