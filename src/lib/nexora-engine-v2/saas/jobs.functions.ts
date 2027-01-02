import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { advanceJob, jobProgress, HEAVY_STEPS, STEP_LABEL, MAX_JOB_DURATION_MS, type SaasJob, type StepRunner } from "./jobs";
import { guardRequirements, guardSchemaSql } from "./contract-guard";
import { parseRequirements, compileEntitySchema, type Requirements } from "../structure";
import { nativeSemanticPlan } from "./semantic-contract";
import { nativeHold, withNativeBusiness, withNativeEffects } from "./native-business";
import { auditCompiledApp, compileSemanticApp } from "./visual-compiler";
import { isCompiledApp } from "./compiled-editor";
import { planningHold, planningWarnings, type PlanningHold } from "./business-contract";
import { semanticSchema, validateSemantic } from "./semantic-contract";
import { classifyInspection, completeInspection, cureSaas, docHash, findings, hasFreeDesign, inspectionLines, inspectionSchema, INSPECT_ROUNDS, type InspectionState } from "./inspect";
import { canBeginDesign, canBeginRepair, nextModule, repairDiagnostic, type ModuleResult, type RepairRequest } from "./module-work";
import { operateScreenIds } from "../universal/saas-bridge";

/** Rótulos das telas do SaaS (para a IA escolher um ícone por tela). */
export function saasViewIds(html: string): string[] {
  const m = html.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/);
  try { return ((JSON.parse(m?.[1] ?? "{}").views ?? []) as Array<[string, string]>).map((v) => String(v[0])).slice(0, 20); } catch { return []; }
}
export function saasViewLabels(html: string): string[] {
  const m = html.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/);
  try { return ((JSON.parse(m?.[1] ?? "{}").views ?? []) as Array<[string, string]>).map((v) => String(v[1])).slice(0, 20); } catch { return []; }
}

/** Only verified same-origin image proxy URLs are allowed into the compiled document. */
function applyVerifiedItemImages(html: string, raw: Record<string, string>): string {
  const safe = Object.entries(raw).filter(([name, url]) => name.trim() && /^\/api\/public\/site-image\?path=[a-zA-Z0-9%_.-]+$/.test(url));
  if (!safe.length || !html.includes('id="nx-data"')) return html;
  const match = html.match(/(<script type="application\/json" id="nx-data">)([\s\S]*?)(<\/script>)/);
  if (!match) return html;
  let data: Record<string, unknown>;
  try { data = JSON.parse(match[2]) as Record<string, unknown>; } catch { return html; }
  data.itemImages = Object.fromEntries(safe);
  let out = html.replace(match[0], match[1] + JSON.stringify(data).replace(/</g, "\\u003c") + match[3]);
  const esc = (value: string) => value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
  const cards = /<li class="nx-module"[^>]*>[\s\S]*?<\/li>/g;
  const used = new Set<number>();
  out = out.replace(cards, (card) => {
    if (card.includes('class="nx-item-photo"')) return card;
    const entry = safe.find(([name], index) => !used.has(index) && card.includes(esc(name)));
    if (!entry) return card;
    const index = safe.indexOf(entry);
    used.add(index);
    const [name, url] = entry;
    const at = card.indexOf(">");
    if (at < 0) return card;
    return card.slice(0, at + 1) + '<img class="nx-item-photo" src="' + url + '" alt="' + esc(name) + '" loading="lazy">' + card.slice(at + 1);
  });
  return out.replace(/(<style id="nx-visual">)/, "$1" + ".nx-item-photo{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:12px;margin:0 0 12px}");

}

/** Each paid synthesis checkpoint reserves once and confirms only an accepted composition. */
type SaasCompositionResult = { applied: true; html: string; warnings: string[]; parts: string[]; pageSkip: string | null; panelSkip: string | null; shellSkip?: string | null } | { applied: false; reason: string };

async function composeWithSaasCredits(job: SaasJob, scope: string, compose: () => Promise<SaasCompositionResult>): Promise<SaasCompositionResult> {
  const { reserveCredits, confirmCredits, releaseCredits } = await import("@/lib/credit-engine/engine.server");
  const { OPERATION, buildIdempotencyKey } = await import("@/lib/credit-engine/policy");
  const userId = String(job.data.userId ?? ""), projectId = String(job.data.projectId ?? "");
  if (!userId || !projectId) return { applied: false as const, reason: "missing_owner" };
  const reservation = await reserveCredits({ userId, operation: OPERATION.VISUAL_SIMPLE, idempotencyKey: buildIdempotencyKey(["saas-design", projectId, job.id, scope]), projectId, correlationId: "saas-design:" + job.id + ":" + scope, metadata: { jobId: job.id, checkpoint: scope } });
  if (!reservation.ok) return { applied: false as const, reason: reservation.code === "NO_CREDITS" ? "payment_required" : "credit_engine_unavailable" };
  try {
    const result = await compose();
    if (!result.applied) { await releaseCredits(reservation.operationId, "synthesis_" + (result.reason ?? "not_applied")); return result; }
    const confirmed = await confirmCredits(reservation.operationId, { aiReference: "saas:" + job.id + ":" + scope });
    if (!confirmed.ok) return { applied: false as const, reason: "billing_confirmation_pending" };
    return result;
  } catch (error) {
    await releaseCredits(reservation.operationId, "synthesis_exception");
    throw error;
  }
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
  if (step === "enrich") return { ok: true, data: { brief: null } }; // o pedido original já alimenta a única IA semântica
  const req = job.data.req as Requirements | undefined;
  if (step === "plan") {
    // IA projeta as entidades na 1ª tentativa; reparo ou falha da IA → leitor nativo.
    const { planSaasContractWithAi } = await import("./planner.server");
    const original = String(job.data.prompt ?? "");
    // Invalid/failed inference falls back in this step, without another model call.
    const report = { issues: [] as string[] };
    const ai = job.repairs <= 1 ? await planSaasContractWithAi(prompt, original, job.repairs === 1 ? job.issues : [], report) : null;
    // AI failure no longer aborts: the native reader builds its own literal business contract, then passes the same gate.
    const plan = ai?.semantic.business ? withNativeEffects(ai, original) : withNativeBusiness(nativeSemanticPlan(parseRequirements(original), original), original);
    if (!ai?.semantic.business) {
      const issues = validateSemantic(plan.semantic, plan.requirements, original);
      const hold: PlanningHold | null = nativeHold(plan, issues);
      if (hold) return { ok: false, hold: true, issues: [...hold.questions, ...hold.reasons], data: { req: plan.requirements, semantic: plan.semantic, planner: "native", planningHold: hold } };
    }
    return { ok: true, data: { req: plan.requirements, semantic: plan.semantic, planningRepairs: plan.planningRepairs ?? [], planner: ai?.semantic.business ? "ai" : "native", ...(!ai && report.issues.length ? { planningAiIssues: report.issues } : {}) } };
  }
  // Every mutation/delivery entry point rechecks the same gate, including resumed jobs.
  if (["guard", "schema", "migrate", "screens", "images", "deliver"].includes(step) && (job.data.planningVersion === 2 || (job.data.semantic as { business?: unknown } | undefined)?.business)) {
    const parsed = semanticSchema.safeParse(job.data.semantic);
    const invalid = !parsed.success || !req || validateSemantic(parsed.data, req, String(job.data.prompt ?? "")).length > 0;
    const hold = invalid || !parsed.success ? { kind: "invalid", questions: [], reasons: ["Contrato inválido."] } : planningHold(parsed.data);
    if (hold) return { ok: false, hold: true, issues: [...hold.questions, ...hold.reasons], data: { planningHold: hold } };
  }
  if (!req && ["guard", "schema", "migrate", "screens"].includes(step)) return { ok: false, issues: ["Planta ausente."], repairTo: "plan" };
  if (step === "guard" && req) { const g = guardRequirements(req); return g.ok ? { ok: true } : { ok: false, issues: g.issues.map((i) => `${i.where}: ${i.fix}`), repairTo: "plan" }; }
  if (step === "schema" && req) { const sql = compileEntitySchema(String(job.data.slug ?? "app"), req.entities); return { ok: true, data: { sql } }; }
  if (step === "migrate") {
    const g = guardSchemaSql(String(job.data.sql ?? ""));
    if (!g.ok) return { ok: false, issues: g.issues.map((i) => `${i.where}: ${i.fix}`), repairTo: "schema" };
    const pid = job.data.projectId ? String(job.data.projectId) : "";
    if (!pid) return { ok: true };
    const { materializeEntityTables } = await import("../orchestrator.server");
    if (!req) return { ok: false, issues: ["Planta ausente."], repairTo: "plan" };
    const m = await materializeEntityTables(pid, req.entities);
    if (m.ok && (job.data.semantic as { business?: unknown } | undefined)?.business) {
      const semantic = semanticSchema.parse(job.data.semantic);
      if (semantic.business) {
        const { installBusiness } = await import("./business-install.server");
        const installed = await installBusiness(pid, req, semantic.business, m.tables);
        if (!installed.ok) return { ok: false, hold: true, issues: [installed.error], data: { planningHold: { kind: "invalid", questions: [], reasons: [installed.error] } } };
      }
    }
    return m.ok ? { ok: true, data: { tables: m.tables } } : { ok: false, issues: [`banco: ${m.error}`], repairTo: "schema" };
  }
  if (step === "screens") {
    if (!req) return { ok: false, issues: ["Planta ausente."], repairTo: "plan" };
    const original = String(job.data.prompt ?? "");
    const tables = (job.data.tables ?? req.tables) as Record<string, string> | undefined;
    if (job.data.projectId && req.entities.some((e) => !tables?.[e.slug])) return { ok: false, issues: ["Tabelas do projeto ainda não confirmadas."], repairTo: "migrate" };
    const plan = { requirements: { ...req, ...(tables ? { tables } : {}) }, semantic: (job.data.semantic ?? nativeSemanticPlan(req).semantic) as ReturnType<typeof nativeSemanticPlan>["semantic"] };
    const checked = semanticSchema.safeParse(plan.semantic);
    if (!checked.success || validateSemantic(checked.data, plan.requirements, original).length) return { ok: false, issues: ["Contrato semântico inválido para as telas."], repairTo: "plan" };
    const base = await baseHtml(job);
    let cover = job.data.cover;
    let brand = String(job.data.brand ?? "SaaS"), key: string | undefined;
    try {
      const d = JSON.parse(base?.match(/id="nx-data">([\s\S]*?)<\/script>/)?.[1] ?? "{}");
      brand = String(d.brand || brand); key = typeof d.key === "string" ? d.key : undefined;
      cover ??= d.cover ?? d.visuals?.hero;
    } catch { /* o contrato novo não depende do HTML legado */ }
    const { requestCommercialCopyDetailed } = await import("./presentation.server");
    const { copy: commercialCopy, skip: copySkipped } = await requestCommercialCopyDetailed(brand, original, plan.requirements, plan.semantic.screens);
    const html = compileSemanticApp({ brand, prompt: original, plan, ...(commercialCopy ? { commercialCopy } : {}), ...(key ? { key } : {}), cover: typeof cover === "string" ? cover : null });
    if (!html || auditCompiledApp(html, plan, original).length) return { ok: false, issues: ["Contrato semântico inválido para as telas."], repairTo: "plan" };
    return { ok: true, data: { screens: plan.semantic.screens.map((s) => s.label), html, base: html, moduleIds: null, moduleResults: [], inspection: null, visualRepair: null, repairBudget: null, synthesisParts: [], synthesisWarnings: [], ceilingSkipped: [], compiler: "native", copyProvider: commercialCopy ? "gemini" : "native", ...(copySkipped ? { copySkipped } : {}), req: plan.requirements } };
  }
  if (["shell", "design", "operate"].includes(step) && !canBeginDesign(Number(job.data.startedAt) || 0, Date.now())) return { ok: true, data: { ceilingSkipped: [...(Array.isArray(job.data.ceilingSkipped) ? job.data.ceilingSkipped : []), step] } };
  if (step === "repair") {
    const request = job.data.visualRepair as RepairRequest | undefined;
    if (!request) return { ok: true };
    const html = String(job.data.html ?? ""), semantic = semanticSchema.safeParse(job.data.semantic);
    // The durable request names exactly the document tested. Never replay a stale request or grant browser data authority.
    if (request.hash !== docHash(html) || !semantic.success || !req) return { ok: false, hold: true, issues: ["Documento de correção inválido."], data: { planningHold: { kind: "invalid", questions: [], reasons: ["O documento mudou antes da correção. A entrega foi pausada."] } } };
    const prior = job.data.inspection as InspectionState | undefined;
    const target = request.found.find(f => f.screen && f.free)?.screen?.replace(/-/g, "_");
    let repaired: string | null = null, reason = "budget";
    let attempts = request.attempts;
    if (target && canBeginRepair(request, Date.now()) && !request.found.some(f => f.kind === "error")) {
      attempts++;
      const { repairSaasDesign } = await import("../universal/saas-compose.server");
      const result = await repairSaasDesign(html, { requirements: req, semantic: semantic.data }, String(job.data.prompt ?? ""), target, repairDiagnostic(request.found), request.found.some(f => f.shell && !f.free), String(job.data.base ?? ""));
      if (result.applied && result.html !== html) repaired = result.html;
      reason = result.applied ? "applied" : result.reason;
    }
    const repairInfo = { ...request, attempts };
    if (repaired) return { ok: true, data: { html: repaired, visualRepair: null, repairBudget: { startedAt: request.startedAt, attempts }, inspection: { ...prior, status: "checking", pendingAi: [...(prior?.pendingAi ?? []), target], open: request.found } } };
    // Native fallback is bounded and reported, never described as an AI repair or a successful inspection.
    const cured = cureSaas(String(job.data.base ?? ""), html, { requirements: req, semantic: semantic.data }, String(job.data.prompt ?? ""), request.found, (prior?.rounds ?? 0) > 1);
    if (cured && cured.html !== html) return { ok: true, data: { html: cured.html, visualRepair: null, repairBudget: { startedAt: repairInfo.startedAt, attempts }, repairSkipped: reason, inspection: { ...prior, status: "checking", pendingRemoved: [...(prior?.pendingRemoved ?? []), ...cured.removed], open: request.found } } };
    return { ok: false, hold: true, issues: ["O defeito não pôde ser corrigido."], data: { visualRepair: null, repairSkipped: reason, planningHold: { kind: "invalid", questions: [], reasons: ["O teste encontrou um defeito que não pôde corrigir. A entrega foi pausada."] } } };
  }
  if (step === "inspect") {
    // The built app is opened by the owner's browser in an isolated frame; this step only waits for that report.
    const html = String(job.data.html ?? ""), state = job.data.inspection as (InspectionState & { hash?: string }) | undefined;
    if (!html || !isCompiledApp(html) || state?.hash === docHash(html)) return { ok: true };
    return { ok: false, wait: true, issues: [] };
  }
  if (step === "images") {
    const pid = String(job.data.projectId ?? ""), uid = String(job.data.userId ?? "");
    if (!pid || !uid) return { ok: true, data: { imagesPending: [], imagesInitialized: true } };
    const initialized = job.data.imagesInitialized === true;
    let pending = Array.isArray(job.data.imagesPending) ? (job.data.imagesPending as string[]) : [];
    if (!initialized) {
      const { tabPhotoSubjects } = await import("../prompt-tabs");
      const subjects = tabPhotoSubjects(String(job.data.prompt ?? ""), Number.MAX_SAFE_INTEGER);
      job.data.imagePortraits = [...new Set((subjects.team ?? []).map((x) => String(x).trim()).filter(Boolean))];
      pending = [...new Set([...(subjects.items ?? []), ...(subjects.team ?? [])].map((x) => String(x).trim()).filter(Boolean))];
    }
    if (!pending.length) return { ok: true, data: { imagesInitialized: true, imagesPending: [], imagesDone: job.data.imagesDone ?? {}, imagesFailed: job.data.imagesFailed ?? [] } };
    const { generateItemImagesBatchedV2 } = await import("../images.server");
    const result = await generateItemImagesBatchedV2({
      prompt: String(job.data.prompt ?? ""), projectId: pid, userId: uid, brand: String(job.data.brand ?? "SaaS"),
      items: pending, portraits: Array.isArray(job.data.imagePortraits) ? job.data.imagePortraits as string[] : [], jobId: job.id, existing: (job.data.itemImages ?? {}) as Record<string, string>,
      attempts: (job.data.imageAttempts ?? {}) as Record<string, number>,
      deadlineAt: Number(job.data.startedAt ?? job.startedAt) + MAX_JOB_DURATION_MS,
      service: /servi[cç]o|agend|barbear|sal[aã]o|cl[ií]nica|est[eé]tica|consult[oó]rio|oficina|pet ?shop/i.test(String(job.data.prompt ?? "")),
    });
    const composedHtml = applyVerifiedItemImages(String(job.data.html ?? ""), result.urls);
    const done = { ...((job.data.imagesDone ?? {}) as Record<string, string>), ...result.statuses };
    const failed = Object.entries(done).filter(([, status]) => status === "failed_technical").map(([name]) => name);
    const data = { ...(composedHtml ? { html: composedHtml } : {}), imagesInitialized: true, imagePortraits: job.data.imagePortraits ?? [], itemImages: result.urls, imageAttempts: result.attempts, imagesDone: done, imagesFailed: failed, imagesPending: result.pending, ...(result.paymentRequired ? { imagePaymentRequired: true } : {}) };
    if (result.billingPending) return { ok: false, hold: true, issues: ["A confirmação dos créditos de uma imagem está pendente."], data: { ...data, planningHold: { kind: "invalid", questions: [], reasons: ["A geração foi pausada para reconciliar a cobrança. A imagem concluída foi preservada."] } } };
    return { ok: true, ...(result.pending.length && !result.paymentRequired ? { again: true } : {}), data };
  }
  if (step === "shell") {
    // IA desenha topo, indicadores, cartões do funil e planos; chamada exclusiva (até 18s). Falha → segue com visual nativo.
    const html = String(job.data.html ?? "");
    if (!html) return { ok: true };
    if (isCompiledApp(html)) {
      // Painel sob medida: uma chamada de composição, sozinha nesta etapa; qualquer falha mantém o painel nativo já pronto.
      const semantic = semanticSchema.safeParse(job.data.semantic);
      if (!req || !semantic.success) return { ok: true, data: { shell: "native" } };
      const { composeSaasDashboard } = await import("../universal/saas-compose.server");
      const billed = await composeWithSaasCredits(job, "shell", () => composeSaasDashboard(html, { requirements: req, semantic: semantic.data }, String(job.data.prompt ?? ""), "dashboard", (job.data.itemImages ?? {}) as Record<string, string>));
      if (!billed.applied && billed.reason === "billing_confirmation_pending") return { ok: false, hold: true, issues: ["A confirmação dos créditos de composição está pendente."], data: { planningHold: { kind: "invalid", questions: [], reasons: ["A entrega foi pausada para reconciliar a cobrança da composição."] } } };
      return { ok: true, data: billed.applied ? { shell: "synthesis", html: billed.html, synthesisWarnings: billed.warnings, synthesisParts: billed.parts, ...(billed.pageSkip ? { synthesisPageSkipped: billed.pageSkip } : {}), ...(billed.panelSkip ? { synthesisPanelSkipped: billed.panelSkip } : {}) } : { shell: "native", synthesisSkipped: billed.reason, ...(billed.reason === "payment_required" ? { designPaymentRequired: true } : {}) } };
    }
    // Only the compiled contract may ask for a new appearance; old HTML is not sent to a second generator.
    return { ok: true, data: { shell: "native", synthesisSkipped: "unsupported_document" } };
  }
  if (step === "design") {
    // Reserva: se a IA de desenho falhou, a IA 2 ainda escreve o CSS sobre as classes reais. Falha → visual nativo.
    const html = String(job.data.html ?? "");
    if (isCompiledApp(html)) {
      const semantic = semanticSchema.safeParse(job.data.semantic);
      if (!req || !semantic.success) return { ok: true, data: { design: "native" } };
      const { composeSaasDashboard } = await import("../universal/saas-compose.server");
      const billed = await composeWithSaasCredits(job, "design", () => composeSaasDashboard(html, { requirements: req, semantic: semantic.data }, String(job.data.prompt ?? ""), "presentation", (job.data.itemImages ?? {}) as Record<string, string>));
      if (!billed.applied && billed.reason === "billing_confirmation_pending") return { ok: false, hold: true, issues: ["A confirmação dos créditos de composição está pendente."], data: { planningHold: { kind: "invalid", questions: [], reasons: ["A entrega foi pausada para reconciliar a cobrança da composição."] } } };
      if (!billed.applied) return { ok: true, data: { design: "native", synthesisPageSkipped: billed.reason, ...(billed.reason === "payment_required" ? { designPaymentRequired: true } : {}) } };
      return { ok: true, data: { design: "synthesis", html: billed.html, synthesisParts: [...new Set([...(Array.isArray(job.data.synthesisParts) ? job.data.synthesisParts : []), ...(billed.parts ?? [])])], synthesisWarnings: [...(Array.isArray(job.data.synthesisWarnings) ? job.data.synthesisWarnings : []), ...(billed.warnings ?? [])], ...(billed.pageSkip ? { synthesisPageSkipped: billed.pageSkip } : {}) } };
    }
    return { ok: true, data: { design: "native", synthesisPageSkipped: "unsupported_document" } };
  }
  if (step === "operate") {
    // Telas de trabalho sob medida: uma chamada, sozinha nesta etapa; qualquer falha mantém os cadastros nativos já prontos.
    const html = String(job.data.html ?? ""), semantic = semanticSchema.safeParse(job.data.semantic);
    if (!html || !isCompiledApp(html) || !req || !semantic.success) return { ok: true };
    const plan = { requirements: req, semantic: semantic.data };
    const ids = Array.isArray(job.data.moduleIds) ? job.data.moduleIds as string[] : operateScreenIds(html, plan);
    const results = (job.data.moduleResults ?? []) as ModuleResult[], id = nextModule(ids, results);
    if (!id) return { ok: true };
    const { composeSaasOperate } = await import("../universal/saas-compose.server");
    const billed = await composeWithSaasCredits(job, "operate:" + id, () => composeSaasOperate(html, plan, String(job.data.prompt ?? ""), { screenIds: [id], shell: results.length === 0, native: String(job.data.base ?? html), images: (job.data.itemImages ?? {}) as Record<string, string> }));
    if (!billed.applied && billed.reason === "billing_confirmation_pending") return { ok: false, hold: true, issues: ["A confirmação dos créditos de composição está pendente."], data: { planningHold: { kind: "invalid", questions: [], reasons: ["A entrega foi pausada para reconciliar a cobrança da composição."] } } };
    const composed = billed;
    const moduleResults: ModuleResult[] = [...results, composed.applied ? { id, status: "applied" } : { id, status: "native", reason: composed.reason }];
    const more = !!nextModule(ids, moduleResults);
    if (!composed.applied) return { ok: true, ...(more ? { again: true } : {}), data: { moduleIds: ids, moduleResults, synthesisOperateSkipped: composed.reason, ...(composed.reason === "payment_required" ? { designPaymentRequired: true } : {}) } };
    return { ok: true, ...(more ? { again: true } : {}), data: { moduleIds: ids, moduleResults, html: composed.html, synthesisParts: [...new Set([...(Array.isArray(job.data.synthesisParts) ? job.data.synthesisParts : []), ...composed.parts])], synthesisWarnings: [...(Array.isArray(job.data.synthesisWarnings) ? job.data.synthesisWarnings : []), ...composed.warnings], ...(composed.shellSkip ? { synthesisShellSkipped: composed.shellSkip } : {}) } };
  }
  if (step === "deliver") {
    // ENTREGA ÚNICA: só aqui o SaaS completo vira versão do projeto (e do link publicado, se houver).
    const pid = job.data.projectId ? String(job.data.projectId) : "", uid = String(job.data.userId ?? "");
    const html = String(job.data.html ?? "");
    if (isCompiledApp(html)) {
      if (!req || !job.data.semantic) return { ok: false, issues: ["Contrato ausente na entrega."], repairTo: "plan" };
      const issues = auditCompiledApp(html, { requirements: req, semantic: job.data.semantic as ReturnType<typeof nativeSemanticPlan>["semantic"] }, String(job.data.prompt ?? ""));
      if (issues.length) return { ok: false, issues, repairTo: "screens" };
      const inspection = job.data.inspection as (InspectionState & { hash?: string }) | undefined;
      if (!inspection || inspection.hash !== docHash(html) || !["passed", "healed"].includes(inspection.status) || inspection.open.length) return { ok: false, hold: true, issues: ["A inspeção deste documento ainda não confirmou a entrega."], data: { planningHold: { kind: "invalid", questions: [], reasons: ["A inspeção deste documento não foi confirmada. A entrega foi pausada."] } } };

    }
    if (!pid || !uid || !html) return { ok: true };
    const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
    const { data: p } = await sb.from("ai_builder_projects").select("id,current_version_id").eq("id", pid).eq("user_id", uid).maybeSingle();
    if (!p) return { ok: true };
    const { data: v } = p.current_version_id ? await sb.from("ai_builder_versions").select("html,version_number").eq("id", p.current_version_id).maybeSingle() : { data: null };
    if (v?.html === html) return { ok: true, data: { html: null, delivered: true } };
    const { data: versionId, error: saveError } = await sb.rpc("ai_builder_create_version" as never, { _project_id: pid, _user_id: uid, _html: html, _prompt: "SaaS completo · visual nativo" } as never);
    if (saveError || !versionId) return { ok: false, issues: ["entrega: versão não salva"], repairTo: "deliver" };
    const { data: pubs } = await sb.from("published_sites").select("id,spec").eq("project_id", pid);
    for (const pub of (pubs ?? []) as Array<{ id: string; spec: { html?: string } | null }>) {
      if (pub.spec?.html) await sb.from("published_sites").update({ spec: { ...pub.spec, html } } as never).eq("id", pub.id);
    }
    try { const { invalidateBusinessRuntimeCache } = await import("@/lib/business-runtime-factory.server"); await invalidateBusinessRuntimeCache(pid, uid); } catch { /* cache expira sozinho */ }
    // Conferência + relatório no chat: uma vez por versão salva; falha aqui nunca desfaz a entrega.
    let report: { text: string; failed: number } | null = null;
    try {
      if (req && job.data.semantic) {
        const expected = Object.values((job.data.tables ?? {}) as Record<string, string>);
        const { data: rows } = await sb.from("saas_schema_versions").select("created_tables").eq("project_id", pid).eq("status", "applied");
        const applied = ((rows ?? []) as Array<{ created_tables: string[] | null }>).flatMap((r) => r.created_tables ?? []);
        const { deliveryReport, readDeliverySemantic } = await import("./delivery-report");
        const read = readDeliverySemantic(job.data.semantic);
        const r = deliveryReport({ brand: String(job.data.brand ?? "SaaS"), prompt: String(job.data.prompt ?? ""), requirements: req, semantic: read.semantic, ...(read.partial ? { partial: true } : {}), sql: String(job.data.sql ?? ""), planner: String(job.data.planner ?? "native"), aiIssues: (job.data.planningAiIssues as string[] | undefined) ?? [], ...(isCompiledApp(html) && semanticSchema.safeParse(job.data.semantic).success ? { inspection: inspectionLines(job.data.inspection as InspectionState | undefined, { requirements: req, semantic: semanticSchema.parse(job.data.semantic) }) } : {}), tables: expected.length ? { expected, applied } : null });
        const { error: sendError } = await sb.from("ai_builder_messages").insert({ project_id: pid, user_id: uid, role: "assistant", content: r.text } as never);
        // Só é devolvido como relatório o que de fato chegou ao chat.
        if (sendError) console.error("[saas] relatório de entrega não gravado no chat");
        else report = { text: r.text, failed: r.failed };
      }
    } catch { console.error("[saas] relatório de entrega não gerado"); /* informativo: nunca desfaz a entrega */ }
    return { ok: true, data: { html: null, base: null, delivered: true, versionId, ...(report ? { report } : {}) } };
  }
  return { ok: true };
};

export const view = (j: SaasJob) => {
  const parsed = semanticSchema.safeParse(j.data.semantic);
  return { id: j.id, step: j.step, repairs: j.repairs, issues: j.issues, progress: jobProgress(j), label: STEP_LABEL[j.step], awaiting: j.step === "inspect" && j.data.awaiting === "inspect", screens: (j.data.screens as string[]) ?? [], hold: (j.data.planningHold as PlanningHold | undefined) ?? null, warnings: [...(parsed.success ? planningWarnings(parsed.data) : []), ...(j.data.imagePaymentRequired ? ["A geração de imagens foi interrompida por falta de autorização de créditos; as imagens já concluídas foram preservadas."] : []), ...(j.data.designPaymentRequired ? ["A composição visual por IA foi pausada por falta de créditos; o desenho nativo foi mantido."] : []), ...(Array.isArray(j.data.imagesFailed) && j.data.imagesFailed.length ? ["Algumas imagens não puderam ser geradas após as tentativas técnicas; o projeto manteve os espaços visuais nativos."] : []), ...(j.data.deadlineExceeded ? ["O limite global de 15 minutos foi atingido. Novas chamadas de IA foram interrompidas; a entrega continuou com os recursos nativos disponíveis."] : []), ...(Array.isArray(j.data.ceilingSkipped) && j.data.ceilingSkipped.length ? ["Parte do desenho sob medida não foi iniciada porque a construção atingiu o orçamento de tempo. Essas telas mantêm o desenho padrão."] : []), ...((j.data.inspection as InspectionState | undefined)?.status === "skipped" ? ["O teste automático de telas não pôde ser executado neste navegador; a entrega passou apenas pela conferência do contrato."] : [])] };
};

export const startSaasJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { prompt: string; slug?: string; projectId?: string }) => {
    if (!String(d.prompt).trim() || String(d.prompt).length > 8000) throw new Error("O pedido deve conter entre 1 e 8000 caracteres; nada será cortado.");
    return { prompt: String(d.prompt), slug: String(d.slug ?? "app").slice(0, 40), projectId: d.projectId && /^[0-9a-f-]{36}$/i.test(d.projectId) ? d.projectId : undefined };
  })
  .handler(async ({ data, context }) => {
    if (data.projectId) {
      const { data: own } = await context.supabase.from("ai_builder_projects").select("id").eq("id", data.projectId).eq("user_id", context.userId).maybeSingle();
      if (!own) throw new Error("Projeto não encontrado.");
    }
    const { data: row, error } = await context.supabase.from("nx_saas_jobs").insert({ user_id: context.userId, step: "enrich", data: { prompt: data.prompt, slug: data.slug, projectId: data.projectId ?? null, userId: context.userId, planningVersion: 2, startedAt: Date.now() } }).select("id").single();
    if (error) throw new Error("Não foi possível iniciar.");
    return { id: row.id };
  });

/** Only explicit owner answers resume planning; holds never consume automatic repair attempts. */
export const answerSaasQuestions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; answer: string }) => {
    if (!/^[0-9a-f-]{36}$/i.test(d.id) || !d.answer.trim() || d.answer.length > 3000) throw new Error("Resposta inválida.");
    return { id: d.id, answer: d.answer.trim() };
  })
  .handler(async ({ data, context }) => {
    const { data: row } = await context.supabase.from("nx_saas_jobs").select("data,updated_at,step").eq("id", data.id).eq("user_id", context.userId).maybeSingle();
    const current = (row?.data ?? {}) as Record<string, unknown>;
    const hold = current.planningHold as PlanningHold | undefined;
    if (!row || hold?.kind !== "needs_input" || row.step === "done" || row.step === "failed") throw new Error("Este pedido não aguarda respostas.");
    const prompt = `${String(current.prompt ?? "")}\nEsclarecimentos do dono:\n${data.answer}`;
    if (prompt.length > 8000) throw new Error("O pedido com a resposta excede 8000 caracteres; nenhuma informação foi cortada.");
    const next = { ...current, prompt, planningHold: null, semantic: null, req: null, _lock: null, planningVersion: 2, startedAt: Date.now() };
    const { data: saved, error } = await context.supabase.from("nx_saas_jobs").update({ step: "plan", repairs: 0, issues: [], data: next as never, updated_at: new Date().toISOString() }).eq("id", data.id).eq("user_id", context.userId).eq("updated_at", row.updated_at).select("id").maybeSingle();
    if (error || !saved) throw new Error("O pedido mudou; recarregue antes de responder novamente.");
    return { id: saved.id };
  });

/** Owner-requested new reading after a rejected plan; nothing was migrated or delivered at this step. */
export const retrySaasPlanning = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => {
    if (!/^[0-9a-f-]{36}$/i.test(d.id)) throw new Error("Pedido inválido.");
    return { id: d.id };
  })
  .handler(async ({ data, context }) => {
    const { data: row } = await context.supabase.from("nx_saas_jobs").select("data,updated_at,step").eq("id", data.id).eq("user_id", context.userId).maybeSingle();
    const current = (row?.data ?? {}) as Record<string, unknown>;
    const hold = current.planningHold as PlanningHold | undefined, tries = Number(current.planRetries ?? 0);
    if (!row || row.step !== "plan" || hold?.kind !== "invalid") throw new Error("Este pedido não pode repetir a leitura.");
    if (tries >= 3) throw new Error("A leitura já foi repetida três vezes. Revise o pedido e envie novamente.");
    const next = { ...current, planningHold: null, semantic: null, req: null, _lock: null, planRetries: tries + 1, planningVersion: 2, startedAt: Date.now() };
    const { data: saved, error } = await context.supabase.from("nx_saas_jobs").update({ step: "plan", repairs: 0, issues: [], data: next as never, updated_at: new Date().toISOString() }).eq("id", data.id).eq("user_id", context.userId).eq("updated_at", row.updated_at).select("id").maybeSingle();
    if (error || !saved) throw new Error("O pedido mudou; recarregue antes de tentar novamente.");
    return { id: saved.id };
  });

export const advanceSaasJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => ({ id: String(d.id) }))
  .handler(async ({ data, context }) => {
    const { data: r } = await context.supabase.from("nx_saas_jobs").select("*").eq("id", data.id).eq("user_id", context.userId).maybeSingle();
    if (!r) throw new Error("Não encontrado.");
    const job: SaasJob = { id: r.id, step: r.step as SaasJob["step"], repairs: r.repairs, data: (r.data ?? {}) as Record<string, unknown>, issues: (r.issues ?? []) as string[], startedAt: 0, updatedAt: 0 };
    const lock = job.data["_lock"] as { at?: number } | null;
    if (job.step === "done" || job.step === "failed" || job.data.planningHold) return view(job);
    // A stale in-flight claim is not proof that generation failed; never spend again automatically.
    if (lock?.at) return Date.now() - lock.at < 300_000 ? view(job) : view({ ...job, data: { ...job.data, planningHold: { kind: "invalid", questions: [], reasons: ["A chamada anterior não teve conclusão confirmada. A criação foi pausada para evitar uma cobrança duplicada."] } } });
    const claim = { at: Date.now(), id: crypto.randomUUID() }, claimedAt = new Date().toISOString();
    const { data: claimed } = await context.supabase.from("nx_saas_jobs").update({ data: { ...job.data, _lock: claim } as never, updated_at: claimedAt }).eq("id", job.id).eq("user_id", context.userId).eq("updated_at", r.updated_at).select("id").maybeSingle();
    if (!claimed) return view(job);
    const j = await advanceJob(job, saasStepRunner, () => Date.now(), 20_000, 8_000, HEAVY_STEPS);
    const { data: saved } = await context.supabase.from("nx_saas_jobs").update({ step: j.step, repairs: j.repairs, data: { ...j.data, _lock: null } as never, issues: j.issues as never, updated_at: new Date().toISOString() }).eq("id", j.id).eq("user_id", context.userId).eq("updated_at", claimedAt).select("id").maybeSingle();
    if (!saved) throw new Error("A conclusão desta etapa não foi confirmada. Reabra o projeto antes de continuar.");
    return view(j);
  });

/** An explicit retry of an unavailable browser test never repeats generation or clears a real defect. */
export const retrySaasInspection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => { if (!/^[0-9a-f-]{36}$/i.test(String(d.id))) throw new Error("Pedido inválido."); return { id: String(d.id) }; })
  .handler(async ({ data, context }) => {
    const { data: r } = await context.supabase.from("nx_saas_jobs").select("step,data,updated_at").eq("id", data.id).eq("user_id", context.userId).maybeSingle();
    const d = (r?.data ?? {}) as Record<string, unknown>, state = d.inspection as InspectionState | undefined;
    if (!r || r.step !== "inspect" || state?.status !== "skipped") throw new Error("Este teste não pode ser repetido.");
    const { data: saved } = await context.supabase.from("nx_saas_jobs").update({ data: { ...d, planningHold: null, inspection: null, awaiting: null, _lock: null } as never, updated_at: new Date().toISOString() }).eq("id", data.id).eq("user_id", context.userId).eq("updated_at", r.updated_at).select("id").maybeSingle();
    if (!saved) throw new Error("O projeto mudou; reabra antes de testar novamente.");
    return { ok: true };
  });

/** Document the owner's browser must open before delivery; only while the job waits at the inspection step. */
export const saasInspectionDoc = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => { if (!/^[0-9a-f-]{36}$/i.test(String(d.id))) throw new Error("Pedido inválido."); return { id: String(d.id) }; })
  .handler(async ({ data, context }) => {
    const { data: r } = await context.supabase.from("nx_saas_jobs").select("step,data").eq("id", data.id).eq("user_id", context.userId).maybeSingle();
    const d = (r?.data ?? {}) as Record<string, unknown>, html = String(d.html ?? ""), hash = html ? docHash(html) : null;
    // Already judged: the same document is never opened twice.
    return r?.step === "inspect" && html && (d.inspection as { hash?: string } | undefined)?.hash !== hash ? { html, hash } : { html: null, hash: null };
  });

/** Browser report of the isolated run. It can only send free design back to native screens; it never saves data or skips the delivery audit. */
export const reportSaasInspection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; hash: string; report: unknown }) => {
    if (!/^[0-9a-f-]{36}$/i.test(String(d.id)) || !/^[0-9a-f]{17,40}$/.test(String(d.hash))) throw new Error("Pedido inválido.");
    return { id: String(d.id), hash: String(d.hash), report: inspectionSchema.parse(d.report) };
  })
  .handler(async ({ data, context }) => {
    const { data: r } = await context.supabase.from("nx_saas_jobs").select("step,data,updated_at").eq("id", data.id).eq("user_id", context.userId).maybeSingle();
    const d = (r?.data ?? {}) as Record<string, unknown>, html = String(d.html ?? "");
    if (!r || r.step !== "inspect" || !html || docHash(html) !== data.hash || (d.inspection as { hash?: string } | undefined)?.hash === data.hash) return { ok: false };
    const prior = d.inspection as InspectionState | undefined, rounds = (prior?.rounds ?? 0) + 1, removed = prior?.removed ?? [], aiRepaired = prior?.aiRepaired ?? [];
    const complete = completeInspection(data.report, html);
    const classified = classifyInspection(data.report, html);
    const found = complete ? findings(classified) : [];
    const screens = new Set(classified.runs.flatMap((run) => run.screens.filter((s) => s.shown && !s.owner).map((s) => s.id))).size;
    let next: Record<string, unknown>;
    const queued = found.length && rounds <= INSPECT_ROUNDS && hasFreeDesign(html);
    if (queued) {
      const budget = d.repairBudget as { startedAt: number; attempts: number } | undefined;
      next = { ...d, awaiting: null, visualRepair: { hash: data.hash, found, startedAt: budget?.startedAt ?? Date.now(), attempts: budget?.attempts ?? 0 }, inspection: { ...prior, status: "repairing", rounds, screens, removed, aiRepaired, open: found.slice(0, 20) } };
    }
    else {
      const confirmedAi = complete && !found.length ? [...aiRepaired, ...(prior?.pendingAi ?? [])] : aiRepaired;
      const confirmedRemoved = complete && !found.length ? [...removed, ...(prior?.pendingRemoved ?? [])] : removed;
      const state: InspectionState = !complete ? { status: "skipped", rounds, screens: 0, removed, aiRepaired, open: [] } : { status: found.length ? "accepted" : confirmedRemoved.length || confirmedAi.length ? "healed" : "passed", rounds, screens, removed: confirmedRemoved, aiRepaired: confirmedAi, open: found.slice(0, 20) };
      next = { ...d, awaiting: null, inspection: { ...state, hash: data.hash }, ...(!complete || found.length ? { planningHold: { kind: "invalid", questions: [], reasons: [!complete ? "O teste automático não terminou. A entrega foi pausada; reabra o projeto para tentar o teste novamente." : "O teste automático encontrou um problema que não pôde corrigir. A entrega foi pausada; volte ao projeto para revisar o pedido."] } } : {}) };
    }
    const { data: saved } = await context.supabase.from("nx_saas_jobs").update({ ...(queued ? { step: "repair" } : {}), data: next as never, updated_at: new Date().toISOString() }).eq("id", data.id).eq("user_id", context.userId).eq("updated_at", r.updated_at).select("id").maybeSingle();
    return { ok: !!saved };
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
    return { html: r && !isCompiledApp(r.v.html) && !r.v.html.includes('id="nx-visual-polish"') ? r.v.html : null };
  });

/** Etapa extra: IA olha o print e o polimento vira nova versão. Falha/sem correção → nada muda. */
export const polishSaasJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; shot: string }) => ({ id: String(d.id), shot: String(d.shot) }))
  .handler(async ({ data, context }) => {
    const { isValidShot, applyPolish } = await import("./critique");
    if (!isValidShot(data.shot)) return { applied: false };
    const r = await deliveredVersion(data.id, context.userId, context.supabase as never);
    if (!r || isCompiledApp(r.v.html) || r.v.html.includes('id="nx-visual-polish"')) return { applied: false };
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
