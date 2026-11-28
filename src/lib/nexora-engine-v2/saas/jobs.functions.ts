import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { advanceJob, jobProgress, HEAVY_STEPS, STEP_LABEL, type SaasJob, type StepRunner } from "./jobs";
import { guardRequirements, guardSchemaSql } from "./contract-guard";
import { parseRequirements, compileEntitySchema, type Requirements } from "../structure";
import { nativeSemanticPlan } from "./semantic-contract";

/** Classes que o runtime do SaaS injeta depois (não aparecem no HTML estático). */
const SAAS_RUNTIME_SELECTORS = [".nx-kb", ".nx-dg", ".nx-br", ".side", ".card", ".app", "#nx-main", "#nx-side", ".nx-nv", ".nx-recs", ".nx-rec", ".nx-av", ".nx-st"];

/** Rótulos das telas do SaaS (para a IA escolher um ícone por tela). */
export function saasViewIds(html: string): string[] {
  const m = html.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/);
  try { return ((JSON.parse(m?.[1] ?? "{}").views ?? []) as Array<[string, string]>).map((v) => String(v[0])).slice(0, 20); } catch { return []; }
}
export function saasViewLabels(html: string): string[] {
  const m = html.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/);
  try { return ((JSON.parse(m?.[1] ?? "{}").views ?? []) as Array<[string, string]>).map((v) => String(v[1])).slice(0, 20); } catch { return []; }
}

/** HTML de partida: o que já está em construção no job, senão a versão atual do projeto. */
async function baseHtml(job: SaasJob): Promise<string | null> {
  if (job.data.html) return String(job.data.html);
  const pid = job.data.projectId ? String(job.data.projectId) : "", uid = String(job.data.userId ?? "");
  if (!pid || !uid) return null;
  const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
  const { data: p } = await sb.from("ai_builder_projects").select("current_version_id").eq("id", pid).eq("user_id", uid).maybeSingle();
  const { data: v } = p?.current_version_id ? await sb.from("ai_builder_versions").select("html").eq("id", p.current_version_id).maybeSingle() : { data: null };
  return v?.html ? String(v.html) : null;
}

export const saasStepRunner: StepRunner = async (step, job) => {
  const prompt = (await import("./enrich")).enrichedPrompt(String(job.data.prompt ?? ""), job.data.brief);
  if (step === "enrich") return { ok: true, data: { brief: await (await import("./enrich.server")).enrichSaasPrompt(prompt) } };
  const req = job.data.req as Requirements | undefined;
  if (step === "plan") {
    // IA projeta as entidades na 1ª tentativa; reparo ou falha da IA → leitor nativo.
    const { planSaasContractWithAi } = await import("./planner.server");
    const original = String(job.data.prompt ?? "");
    const ai = job.repairs === 0 ? await planSaasContractWithAi(prompt, original) : null;
    const plan = ai ?? nativeSemanticPlan(parseRequirements(original));
    return { ok: true, data: { req: plan.requirements, semantic: plan.semantic, planner: ai ? "ai" : "native" } };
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
    if (!req) return { ok: false, issues: ["Planta ausente."], repairTo: "plan" };
    const screens = req.routes.map((r) => r.label);
    const base = await baseHtml(job);
    if (!base) return { ok: true, data: { screens } };
    // Liga a planta da IA ao HTML em construção (só o #nx-data muda); nada é salvo até a entrega final.
    const { applySaasPlan } = await import("./apply-plan");
    const html = applySaasPlan(base, req, (job.data.tables ?? null) as Record<string, string> | null, job.data.semantic, String(job.data.prompt ?? ""));
    if (job.data.semantic !== undefined && !html) return { ok: false, issues: ["Contrato semântico inválido para as telas."], repairTo: "plan" };
    return { ok: true, data: { screens, html: html ?? base } };
  }
  if (step === "shell") {
    // IA desenha topo, indicadores, cartões do funil e planos; chamada exclusiva (até 18s). Falha → segue com visual nativo.
    const html = String(job.data.html ?? "");
    if (!html) return { ok: true };
    const sh = await import("../shell.server");
    if (!sh.isShellActive()) return { ok: true, data: { shell: "off" } };
    const s = await import("../shell");
    const sel = [...new Set([...s.collectSelectors(html), ...SAAS_RUNTIME_SELECTORS])];
    const ai = await Promise.race([sh.requestSaasShell(prompt, String(job.data.brand ?? "SaaS"), sel, saasViewLabels(html), saasViewIds(html)), new Promise<null>((r) => setTimeout(() => r(null), 100_000))]).catch(() => null);
    const r = s.applySaasShell(html, ai, sel);
    return { ok: true, data: { shell: r.applied ? "ai" : (r.reason ?? "native"), html: r.applied ? r.html : html } };
  }
  if (step === "design") {
    // Reserva: se a IA de desenho falhou, a IA 2 ainda escreve o CSS sobre as classes reais. Falha → visual nativo.
    const html = String(job.data.html ?? "");
    if (!html || /id="nx-shell"/.test(html)) return { ok: true };
    const { collectSelectors, applyThemeCss } = await import("../shell");
    const { requestThemeCss } = await import("../shell.server");
    const sel = [...new Set([...collectSelectors(html), ...SAAS_RUNTIME_SELECTORS])];
    const css = await Promise.race([requestThemeCss(`${prompt}\nSaaS web profissional (desktop com barra lateral e mobile): painel com KPIs, quadro Kanban (.nx-kb colunas e cartões arrastáveis), grade de cartões (.nx-dg), barras de análise (.nx-br), tabelas e formulários.`, String(job.data.brand ?? "SaaS"), "saas", sel), new Promise<null>((r) => setTimeout(() => r(null), 18_000))]).catch(() => null);
    const r = applyThemeCss(html, css, sel);
    return { ok: true, data: { design: r.applied ? "ai" : (r.reason ?? "native"), html: r.applied ? r.html : html } };
  }
  if (step === "deliver") {
    // ENTREGA ÚNICA: só aqui o SaaS completo vira versão do projeto (e do link publicado, se houver).
    const pid = job.data.projectId ? String(job.data.projectId) : "", uid = String(job.data.userId ?? "");
    const html = String(job.data.html ?? "");
    if (!pid || !uid || !html) return { ok: true };
    const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
    const { data: p } = await sb.from("ai_builder_projects").select("id,current_version_id").eq("id", pid).eq("user_id", uid).maybeSingle();
    if (!p) return { ok: true };
    const { data: v } = p.current_version_id ? await sb.from("ai_builder_versions").select("html,version_number").eq("id", p.current_version_id).maybeSingle() : { data: null };
    if (v?.html === html) return { ok: true, data: { html: null, delivered: true } };
    const { data: nv } = await sb.from("ai_builder_versions").insert({ project_id: pid, user_id: uid, version_number: (v?.version_number ?? 0) + 1, html, prompt: "SaaS completo (IA)" } as never).select("id").single();
    if (!nv) return { ok: false, issues: ["entrega: versão não salva"], repairTo: "deliver" };
    await sb.from("ai_builder_projects").update({ current_version_id: (nv as { id: string }).id } as never).eq("id", pid).eq("user_id", uid);
    const { data: pubs } = await sb.from("published_sites").select("id,spec").eq("project_id", pid);
    for (const pub of (pubs ?? []) as Array<{ id: string; spec: { html?: string } | null }>) {
      if (pub.spec?.html) await sb.from("published_sites").update({ spec: { ...pub.spec, html } } as never).eq("id", pub.id);
    }
    try { const { invalidateBusinessRuntimeCache } = await import("@/lib/business-runtime-factory.server"); await invalidateBusinessRuntimeCache(pid, uid); } catch { /* cache expira sozinho */ }
    return { ok: true, data: { html: null, delivered: true, versionId: (nv as { id: string }).id } };
  }
  return { ok: true };
};

export const view = (j: SaasJob) => ({ id: j.id, step: j.step, repairs: j.repairs, issues: j.issues, progress: jobProgress(j), label: STEP_LABEL[j.step], screens: (j.data.screens as string[]) ?? [] });

export const startSaasJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { prompt: string; slug?: string; projectId?: string }) => ({ prompt: String(d.prompt).slice(0, 8000), slug: String(d.slug ?? "app").slice(0, 40), projectId: d.projectId && /^[0-9a-f-]{36}$/i.test(d.projectId) ? d.projectId : undefined }))
  .handler(async ({ data, context }) => {
    if (data.projectId) {
      const { data: own } = await context.supabase.from("ai_builder_projects").select("id").eq("id", data.projectId).eq("user_id", context.userId).maybeSingle();
      if (!own) throw new Error("Projeto não encontrado.");
    }
    const { data: row, error } = await context.supabase.from("nx_saas_jobs").insert({ user_id: context.userId, step: "enrich", data: { prompt: data.prompt, slug: data.slug, projectId: data.projectId ?? null, userId: context.userId } }).select("id").single();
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
    const j = job.step === "done" || job.step === "failed" ? job : await advanceJob(job, saasStepRunner, () => Date.now(), 20_000, 8_000, HEAVY_STEPS);
    await context.supabase.from("nx_saas_jobs").update({ step: j.step, repairs: j.repairs, data: j.data as never, issues: j.issues as never, updated_at: new Date().toISOString() }).eq("id", j.id);
    return view(j);
  });

/** Retoma a construção: job ainda aberto deste projeto (aba fechada/recarregada no meio). */
export const pendingSaasJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { projectId: string }) => ({ projectId: /^[0-9a-f-]{36}$/i.test(String(d.projectId)) ? String(d.projectId) : "" }))
  .handler(async ({ data, context }) => {
    if (!data.projectId) return { id: null as string | null };
    const since = new Date(Date.now() - 60 * 60_000).toISOString();
    const { data: r } = await context.supabase.from("nx_saas_jobs").select("id,step,data").eq("user_id", context.userId).gte("created_at", since).not("step", "in", "(done,failed)").order("created_at", { ascending: false }).limit(10);
    const hit = (r ?? []).find((j) => String((j.data as Record<string, unknown> | null)?.projectId ?? "") === data.projectId);
    return { id: (hit?.id as string | undefined) ?? null };
  });

/** Versão entregue pelo job (para o navegador do criador fotografar). */
async function deliveredVersion(id: string, uid: string, sb: { from: (t: string) => any }) {
  const { data: r } = await sb.from("nx_saas_jobs").select("step,data").eq("id", id).eq("user_id", uid).maybeSingle();
  const d = (r?.data ?? {}) as Record<string, unknown>;
  const pid = String(d.projectId ?? "");
  if (r?.step !== "done" || !pid) return null;
  const { data: p } = await sb.from("ai_builder_projects").select("current_version_id").eq("id", pid).eq("user_id", uid).maybeSingle();
  if (!p?.current_version_id) return null;
  const { data: v } = await sb.from("ai_builder_versions").select("id,html,version_number").eq("id", p.current_version_id).maybeSingle();
  return v?.html ? { pid, slug: String(d.slug ?? "SaaS"), prompt: String(d.prompt ?? ""), v: v as { id: string; html: string; version_number: number } } : null;
}

export const saasJobHtml = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => ({ id: String(d.id) }))
  .handler(async ({ data, context }) => {
    const r = await deliveredVersion(data.id, context.userId, context.supabase as never);
    return { html: r && !r.v.html.includes('id="nx-visual-polish"') ? r.v.html : null };
  });

/** Etapa extra: IA olha o print e o polimento vira nova versão. Falha/sem correção → nada muda. */
export const polishSaasJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; shot: string }) => ({ id: String(d.id), shot: String(d.shot) }))
  .handler(async ({ data, context }) => {
    const { isValidShot, applyPolish } = await import("./critique");
    if (!isValidShot(data.shot)) return { applied: false };
    const r = await deliveredVersion(data.id, context.userId, context.supabase as never);
    if (!r || r.v.html.includes('id="nx-visual-polish"')) return { applied: false };
    const { requestVisualCritique } = await import("./critique.server");
    const css = await requestVisualCritique(data.shot, r.slug, r.prompt.slice(0, 200));
    const out = applyPolish(r.v.html, css);
    if (!out.applied) return { applied: false };
    const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
    const { data: nv } = await sb.from("ai_builder_versions").insert({ project_id: r.pid, user_id: context.userId, version_number: r.v.version_number + 1, html: out.html, prompt: "Polimento visual (IA)" } as never).select("id").single();
    if (!nv) return { applied: false };
    await sb.from("ai_builder_projects").update({ current_version_id: (nv as { id: string }).id } as never).eq("id", r.pid).eq("user_id", context.userId);
    try { const { invalidateBusinessRuntimeCache } = await import("@/lib/business-runtime-factory.server"); await invalidateBusinessRuntimeCache(r.pid, context.userId); } catch { /* expira sozinho */ }
    return { applied: true };
  });
