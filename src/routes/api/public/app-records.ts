/**
 * Etapa 5 — cadastros reais dos SaaS compilados. Rota pública: exige a sessão assinada do
 * cliente do app (mesma de /api/public/app-auth), só aceita tabelas criadas para o projeto
 * e grava sempre com o dono = conta do cliente. Nunca devolve linhas de outra conta.
 */
import { createFileRoute } from "@tanstack/react-router";
import { cleanRow, ownerMayReadClients, recordsRequest, recordTable } from "@/lib/app-records";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, authorization", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const reply = (data: unknown, status = 200) => Response.json(data, { status, headers: { ...cors, "Cache-Control": "no-store" } });
const MAX_BODY = 64_000;
/** Raised by the per-project effects trigger when an automatic deduction would leave a negative balance. */
const SHORT = "Quantidade maior que o disponível: o saldo ficaria negativo.";
const short = (e: { message?: string }) => /NX_INSUFFICIENT/.test(e.message ?? "");
/** Raised by the per-project guard when a saved record would break a rule written by the owner; the text is built by the compiler. */
const broken = (e: { message?: string } | null) => /NX_RULE (.{1,300})/.exec(e?.message ?? "")?.[1] ?? "";

export const Route = createFileRoute("/api/public/app-records")({
  server: { handlers: {
    OPTIONS: async () => new Response(null, { status: 204, headers: cors }),
    POST: async ({ request }) => {
      if (Number(request.headers.get("content-length")) > MAX_BODY) return reply({ error: "Registro muito grande" }, 413);
      const text = await request.text();
      if (new TextEncoder().encode(text).length > MAX_BODY) return reply({ error: "Registro muito grande" }, 413);
      let raw: unknown;
      try { raw = JSON.parse(text); } catch { return reply({ error: "Dados inválidos" }, 400); }
      const parsed = recordsRequest.safeParse(raw);
      if (!parsed.success) return reply({ error: "Dados inválidos" }, 400);
      const d = parsed.data;
      const secret = process.env["APP_AUTH_SECRET"];
      if (!secret) return reply({ error: "Serviço indisponível" }, 503);
      const { verifyToken } = await import("@/lib/app-auth");
      const claims = await verifyToken<{ u: string; p: string; k: string }>(request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "", secret);
      if (!claims || claims.k !== "s" || claims.p !== d.p) return reply({ error: "Entre novamente" }, 401);
      const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
      const { data: account } = await db.from("app_end_users").select("id").eq("id", claims.u).eq("project_id", d.p).maybeSingle();
      if (!account) return reply({ error: "Entre novamente" }, 401);
      const { consumeRateLimit } = await import("@/lib/security/rate-limit.server");
      const rl = await consumeRateLimit("api:public", `app-records:${account.id}`, { max: 240, windowSeconds: 60 });
      if (!rl.allowed) return reply({ error: "Muitas alterações seguidas. Tente em instantes." }, 429);
      const { data: project } = await db.from("ai_builder_projects").select("id,source_prompt").eq("id", d.p).is("deleted_at", null).maybeSingle();
      if (!project) return reply({ error: "App indisponível" }, 404);
      // Ordinary list/put/del remain account-scoped, including for the owner.
      // Only this separate read-only path can inspect clients, with explicit saved creator consent.
      if (d.a === "inspect") {
        const { appRole } = await import("@/lib/app-auth.server");
        if ((await appRole(d.p, account.id)) !== "owner" || !ownerMayReadClients(project.source_prompt ?? "")) return reply({ error: "Leitura dos clientes não autorizada neste app" }, 403);
      }
      // Só tabelas que o executor seguro criou para este projeto.
      const { data: versions } = await db.from("saas_schema_versions").select("created_tables").eq("project_id", d.p).eq("status", "applied");
      const owned = new Set((versions ?? []).flatMap((v) => (v as { created_tables: string[] | null }).created_tables ?? []));
      const slugs = d.a === "list" || d.a === "inspect" ? d.e : [d.e];
      if (slugs.some((s) => !owned.has(recordTable(d.p, s)))) return reply({ error: "Cadastro indisponível neste app" }, 404);
      const t = (s: string) => db.from(recordTable(d.p, s) as never);

      if (d.a === "inspect") {
        const rows: Record<string, unknown[]> = {};
        for (const s of d.e) {
          const { data, error } = await t(s).select("*").neq("user_id", account.id).order("created_at", { ascending: false }).limit(1000);
          if (error) return reply({ error: "Não foi possível carregar os registros" }, 500);
          rows[s] = ((data ?? []) as Array<Record<string, unknown>>).map(({ user_id: _u, ...r }) => r);
        }
        return reply({ ok: true, rows });
      }

      if (d.a === "list") {
        const rows: Record<string, unknown[]> = {};
        for (const s of d.e) {
          const { data, error } = await t(s).select("*").eq("user_id", account.id).order("created_at", { ascending: false }).limit(1000);
          if (error) { console.error("[app-records:list]", error.code); return reply({ error: "Não foi possível carregar" }, 500); }
          rows[s] = ((data ?? []) as Array<Record<string, unknown>>).map(({ user_id: _u, ...r }) => r);
        }
        // Alertas são opcionais em projetos que ainda não materializaram a tabela.
        // A ausência da relação não pode invalidar a leitura dos cadastros.
        const { data: alerts, error: alertError } = await db.from("nx_saas_alerts").select("entity,record_id,rule_id,message").eq("project_id", d.p).eq("user_id", account.id).eq("active", true).order("updated_at", { ascending: false }).limit(1000);
        if (alertError && !["42P01", "PGRST205"].includes(alertError.code ?? "")) return reply({ error: "Não foi possível carregar alertas" }, 500);
        return reply({ ok: true, rows, alerts: alerts ?? [] });
      }
      if (d.a === "del") {
        const { error } = await t(d.e).delete().eq("id", d.id).eq("user_id", account.id);
        if (error && short(error)) return reply({ error: SHORT }, 409);
        if (broken(error)) return reply({ error: broken(error) }, 409);
        return error ? reply({ error: error.code === "23503" ? "Remova os vínculos e anexos antes de excluir este registro." : "Não foi possível excluir" }, error.code === "23503" ? 409 : 500) : reply({ ok: true });
      }
      // put idempotente: atualiza a linha da própria conta; se não existir, cria com o dono forçado.
      const row = cleanRow(d.row);
      const up = await t(d.e).update(row as never).eq("id", d.id).eq("user_id", account.id).select("id,created_at");
      if (broken(up.error)) return reply({ error: broken(up.error) }, 409);
      if (up.error) return short(up.error) ? reply({ error: SHORT }, 409) : reply({ error: "Não foi possível salvar: confira os campos." }, 400);
      if ((up.data as unknown[] | null)?.length) return reply({ ok: true, row: (up.data as unknown[])[0] });
      const ins = await t(d.e).insert({ ...row, id: d.id, user_id: account.id } as never).select("id,created_at").single();
      if (ins.error && short(ins.error)) return reply({ error: SHORT }, 409);
      if (broken(ins.error)) return reply({ error: broken(ins.error) }, 409);
      if (ins.error) return reply({ error: ins.error.code === "23505" ? "Registro inválido" : "Não foi possível salvar: confira os campos." }, ins.error.code === "23505" ? 409 : 400);
      return reply({ ok: true, row: ins.data });
    },
  } },
});
