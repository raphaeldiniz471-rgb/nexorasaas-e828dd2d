/**
 * NEXORA — QUALITY GATE (validação programática de saídas da IA).
 *
 * Substitui a auto-revisão baseada em prompt por checagens executáveis.
 * Reutilizável: cada fluxo passa seu `evaluator` + `regenerate`.
 * - Score objetivo 0..100
 * - Retry apenas se reprovado, até `maxAttempts`
 * - Log persistido em `nexora_quality_logs`
 *
 * NÃO altera Gateway, Render Pipeline, Banco (schema), Créditos ou Subcérebros.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  evaluateSemanticQuality,
  buildSemanticRetryDirective,
  type SemanticReport,
} from "./quality-brain.server";
import { getQualityProfile, getProfileName, type QualityProfileName } from "./quality-profiles";


export interface QualityIssue {
  code: string;
  message: string;
  weight: number; // pontos descontados
}

export interface QualityReport {
  score: number; // 0..100
  passed: boolean;
  issues: QualityIssue[];
}

export interface QualityGateSemanticConfig<T> {
  enabled?: boolean;
  brain: string;
  objective: string;
  context?: string;
  minSemanticScore?: number;
  /** Peso do score semântico no finalScore (0..1). Default 0.4. */
  weight?: number;
  serialize?: (output: T) => string;
}

export interface QualityGateOptions<T> {
  flow: "projects" | "creatives" | string;
  userId: string;
  projectId?: string | null;
  minScore?: number; // default vem do profile
  maxAttempts?: number; // default 2
  meta?: Record<string, unknown>;
  /** Override do perfil de qualidade. Se ausente, resolve por FLOW_PROFILE. */
  profile?: QualityProfileName;
  generate: (
    attempt: number,
    previous?: { output: T; report: QualityReport; semantic?: SemanticReport },
  ) => Promise<T>;
  evaluate: (output: T) => QualityReport | Promise<QualityReport>;
  semantic?: QualityGateSemanticConfig<T>;
}

export interface QualityGateResult<T> {
  output: T;
  report: QualityReport;
  attempts: number;
  durationMs: number;
  semantic?: SemanticReport;
  finalScore?: number;
}

export class QualityGateFailure extends Error {
  readonly code = "QUALITY_GATE_FAILED" as const;
  report: QualityReport;
  attempts: number;
  durationMs: number;
  flow: string;
  semantic?: SemanticReport;
  finalScore?: number;
  constructor(flow: string, report: QualityReport, attempts: number, durationMs: number, semantic?: SemanticReport, finalScore?: number) {
    super(
      `NEXORA_QUALITY_GATE_FAILED: fluxo "${flow}" reprovado após ${attempts} tentativa(s) (score ${report.score}).`,
    );
    this.name = "QualityGateFailure";
    this.flow = flow;
    this.report = report;
    this.attempts = attempts;
    this.durationMs = durationMs;
    this.semantic = semantic;
    this.finalScore = finalScore;
  }
}

type SemanticStatus = "completed" | "skipped" | "failed";
type SemanticExecutionReason =
  | "executed_required"
  | "executed_override"
  | "skipped_normal_profile"
  | "skipped_structural_failure"
  | "failed_quality_brain"
  | "not_configured";
interface SemanticAudit {
  status: SemanticStatus;
  reason?: string;
  score?: number;
  dimensions?: SemanticReport["dimensions"];
  weaknesses?: string[];
  recommendations?: string[];
  strengths?: string[];
  fallback?: boolean;
  brain?: string | null;
  durationMs?: number;
}

function resolveExecutionReason(
  audit: SemanticAudit,
  profile: { semanticRequired: boolean },
  hasSemanticCfg: boolean,
  overrideEnabled: boolean,
): SemanticExecutionReason {
  if (audit.status === "failed") return "failed_quality_brain";
  if (audit.status === "completed") {
    if (profile.semanticRequired) return "executed_required";
    return "executed_override";
  }
  // skipped
  if (audit.reason === "structural_gate_failed") return "skipped_structural_failure";
  if (audit.reason === "profile_normal") return "skipped_normal_profile";
  if (audit.reason === "no_semantic_config") return "not_configured";
  if (!hasSemanticCfg && !overrideEnabled) {
    return profile.semanticRequired ? "not_configured" : "skipped_normal_profile";
  }
  return "not_configured";
}

export async function runWithQualityGate<T>(opts: QualityGateOptions<T>): Promise<QualityGateResult<T>> {
  const profile = getQualityProfile(opts.flow, opts.profile);
  const profileName = getProfileName(opts.flow, opts.profile);
  const minScore = opts.minScore ?? profile.minStructuralScore;
  const maxAttempts = Math.max(1, Math.min(opts.maxAttempts ?? 2, 3));
  const started = Date.now();
  const semanticCfgRaw = opts.semantic?.enabled === false ? undefined : opts.semantic;
  // Se o perfil dispensa semântico e o chamador não forçou, pula.
  const semanticCfg = semanticCfgRaw && (profile.semanticRequired || semanticCfgRaw.enabled === true) ? semanticCfgRaw : undefined;
  // Pesos: prioridade override do call-site > profile. Renormaliza para somar 1.
  const rawSemWeight = semanticCfg?.weight ?? profile.semanticWeight;
  const semWeight = Math.max(0, Math.min(1, rawSemWeight));
  const structWeight = Math.max(0, Math.min(1, 1 - semWeight));
  const semMin = semanticCfg?.minSemanticScore ?? profile.minSemanticScore;

  let attempt = 0;
  let output!: T;
  let report!: QualityReport;
  let semantic: SemanticReport | undefined;
  let audit: SemanticAudit = { status: "skipped", reason: "not_configured" };
  let finalScore = 0;
  let previous: { output: T; report: QualityReport; semantic?: SemanticReport } | undefined;

  while (attempt < maxAttempts) {
    attempt++;
    output = await opts.generate(attempt, previous);
    report = await opts.evaluate(output);
    const structuralOk = report.passed && report.score >= minScore;

    semantic = undefined;
    if (!structuralOk) {
      audit = { status: "skipped", reason: "structural_gate_failed" };
    } else if (!semanticCfg) {
      audit = { status: "skipped", reason: profile.semanticRequired ? "no_semantic_config" : "profile_normal" };
    } else {
      const semStart = Date.now();
      try {
        semantic = await evaluateSemanticQuality({
          output: output as unknown,
          flow: opts.flow,
          brain: semanticCfg.brain,
          objective: semanticCfg.objective,
          context: semanticCfg.context,
          userId: opts.userId,
          minScore: semMin,
          serialize: semanticCfg.serialize as ((o: unknown) => string) | undefined,
        });
        audit = {
          status: "completed",
          score: semantic.semanticScore,
          dimensions: semantic.dimensions,
          weaknesses: semantic.weaknesses,
          recommendations: semantic.recommendations,
          strengths: semantic.strengths,
          fallback: semantic.fallback ?? false,
          brain: semanticCfg.brain,
          durationMs: Date.now() - semStart,
        };
      } catch (err) {
        console.warn("[quality-gate] semantic evaluation error", (err as Error)?.message);
        audit = {
          status: "failed",
          reason: "quality_brain_error",
          brain: semanticCfg.brain,
          durationMs: Date.now() - semStart,
        };
        semantic = undefined;
      }
    }

    finalScore = semantic
      ? Math.round(report.score * structWeight + semantic.semanticScore * semWeight)
      : report.score;

    // Falha do Quality Brain quando obrigatório NUNCA libera output.
    if (audit.status === "failed" && profile.semanticRequired) {
      previous = { output, report, semantic };
      continue;
    }

    const semanticOk = !semantic || (semantic.passed && semantic.semanticScore >= semMin);
    if (structuralOk && semanticOk && finalScore >= minScore) break;
    previous = { output, report, semantic };
  }

  const durationMs = Date.now() - started;
  const structuralOk = report.passed && report.score >= minScore;
  const semanticOk = !semantic || (semantic.passed && semantic.semanticScore >= semMin);
  const brainFailedRequired = audit.status === "failed" && profile.semanticRequired;
  const passed = structuralOk && semanticOk && finalScore >= minScore && !brainFailedRequired;
  const qualityStatus: "passed" | "failed" = passed ? "passed" : "failed";
  const semanticExecuted = audit.status === "completed";
  const effectiveStructuralWeight = semantic ? structWeight : 1;
  const effectiveSemanticWeight = semantic ? semWeight : 0;
  const configuredStructuralWeight = profile.structuralWeight;
  const configuredSemanticWeight = profile.semanticWeight;
  const executionReason = resolveExecutionReason(
    audit,
    profile,
    !!semanticCfg,
    opts.semantic?.enabled === true,
  );

  try {
    await supabaseAdmin.from("nexora_quality_logs").insert({
      user_id: opts.userId,
      flow: opts.flow,
      brain: (opts.meta as { brain?: string } | undefined)?.brain ?? null,
      project_id: opts.projectId ?? null,
      score: report.score,
      passed,
      attempts: attempt,
      duration_ms: durationMs,
      issues: report.issues as never,
      quality_status: qualityStatus,
      semantic_score: semantic?.semanticScore ?? null,
      final_score: finalScore,
      structural_weight: effectiveStructuralWeight,
      semantic_weight: effectiveSemanticWeight,
      configured_structural_weight: configuredStructuralWeight,
      configured_semantic_weight: configuredSemanticWeight,
      effective_structural_weight: effectiveStructuralWeight,
      effective_semantic_weight: effectiveSemanticWeight,
      semantic_execution_reason: executionReason,
      semantic_analysis: audit as never,
      meta: {
        ...(opts.meta ?? {}),
        qualityStatus,
        structuralScore: report.score,
        semanticScore: semantic?.semanticScore ?? null,
        finalScore,
        structuralWeight: effectiveStructuralWeight,
        semanticWeight: effectiveSemanticWeight,
        profile: profileName,
        semanticStatus: audit.status,
        semanticExecuted,
        semanticDurationMs: audit.durationMs ?? null,
        configuredWeights: {
          structural: configuredStructuralWeight,
          semantic: configuredSemanticWeight,
        },
        effectiveWeights: {
          structural: effectiveStructuralWeight,
          semantic: effectiveSemanticWeight,
        },
        semanticExecutionReason: executionReason,
      } as never,
    });
  } catch (e) {
    console.warn("[quality-gate] log insert failed", (e as Error)?.message);
  }

  // FASE 4.4.1 — atualiza camada de inteligência de forma assíncrona (fire-and-forget).
  try {
    const mod = await import("./quality-intelligence.server");
    mod.scheduleQualityIntelligenceUpdate();
  } catch (e) {
    console.warn("[quality-gate] intelligence trigger failed", (e as Error)?.message);
  }

  // FASE 5 — Continuous Learning / Brain Performance / Decision log (fire-and-forget).
  try {
    const brainName =
      (opts.semantic?.brain as string | undefined) ??
      (opts.meta?.brain as string | undefined) ??
      (opts.meta?.brainName as string | undefined) ??
      null;
    const model = (opts.meta?.model as string | undefined) ?? null;
    const costUsd = typeof opts.meta?.costUsd === "number" ? (opts.meta.costUsd as number) : undefined;
    const issueCodes = (report.issues ?? []).map((i) => i.code).filter(Boolean);

    void (async () => {
      try {
        const learning = await import("./continuous-learning.server");
        await learning.recordLearningEvent({
          brainName: brainName ?? "unknown",
          flow: opts.flow,
          qualityScore: report.score,
          semanticScore: semantic?.semanticScore,
          finalScore,
          approved: passed,
          retryCount: Math.max(0, attempt - 1),
          fallback: false,
          regression: false,
          issueCodes,
          model: model ?? undefined,
          costUsd,
          metadata: {
            projectId: opts.projectId ?? null,
            profile: profileName,
            semanticStatus: audit.status,
            durationMs,
          },
        });
      } catch (e) {
        console.warn("[quality-gate] learning hook failed", (e as Error)?.message);
      }
      if (brainName) {
        try {
          const perf = await import("./brain-performance.server");
          await perf.updateBrainPerformance(brainName, opts.flow);
        } catch (e) {
          console.warn("[quality-gate] perf hook failed", (e as Error)?.message);
        }
      }
      try {
        const orch = await import("./ai-orchestrator.server");
        orch.logDecision({
          flow: opts.flow,
          decision: passed ? "quality_gate_pass" : "quality_gate_fail",
          reason: passed ? `score ${finalScore}` : `score ${finalScore} < ${minScore}`,
          modelSelected: model,
          profileSelected: profileName,
          meta: { attempts: attempt, brain: brainName, finalScore, durationMs },
        });
      } catch (e) {
        console.warn("[quality-gate] decision log failed", (e as Error)?.message);
      }
      if (Math.random() < 0.05) {
        try {
          const sim = await import("./brain-evolution-simulator.server");
          const fn = (sim as unknown as { runPendingSimulations?: (n: number) => Promise<unknown> }).runPendingSimulations;
          if (typeof fn === "function") await fn(3);
        } catch { /* silencioso */ }
      }
    })();
  } catch (e) {
    console.warn("[quality-gate] learning wiring error", (e as Error)?.message);
  }

  if (!passed) {
    // Falha controlada: nunca entregar conteúdo reprovado ao chamador.
    throw new QualityGateFailure(opts.flow, report, attempt, durationMs, semantic, finalScore);
  }

  return { output, report, attempts: attempt, durationMs, semantic, finalScore };
}

export { buildSemanticRetryDirective };



// ---------- Avaliadores específicos ----------

const PLACEHOLDER_RE = /(lorem ipsum|placeholder|coloque aqui|seu texto aqui|texto de exemplo|todo:|\[.*(nome|texto|title).*\])/i;

const REQUIRED_PROJECT_SECTIONS = ["hero", "features", "cta", "footer"] as const;

export function evaluateProjectHtml(html: string, ctx?: { minLength?: number }): QualityReport {
  const issues: QualityIssue[] = [];
  const minLength = ctx?.minLength ?? 4000;

  if (!html || typeof html !== "string") {
    return { score: 0, passed: false, issues: [{ code: "no_html", message: "HTML ausente", weight: 100 }] };
  }
  const lower = html.toLowerCase();

  if (html.length < minLength) issues.push({ code: "too_short", message: `HTML curto (${html.length})`, weight: 25 });

  // Estrutura mínima
  if (!/<section|<main|<header|<article/i.test(html)) issues.push({ code: "no_structure", message: "Sem seções semânticas", weight: 20 });
  // Seções obrigatórias (heurística por classe/atributo/texto)
  const missing = REQUIRED_PROJECT_SECTIONS.filter(
    (s) => !lower.includes(s) && !new RegExp(`data-section=["']${s}`).test(lower),
  );
  if (missing.length) issues.push({ code: "missing_sections", message: `Faltam: ${missing.join(", ")}`, weight: 10 * missing.length });

  // CTA real
  if (!/<a\s[^>]*href=["']https?:\/\//i.test(html) && !/<button/i.test(html)) {
    issues.push({ code: "no_cta", message: "Sem CTA (button/link)", weight: 15 });
  }
  // Placeholder / texto genérico
  if (PLACEHOLDER_RE.test(html)) issues.push({ code: "placeholder", message: "Contém placeholder", weight: 20 });

  // Coerência mínima: pelo menos 1 h1
  if (!/<h1[\s>]/i.test(html)) issues.push({ code: "no_h1", message: "Sem <h1>", weight: 10 });

  const penalty = issues.reduce((a, i) => a + i.weight, 0);
  const score = Math.max(0, 100 - penalty);
  return { score, passed: score >= 70, issues };
}

export interface CreativesShape {
  bigIdea?: string;
  audience?: string;
  angle?: string;
  creatives?: Array<{
    platform?: string;
    format?: string;
    hook?: string;
    script?: Array<{ scene?: string; narration?: string; onScreenText?: string }>;
    caption?: string;
    cta?: string;
    hashtags?: string[];
  }>;
}

export function evaluateCreatives(out: CreativesShape, ctx?: { platforms: string[]; variations: number }): QualityReport {
  const issues: QualityIssue[] = [];
  if (!out || typeof out !== "object") {
    return { score: 0, passed: false, issues: [{ code: "no_output", message: "Sem saída", weight: 100 }] };
  }
  if (!out.bigIdea || out.bigIdea.length < 8) issues.push({ code: "no_big_idea", message: "bigIdea ausente/curta", weight: 15 });
  if (!out.audience) issues.push({ code: "no_audience", message: "audience ausente", weight: 10 });
  if (!out.angle) issues.push({ code: "no_angle", message: "angle ausente", weight: 10 });

  const creatives = out.creatives ?? [];
  if (!creatives.length) {
    issues.push({ code: "no_creatives", message: "Nenhum criativo", weight: 60 });
  } else {
    if (ctx) {
      const expected = ctx.platforms.length * ctx.variations;
      if (creatives.length < expected) {
        issues.push({ code: "count_mismatch", message: `Esperado ${expected}, veio ${creatives.length}`, weight: 12 });
      }
      const missingPlat = ctx.platforms.filter((p) => !creatives.some((c) => c.platform === p));
      if (missingPlat.length) issues.push({ code: "missing_platform", message: `Sem: ${missingPlat.join(",")}`, weight: 15 });
    }
    creatives.forEach((c, i) => {
      const tag = `#${i + 1}`;
      if (!c.hook || c.hook.length < 8) issues.push({ code: "no_hook", message: `${tag} sem hook`, weight: 6 });
      if (!c.cta || c.cta.length < 3) issues.push({ code: "no_cta", message: `${tag} sem CTA`, weight: 6 });
      if (!c.caption || c.caption.length < 20) issues.push({ code: "weak_caption", message: `${tag} legenda fraca`, weight: 4 });
      if (!Array.isArray(c.hashtags) || c.hashtags.length < 3) issues.push({ code: "few_hashtags", message: `${tag} poucas hashtags`, weight: 3 });
      if (!Array.isArray(c.script) || c.script.length < 3) issues.push({ code: "short_script", message: `${tag} roteiro curto`, weight: 5 });
      if (PLACEHOLDER_RE.test(`${c.hook} ${c.caption} ${c.cta}`)) issues.push({ code: "placeholder", message: `${tag} placeholder`, weight: 8 });
    });
  }

  const penalty = issues.reduce((a, i) => a + i.weight, 0);
  const score = Math.max(0, 100 - penalty);
  return { score, passed: score >= 70, issues };
}

// ---------- SystemSpec ----------

export interface SystemSpecShape {
  systemType?: string;
  intention?: { goal?: string; audience?: string; business?: string; summary?: string; niche?: string };
  entities?: Array<{ name?: string; fields?: Array<{ name?: string; type?: string; ref?: string }>; relations?: Array<{ to?: string; kind?: string }> }>;
  states?: Array<{ entity?: string; machine?: Array<{ name?: string; initial?: boolean; terminal?: boolean }> }>;
  flows?: Array<{ entity?: string; from?: string; to?: string; trigger?: string }>;
  modules?: Array<{ name?: string; entities?: string[] }>;
  pages?: Array<{ slug?: string; title?: string; type?: string; entity?: string; module?: string }>;
  navigation?: Array<{ label?: string; route?: string }>;
  roles?: Array<{ name?: string; label?: string; isDefault?: boolean }>;
  permissions?: Array<{ role?: string; entity?: string; canView?: boolean; canCreate?: boolean; canUpdate?: boolean; canDelete?: boolean; canTransition?: boolean }>;
}

export function evaluateSystemSpec(spec: SystemSpecShape): QualityReport {
  const issues: QualityIssue[] = [];
  if (!spec || typeof spec !== "object") {
    return { score: 0, passed: false, issues: [{ code: "no_spec", message: "SystemSpec ausente", weight: 100 }] };
  }

  if (!spec.systemType) issues.push({ code: "no_system_type", message: "systemType ausente", weight: 15 });
  if (!spec.intention?.goal) issues.push({ code: "no_intention_goal", message: "intention.goal vazio", weight: 10 });

  const entities = Array.isArray(spec.entities) ? spec.entities : [];
  const entityNames = new Set(entities.map((e) => (e.name ?? "").toLowerCase()).filter(Boolean));
  if (entities.length < 2) issues.push({ code: "few_entities", message: `Entidades insuficientes (${entities.length})`, weight: 25 });
  entities.forEach((e, i) => {
    const tag = e.name || `#${i + 1}`;
    if (!e.name) issues.push({ code: "entity_no_name", message: `Entidade ${tag} sem name`, weight: 8 });
    if (!Array.isArray(e.fields) || e.fields.length < 1) issues.push({ code: "entity_no_fields", message: `Entidade ${tag} sem fields`, weight: 8 });
    else e.fields.forEach((f, j) => {
      if (!f.name || !f.type) issues.push({ code: "field_incomplete", message: `${tag}.field#${j + 1} incompleto`, weight: 3 });
      if (f.type === "ref" && f.ref && !entityNames.has(f.ref.toLowerCase()))
        issues.push({ code: "ref_missing", message: `${tag}.${f.name} ref->${f.ref} inexistente`, weight: 5 });
    });
    (e.relations ?? []).forEach((r) => {
      if (r.to && !entityNames.has(r.to.toLowerCase()))
        issues.push({ code: "relation_missing", message: `${tag}→${r.to} não existe`, weight: 5 });
    });
  });

  const states = Array.isArray(spec.states) ? spec.states : [];
  states.forEach((s) => {
    if (s.entity && !entityNames.has(s.entity.toLowerCase()))
      issues.push({ code: "state_orphan", message: `Estado de "${s.entity}" sem entidade`, weight: 4 });
    if (!Array.isArray(s.machine) || s.machine.length < 1)
      issues.push({ code: "state_empty", message: `Máquina de ${s.entity} vazia`, weight: 4 });
  });

  const flows = Array.isArray(spec.flows) ? spec.flows : [];
  flows.forEach((f, i) => {
    const tag = `flow#${i + 1}`;
    if (!f.entity || !f.from || !f.to || !f.trigger)
      issues.push({ code: "flow_incomplete", message: `${tag} incompleto`, weight: 3 });
    if (f.entity && !entityNames.has(f.entity.toLowerCase()))
      issues.push({ code: "flow_orphan", message: `${tag} entidade "${f.entity}" inexistente`, weight: 4 });
  });

  const modules = Array.isArray(spec.modules) ? spec.modules : [];
  modules.forEach((m, i) => {
    const tag = m.name || `mod#${i + 1}`;
    if (!m.name) issues.push({ code: "module_no_name", message: `Módulo ${tag} sem name`, weight: 4 });
    (m.entities ?? []).forEach((en) => {
      if (!entityNames.has(en.toLowerCase()))
        issues.push({ code: "module_entity_missing", message: `Módulo ${tag} referencia "${en}" inexistente`, weight: 4 });
    });
  });

  const moduleNames = new Set(modules.map((m) => (m.name ?? "").toLowerCase()).filter(Boolean));
  const pages = Array.isArray(spec.pages) ? spec.pages : [];
  pages.forEach((p, i) => {
    const tag = p.slug || `pg#${i + 1}`;
    if (!p.slug || !p.title || !p.type) issues.push({ code: "page_incomplete", message: `Página ${tag} incompleta`, weight: 3 });
    if (p.module && !moduleNames.has(p.module.toLowerCase()))
      issues.push({ code: "page_module_missing", message: `Página ${tag} referencia módulo "${p.module}" inexistente`, weight: 2 });
    if (p.entity && !entityNames.has(p.entity.toLowerCase()))
      issues.push({ code: "page_entity_missing", message: `Página ${tag} referencia entidade "${p.entity}" inexistente`, weight: 2 });
  });

  const pageSlugs = new Set(pages.map((p) => (p.slug ?? "").toLowerCase()).filter(Boolean));
  const nav = Array.isArray(spec.navigation) ? spec.navigation : [];
  nav.forEach((n, i) => {
    const tag = n.label || `nav#${i + 1}`;
    if (!n.label || !n.route) issues.push({ code: "nav_incomplete", message: `Nav ${tag} incompleto`, weight: 2 });
    if (n.route && pageSlugs.size && !pageSlugs.has(n.route.toLowerCase()) && !pageSlugs.has(n.route.replace(/^\//, "").toLowerCase()))
      issues.push({ code: "nav_orphan", message: `Nav "${tag}" aponta para rota "${n.route}" sem página`, weight: 1 });
  });

  const roles = Array.isArray(spec.roles) ? spec.roles : [];
  const roleNames = new Set(roles.map((r) => (r.name ?? "").toLowerCase()).filter(Boolean));
  roles.forEach((r, i) => {
    if (!r.name) issues.push({ code: "role_no_name", message: `Role #${i + 1} sem name`, weight: 2 });
  });
  if (roles.length > 1 && !roles.some((r) => r.isDefault)) {
    issues.push({ code: "roles_no_default", message: "Nenhuma role marcada como isDefault", weight: 2 });
  }

  const perms = Array.isArray(spec.permissions) ? spec.permissions : [];
  perms.forEach((p, i) => {
    const tag = `perm#${i + 1}`;
    if (!p.role || !p.entity) issues.push({ code: "perm_incomplete", message: `${tag} incompleto`, weight: 2 });
    if (p.role && roleNames.size && !roleNames.has(p.role.toLowerCase()))
      issues.push({ code: "perm_role_missing", message: `${tag} role "${p.role}" inexistente`, weight: 2 });
    if (p.entity && !entityNames.has(p.entity.toLowerCase()))
      issues.push({ code: "perm_entity_missing", message: `${tag} entidade "${p.entity}" inexistente`, weight: 2 });
  });

  const blob = JSON.stringify(spec);
  if (PLACEHOLDER_RE.test(blob)) issues.push({ code: "placeholder", message: "SystemSpec contém placeholder", weight: 20 });

  const penalty = issues.reduce((a, i) => a + i.weight, 0);
  const score = Math.max(0, 100 - penalty);
  return { score, passed: score >= 70, issues };
}

// ---------- Blueprint ----------

export interface BlueprintShape {
  summary?: string;
  goal?: string;
  audience?: string;
  businessName?: string;
  niche?: string;
  modules?: Array<{ name?: string; purpose?: string; entities?: string[] }>;
  pages?: Array<{ slug?: string; title?: string; type?: string; module?: string; sections?: Array<{ kind?: string; title?: string; data?: string }> }>;
  navigation?: Array<{ label?: string; route?: string; group?: string }>;
  kpis?: string[];
  charts?: string[];
  integrations?: string[];
  uxNotes?: string;
  design?: { mood?: string; primary?: string; accent?: string; surface?: string; text?: string; font?: string; density?: string; layout?: string };
}

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export function evaluateBlueprint(bp: BlueprintShape, specEntities?: string[]): QualityReport {
  const issues: QualityIssue[] = [];
  if (!bp || typeof bp !== "object") {
    return { score: 0, passed: false, issues: [{ code: "no_blueprint", message: "Blueprint ausente", weight: 100 }] };
  }

  if (!bp.businessName) issues.push({ code: "no_business", message: "businessName vazio", weight: 10 });
  if (!bp.niche) issues.push({ code: "no_niche", message: "niche vazio", weight: 8 });
  if (!bp.goal) issues.push({ code: "no_goal", message: "goal vazio", weight: 8 });
  if (!bp.summary) issues.push({ code: "no_summary", message: "summary vazio", weight: 5 });

  const modules = Array.isArray(bp.modules) ? bp.modules : [];
  if (modules.length < 3) issues.push({ code: "few_modules", message: `Módulos insuficientes (${modules.length})`, weight: 20 });
  const moduleNames = new Set(modules.map((m) => (m.name ?? "").toLowerCase()).filter(Boolean));
  modules.forEach((m, i) => {
    const tag = m.name || `mod#${i + 1}`;
    if (!m.name) issues.push({ code: "module_no_name", message: `Módulo ${tag} sem name`, weight: 4 });
    if (!Array.isArray(m.entities) || m.entities.length < 1)
      issues.push({ code: "module_no_entities", message: `Módulo ${tag} sem entidades`, weight: 4 });
  });

  const pages = Array.isArray(bp.pages) ? bp.pages : [];
  if (pages.length < 4) issues.push({ code: "few_pages", message: `Páginas insuficientes (${pages.length})`, weight: 15 });
  pages.forEach((p, i) => {
    const tag = p.slug || `pg#${i + 1}`;
    if (!p.slug || !p.title || !p.type) issues.push({ code: "page_incomplete", message: `Página ${tag} incompleta`, weight: 4 });
    if (p.module && !moduleNames.has(p.module.toLowerCase()))
      issues.push({ code: "page_module_missing", message: `Página ${tag} referencia módulo "${p.module}" inexistente`, weight: 3 });
    if (!Array.isArray(p.sections) || p.sections.length < 1)
      issues.push({ code: "page_no_sections", message: `Página ${tag} sem sections`, weight: 3 });
  });

  const nav = Array.isArray(bp.navigation) ? bp.navigation : [];
  if (nav.length < 3) issues.push({ code: "few_nav", message: `Navegação insuficiente (${nav.length})`, weight: 8 });

  const d = bp.design;
  if (!d) issues.push({ code: "no_design", message: "design ausente", weight: 15 });
  else {
    (["primary", "accent", "surface", "text"] as const).forEach((k) => {
      const v = d[k];
      if (!v || !HEX_RE.test(v)) issues.push({ code: "bad_hex", message: `design.${k} inválido (${v ?? "vazio"})`, weight: 4 });
    });
    if (!d.font) issues.push({ code: "no_font", message: "design.font vazio", weight: 3 });
    if (!d.layout) issues.push({ code: "no_layout", message: "design.layout vazio", weight: 3 });
  }

  // Coerência com SystemSpec (opcional)
  if (specEntities && specEntities.length) {
    const specSet = new Set(specEntities.map((e) => e.toLowerCase()));
    modules.forEach((m) => (m.entities ?? []).forEach((en) => {
      if (en && !specSet.has(en.toLowerCase()))
        issues.push({ code: "bp_spec_mismatch", message: `Módulo referencia "${en}" fora do spec`, weight: 3 });
    }));
  }

  const blob = JSON.stringify(bp);
  if (PLACEHOLDER_RE.test(blob)) issues.push({ code: "placeholder", message: "Blueprint contém placeholder", weight: 20 });

  const penalty = issues.reduce((a, i) => a + i.weight, 0);
  const score = Math.max(0, 100 - penalty);
  return { score, passed: score >= 70, issues };
}

export interface QualityFallbackLog {
  flow: string;
  userId: string;
  projectId?: string | null;
  reason: string;
  attempts?: number;
  score?: number;
  issues?: QualityIssue[];
  meta?: Record<string, unknown>;
  /** Timestamp inicial do fluxo (Date.now()) para cálculo de duração real. */
  startedAt?: number;
  /** Duração explícita em ms (tem precedência sobre startedAt). */
  durationMs?: number;
}

/**
 * Registra explicitamente o acionamento de um fallback (não-IA / determinístico
 * / null) em `nexora_quality_logs`. Marca `passed=false`, grava
 * `quality_status="fallback"` como coluna e mantém `qualityStatus="fallback"`
 * em meta por compatibilidade retroativa.
 */
export async function logQualityFallback(entry: QualityFallbackLog): Promise<void> {
  const durationMs = entry.durationMs
    ?? (typeof entry.startedAt === "number" ? Math.max(0, Date.now() - entry.startedAt) : 0);
  try {
    await supabaseAdmin.from("nexora_quality_logs").insert({
      user_id: entry.userId,
      flow: entry.flow,
      brain: (entry.meta as { brain?: string } | undefined)?.brain ?? null,
      project_id: entry.projectId ?? null,
      score: entry.score ?? 0,
      passed: false,
      attempts: entry.attempts ?? 0,
      duration_ms: durationMs,
      issues: (entry.issues ?? []) as never,
      quality_status: "fallback",
      meta: { qualityStatus: "fallback", reason: entry.reason, ...(entry.meta ?? {}) } as never,
    });
  } catch (e) {
    console.warn("[quality-gate] fallback log insert failed", (e as Error)?.message);
  }
  try {
    const mod = await import("./quality-intelligence.server");
    mod.scheduleQualityIntelligenceUpdate();
  } catch (e) {
    console.warn("[quality-gate] intelligence trigger failed", (e as Error)?.message);
  }
}

// ---------- SiteSpec (Site Generator) ----------

export interface SiteSpecLite {
  brand?: string;
  tagline?: string;
  hero?: { headline?: string; sub?: string; ctaPrimary?: string; ctaSecondary?: string };
  features?: unknown[];
  faq?: unknown[];
  cta?: { headline?: string; sub?: string; button?: string };
  footer?: string;
  pricing?: unknown[];
  testimonials?: unknown[];
  palette?: Record<string, string>;
}

export function evaluateSiteSpec(
  site: SiteSpecLite,
  ctx?: { minFeatures?: number; blueprintMissing?: string[] },
): QualityReport {
  const issues: QualityIssue[] = [];
  if (!site || typeof site !== "object" || Object.keys(site).length === 0) {
    return { score: 0, passed: false, issues: [{ code: "no_site", message: "SiteSpec ausente/JSON inválido", weight: 100 }] };
  }
  if (!site.brand || String(site.brand).trim().length < 2) issues.push({ code: "no_brand", message: "brand vazio", weight: 15 });
  const headline = site.hero?.headline ?? "";
  if (!headline || headline.length < 5) issues.push({ code: "no_hero_headline", message: "hero.headline vazio/curto", weight: 15 });
  if (!site.hero?.ctaPrimary) issues.push({ code: "no_hero_cta", message: "hero.ctaPrimary vazio", weight: 8 });
  const features = Array.isArray(site.features) ? site.features : [];
  const min = ctx?.minFeatures ?? 4;
  if (features.length < min) issues.push({ code: "few_features", message: `features insuficientes (${features.length}/${min})`, weight: 15 });
  if (!Array.isArray(site.faq) || site.faq.length < 3) issues.push({ code: "few_faq", message: "FAQ insuficiente", weight: 8 });
  if (!site.cta?.headline || !site.cta?.button) issues.push({ code: "no_final_cta", message: "CTA final incompleto", weight: 10 });
  if (!site.footer) issues.push({ code: "no_footer", message: "footer vazio", weight: 5 });
  if (PLACEHOLDER_RE.test(JSON.stringify(site))) issues.push({ code: "placeholder", message: "Contém placeholder", weight: 20 });
  if (ctx?.blueprintMissing?.length) {
    issues.push({
      code: "blueprint_mismatch",
      message: `Blueprint incompleto: ${ctx.blueprintMissing.slice(0, 6).join("; ")}`,
      weight: Math.min(40, 6 * ctx.blueprintMissing.length),
    });
  }
  const penalty = issues.reduce((a, i) => a + i.weight, 0);
  const score = Math.max(0, 100 - penalty);
  return { score, passed: score >= 70, issues };
}

// ---------- Brand ----------

export function evaluateBrand(brand: string, ctx?: { prompt?: string; niche?: string }): QualityReport {
  const issues: QualityIssue[] = [];
  const b = (brand ?? "").trim();
  if (!b) return { score: 0, passed: false, issues: [{ code: "empty_brand", message: "brand vazio", weight: 100 }] };
  if (b.length < 2) issues.push({ code: "brand_too_short", message: "brand muito curto", weight: 40 });
  const words = b.split(/\s+/).filter(Boolean);
  if (words.length > 4) issues.push({ code: "brand_too_long", message: "brand com mais de 4 palavras", weight: 25 });
  if (PLACEHOLDER_RE.test(b)) issues.push({ code: "placeholder", message: "brand com placeholder", weight: 60 });
  if (ctx?.niche && b.toLowerCase() === ctx.niche.toLowerCase()) {
    issues.push({ code: "raw_niche", message: "brand igual ao nicho cru", weight: 25 });
  }
  const penalty = issues.reduce((a, i) => a + i.weight, 0);
  const score = Math.max(0, 100 - penalty);
  return { score, passed: score >= 70, issues };
}

// ---------- Reasoning (Site Brain analysis) ----------

export interface ReasoningShape {
  niche?: string;
  audience?: string;
  goal?: string;
  tone?: string;
  visualStyle?: string;
  cta?: string;
  brandHints?: string[];
  differentials?: string[];
}

export function evaluateReasoning(r: ReasoningShape): QualityReport {
  const issues: QualityIssue[] = [];
  if (!r || typeof r !== "object") {
    return { score: 0, passed: false, issues: [{ code: "no_reasoning", message: "reasoning vazio", weight: 100 }] };
  }
  if (!r.niche) issues.push({ code: "no_niche", message: "niche vazio", weight: 20 });
  if (!r.goal) issues.push({ code: "no_goal", message: "goal vazio", weight: 15 });
  if (!r.tone) issues.push({ code: "no_tone", message: "tone vazio", weight: 8 });
  if (!r.cta) issues.push({ code: "no_cta", message: "cta vazio", weight: 8 });
  if (!Array.isArray(r.brandHints) || r.brandHints.length < 1) {
    issues.push({ code: "no_brand_hints", message: "brandHints vazio", weight: 8 });
  }
  if (PLACEHOLDER_RE.test(JSON.stringify(r))) issues.push({ code: "placeholder", message: "reasoning com placeholder", weight: 25 });
  const penalty = issues.reduce((a, i) => a + i.weight, 0);
  const score = Math.max(0, 100 - penalty);
  return { score, passed: score >= 70, issues };
}

// ---------- Video Spec ----------

export interface VideoSpecEvalShape {
  totalDurationSec?: number;
  hook?: string;
  scenes?: Array<{ durationSec?: number; visual?: string; narration?: string; onScreenText?: string }>;
  cta?: { text?: string };
  copy?: { title?: string; caption?: string };
}

export function evaluateVideoSpec(v: VideoSpecEvalShape, ctx?: { requireCta?: boolean }): QualityReport {
  const issues: QualityIssue[] = [];
  if (!v || typeof v !== "object") {
    return { score: 0, passed: false, issues: [{ code: "no_video", message: "spec ausente", weight: 100 }] };
  }
  const dur = Number(v.totalDurationSec ?? 0);
  if (!(dur >= 3 && dur <= 120)) issues.push({ code: "bad_duration", message: `duração inválida (${dur})`, weight: 25 });
  const scenes = Array.isArray(v.scenes) ? v.scenes : [];
  if (scenes.length < 2) issues.push({ code: "few_scenes", message: `cenas insuficientes (${scenes.length})`, weight: 30 });
  scenes.forEach((s, i) => {
    const tag = `cena#${i + 1}`;
    if (!s.visual) issues.push({ code: "scene_no_visual", message: `${tag} sem visual`, weight: 6 });
    if (!(Number(s.durationSec) > 0)) issues.push({ code: "scene_bad_duration", message: `${tag} sem duração`, weight: 5 });
    if (!s.narration && !s.onScreenText) issues.push({ code: "scene_no_copy", message: `${tag} sem narração/texto`, weight: 4 });
  });
  if (!v.hook) issues.push({ code: "no_hook", message: "hook vazio", weight: 10 });
  if ((ctx?.requireCta ?? true) && !v.cta?.text) issues.push({ code: "no_cta", message: "CTA ausente", weight: 15 });
  if (PLACEHOLDER_RE.test(JSON.stringify(v))) issues.push({ code: "placeholder", message: "video com placeholder", weight: 20 });
  const penalty = issues.reduce((a, i) => a + i.weight, 0);
  const score = Math.max(0, 100 - penalty);
  return { score, passed: score >= 70, issues };
}

// ---------- Text-only responses (chatbot / assistant / support) ----------

const ERROR_LEAK_RE = /(stack trace|traceback|undefined is not|cannot read propert|NEXORA_[A-Z_]+_FAILED|process\.env|LOVABLE_API_KEY|Error:\s+[A-Z])/i;

export function evaluateChatbotResponse(text: string, ctx?: { minLen?: number; maxLen?: number }): QualityReport {
  const issues: QualityIssue[] = [];
  const t = (text ?? "").trim();
  const minLen = ctx?.minLen ?? 6;
  const maxLen = ctx?.maxLen ?? 0;
  if (!t) return { score: 0, passed: false, issues: [{ code: "empty", message: "resposta vazia", weight: 100 }] };
  if (t.length < minLen) issues.push({ code: "too_short", message: `resposta curta (${t.length})`, weight: 30 });
  if (maxLen > 0 && t.length > maxLen * 1.5) issues.push({ code: "too_long", message: "excede limite", weight: 10 });
  if (PLACEHOLDER_RE.test(t)) issues.push({ code: "placeholder", message: "contém placeholder", weight: 40 });
  if (ERROR_LEAK_RE.test(t)) issues.push({ code: "error_leak", message: "vazamento interno", weight: 60 });
  const penalty = issues.reduce((a, i) => a + i.weight, 0);
  const score = Math.max(0, 100 - penalty);
  return { score, passed: score >= 70, issues };
}

export function evaluateAssistantText(text: string): QualityReport {
  const issues: QualityIssue[] = [];
  const t = (text ?? "").trim();
  if (!t) return { score: 0, passed: false, issues: [{ code: "empty", message: "resposta vazia", weight: 100 }] };
  if (t.length < 8) issues.push({ code: "too_short", message: "texto curto", weight: 40 });
  if (PLACEHOLDER_RE.test(t)) issues.push({ code: "placeholder", message: "placeholder", weight: 40 });
  if (ERROR_LEAK_RE.test(t)) issues.push({ code: "error_leak", message: "vazamento interno", weight: 60 });
  const penalty = issues.reduce((a, i) => a + i.weight, 0);
  const score = Math.max(0, 100 - penalty);
  return { score, passed: score >= 70, issues };
}

export function evaluateSupportResponse(text: string): QualityReport {
  const issues: QualityIssue[] = [];
  const t = (text ?? "").trim();
  if (!t) return { score: 0, passed: false, issues: [{ code: "empty", message: "resposta vazia", weight: 100 }] };
  if (t.length < 10) issues.push({ code: "too_short", message: "curta", weight: 30 });
  if (PLACEHOLDER_RE.test(t)) issues.push({ code: "placeholder", message: "placeholder", weight: 40 });
  if (ERROR_LEAK_RE.test(t)) issues.push({ code: "error_leak", message: "vazamento", weight: 60 });
  if (/sb_secret_|sk_live_|sk_test_/.test(t)) issues.push({ code: "sensitive_key", message: "chave sensível", weight: 80 });
  const penalty = issues.reduce((a, i) => a + i.weight, 0);
  const score = Math.max(0, 100 - penalty);
  return { score, passed: score >= 70, issues };
}

export interface AgendaInsightShape {
  summary?: string;
  priorities?: string[];
  alerts?: string[];
  suggestion?: string;
}

export function evaluateAgendaInsight(out: AgendaInsightShape): QualityReport {
  const issues: QualityIssue[] = [];
  if (!out || typeof out !== "object") {
    return { score: 0, passed: false, issues: [{ code: "no_output", message: "sem saída", weight: 100 }] };
  }
  if (!out.summary || out.summary.trim().length < 5) issues.push({ code: "no_summary", message: "summary vazio", weight: 30 });
  if (!out.suggestion || out.suggestion.trim().length < 4) issues.push({ code: "no_suggestion", message: "suggestion vazia", weight: 20 });
  if (!Array.isArray(out.priorities)) issues.push({ code: "bad_priorities", message: "priorities inválido", weight: 10 });
  if (!Array.isArray(out.alerts)) issues.push({ code: "bad_alerts", message: "alerts inválido", weight: 10 });
  if (PLACEHOLDER_RE.test(JSON.stringify(out))) issues.push({ code: "placeholder", message: "placeholder", weight: 30 });
  const penalty = issues.reduce((a, i) => a + i.weight, 0);
  const score = Math.max(0, 100 - penalty);
  return { score, passed: score >= 70, issues };
}

export function evaluateFinanceResponse(out: { score?: number; strengths?: string[]; improvements?: string[]; summary?: string }): QualityReport {
  const issues: QualityIssue[] = [];
  if (!out || typeof out !== "object") {
    return { score: 0, passed: false, issues: [{ code: "no_output", message: "sem saída", weight: 100 }] };
  }
  if (typeof out.score !== "number" || out.score < 0 || out.score > 100) issues.push({ code: "bad_score", message: "score inválido", weight: 20 });
  if (!out.summary || out.summary.trim().length < 5) issues.push({ code: "no_summary", message: "summary vazio", weight: 20 });
  if (!Array.isArray(out.strengths)) issues.push({ code: "bad_strengths", message: "strengths inválido", weight: 10 });
  if (!Array.isArray(out.improvements)) issues.push({ code: "bad_improvements", message: "improvements inválido", weight: 10 });
  if (PLACEHOLDER_RE.test(JSON.stringify(out))) issues.push({ code: "placeholder", message: "placeholder", weight: 30 });
  const penalty = issues.reduce((a, i) => a + i.weight, 0);
  const score = Math.max(0, 100 - penalty);
  return { score, passed: score >= 70, issues };
}

export const QualityGate = {
  runWithQualityGate,
  evaluateProjectHtml,
  evaluateCreatives,
  evaluateSystemSpec,
  evaluateBlueprint,
  evaluateSiteSpec,
  evaluateBrand,
  evaluateReasoning,
  evaluateVideoSpec,
  evaluateChatbotResponse,
  evaluateAssistantText,
  evaluateSupportResponse,
  evaluateAgendaInsight,
  evaluateFinanceResponse,
  logQualityFallback,
};
