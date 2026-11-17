import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { advanceJob, jobProgress, type SaasJob, type StepRunner } from "./jobs";
import { guardRequirements, guardSchemaSql } from "./contract-guard";
import { parseRequirements, compileEntitySchema, type Requirements } from "../structure";

/** Classes que o runtime do SaaS injeta depois (não aparecem no HTML estático). */
const SAAS_RUNTIME_SELECTORS = [".nx-kb", ".nx-dg", ".nx-br", ".side", ".card", ".app", "#nx-main", "#nx-side"];

const runner: StepRunner = async (step, job) => {
  const prompt = String(job.data.prompt ?? "");
  const req = job.data.req as Requirements | undefined;
  if (step === "plan") {
    // IA projeta as entidades na 1ª tentativa; reparo ou falha da IA → leitor nativo.
    const { planSaasWithAi } = await import("./planner.server");
    const ai = job.repairs === 0 ? await planSaasWithAi(prompt) : null;
    return { ok: true, data: { req: ai ?? parseRequirements(prompt), planner: ai ? "ai" : "native" } };
  }
  if (step === "guard") { const g = guardRequirements(req!); return g.ok ? { ok: true } : { ok: false, issues: g.issues.map((i) => `${i.where}: ${i.fix}`), repairTo: "plan" }; }
  if (step === "schema") { const sql = compileEntitySchema(String(job.data.slug ?? "app"), req!.entities); return { ok: true, data: { sql } }; }
  if (step === "migrate") {
    const g = guardSchemaSql(String(job.data.sql ?? ""));
    if (!g.ok) return { ok: false, issues: g.issues.map((i) => `${i.where}: ${i.fix}`), repairTo: "schema" };
    const pid = job.data.projectId ? String(job.data.projectId) : "";
    if (!pid) return { ok: true };
    const { materializeEntityTables } = await import("../orchestrator.server");
    const m = await materializeEntityTables(pid, req!.entities);
    return m.ok ? { ok: true, data: { tables: m.tables } } : { ok: false, issues: [`banco: ${m.error}`], repairTo: "schema" };
  }
  if (step === "screens") {
    const screens = req!.routes.map((r) => r.label);
    const pid = job.data.projectId ? String(job.data.projectId) : "", uid = String(job.data.userId ?? "");
    if (!pid || !uid) return { ok: true, data: { screens } };
    // Liga a planta da IA ao app já criado: só o #nx-data muda (nova versão + publicada).
    const { applySaasPlan } = await import("./apply-plan");
    const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
    const { data: p } = await sb.from("ai_builder_projects").select("id,current_version_id").eq("id", pid).eq("user_id", uid).maybeSingle();
    const { data: v } = p?.current_version_id ? await sb.from("ai_builder_versions").select("html,version_number").eq("id", p.current_version_id).maybeSingle() : { data: null };
    const tables = (job.data.tables ?? null) as Record<string, string> | null;
    const html = v?.html ? applySaasPlan(String(v.html), req!, tables) : null;
    if (!html) return { ok: true, data: { screens } };
    const { data: nv } = await sb.from("ai_builder_versions").insert({ project_id: pid, user_id: uid, version_number: (v!.version_number ?? 0) + 1, html, prompt: "Planta do SaaS (IA)" } as never).select("id").single();
    if (nv) {
      await sb.from("ai_builder_projects").update({ current_version_id: (nv as { id: string }).id } as never).eq("id", pid).eq("user_id", uid);
      const { data: pubs } = await sb.from("published_sites").select("id,spec").eq("project_id", pid);
      for (const pub of (pubs ?? []) as Array<{ id: string; spec: { html?: string } | null }>) {
        const ph = pub.spec?.html ? applySaasPlan(pub.spec.html, req!, tables) : null;
        if (ph) await sb.from("published_sites").update({ spec: { ...pub.spec, html: ph } } as never).eq("id", pub.id);
      }
    }
    return { ok: true, data: { screens, applied: !!nv } };
  }
  if (step === "design") {
    // IA 2 (Construtora visual): desenha a identidade do SaaS sobre as classes reais; o núcleo segue com banco/ações. Falha → visual nativo.
    const pid = job.data.projectId ? String(job.data.projectId) : "", uid = String(job.data.userId ?? "");
    if (!pid || !uid) return { ok: true };
    const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
    const { data: p } = await sb.from("ai_builder_projects").select("id,name,current_version_id").eq("id", pid).eq("user_id", uid).maybeSingle();
    const { data: v } = p?.current_version_id ? await sb.from("ai_builder_versions").select("html,version_number").eq("id", p.current_version_id).maybeSingle() : { data: null };
    if (!v?.html || /id="nx-theme"/.test(String(v.html))) return { ok: true };
    const { collectSelectors, applyThemeCss } = await import("../shell");
    const { requestThemeCss } = await import("../shell.server");
    const sel = [...new Set([...collectSelectors(String(v.html)), ...SAAS_RUNTIME_SELECTORS])];
    const css = await requestThemeCss(`${prompt}\nSaaS web profissional (desktop com barra lateral e mobile): painel com KPIs, quadro Kanban (.nx-kb colunas e cartões arrastáveis), grade de cartões (.nx-dg), barras de análise (.nx-br), tabelas e formulários.`, String((p as { name?: string }).name ?? "SaaS"), "saas", sel);
    const r = applyThemeCss(String(v.html), css, sel);
    if (!r.applied) return { ok: true, data: { design: r.reason ?? "native" } };
    const { data: nv } = await sb.from("ai_builder_versions").insert({ project_id: pid, user_id: uid, version_number: (v.version_number ?? 0) + 1, html: r.html, prompt: "Visual do SaaS (IA)" } as never).select("id").single();
    if (nv) {
      await sb.from("ai_builder_projects").update({ current_version_id: (nv as { id: string }).id } as never).eq("id", pid).eq("user_id", uid);
      const { data: pubs } = await sb.from("published_sites").select("id,spec").eq("project_id", pid);
      for (const pub of (pubs ?? []) as Array<{ id: string; spec: { html?: string } | null }>) {
        const ph = pub.spec?.html ? applyThemeCss(pub.spec.html, css, sel) : null;
        if (ph?.applied) await sb.from("published_sites").update({ spec: { ...pub.spec, html: ph.html } } as never).eq("id", pub.id);
      }
    }
    return { ok: true, data: { design: "ai" } };
  }
  return { ok: true };
};

const view = (j: SaasJob) => ({ id: j.id, step: j.step, repairs: j.repairs, issues: j.issues, progress: jobProgress(j), screens: (j.data.screens as string[]) ?? [] });

export const startSaasJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { prompt: string; slug?: string; projectId?: string }) => ({ prompt: String(d.prompt).slice(0, 8000), slug: String(d.slug ?? "app").slice(0, 40), projectId: d.projectId && /^[0-9a-f-]{36}$/i.test(d.projectId) ? d.projectId : undefined }))
  .handler(async ({ data, context }) => {
    if (data.projectId) {
      const { data: own } = await context.supabase.from("ai_builder_projects").select("id").eq("id", data.projectId).eq("user_id", context.userId).maybeSingle();
      if (!own) throw new Error("Projeto não encontrado.");
    }
    const { data: row, error } = await context.supabase.from("nx_saas_jobs").insert({ user_id: context.userId, data: { prompt: data.prompt, slug: data.slug, projectId: data.projectId ?? null, userId: context.userId } }).select("id").single();
    if (error) throw new Error("Não foi possível iniciar.");
    return { id: row.id };
  });

export const advanceSaasJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => ({ id: String(d.id) }))
  .handler(async ({ data, context }) => {
    const { data: r } = await context.supabase.from("nx_saas_jobs").select("*").eq("id", data.id).maybeSingle();
    if (!r) throw new Error("Não encontrado.");
    const job: SaasJob = { id: r.id, step: r.step as SaasJob["step"], repairs: r.repairs, data: (r.data ?? {}) as Record<string, unknown>, issues: (r.issues ?? []) as string[], startedAt: 0, updatedAt: 0 };
    const j = job.step === "done" || job.step === "failed" ? job : await advanceJob(job, runner, () => Date.now());
    await context.supabase.from("nx_saas_jobs").update({ step: j.step, repairs: j.repairs, data: j.data as never, issues: j.issues as never, updated_at: new Date().toISOString() }).eq("id", j.id);
    return view(j);
  });
