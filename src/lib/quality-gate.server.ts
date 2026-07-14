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

export interface QualityGateOptions<T> {
  flow: "projects" | "creatives" | string;
  userId: string;
  projectId?: string | null;
  minScore?: number; // default 70
  maxAttempts?: number; // default 2
  meta?: Record<string, unknown>;
  generate: (attempt: number, previous?: { output: T; report: QualityReport }) => Promise<T>;
  evaluate: (output: T) => QualityReport | Promise<QualityReport>;
}

export interface QualityGateResult<T> {
  output: T;
  report: QualityReport;
  attempts: number;
  durationMs: number;
}

export class QualityGateFailure extends Error {
  readonly code = "QUALITY_GATE_FAILED" as const;
  report: QualityReport;
  attempts: number;
  durationMs: number;
  flow: string;
  constructor(flow: string, report: QualityReport, attempts: number, durationMs: number) {
    super(
      `NEXORA_QUALITY_GATE_FAILED: fluxo "${flow}" reprovado após ${attempts} tentativa(s) (score ${report.score}).`,
    );
    this.name = "QualityGateFailure";
    this.flow = flow;
    this.report = report;
    this.attempts = attempts;
    this.durationMs = durationMs;
  }
}

export async function runWithQualityGate<T>(opts: QualityGateOptions<T>): Promise<QualityGateResult<T>> {
  const minScore = opts.minScore ?? 70;
  const maxAttempts = Math.max(1, Math.min(opts.maxAttempts ?? 2, 3));
  const started = Date.now();

  let attempt = 0;
  let output!: T;
  let report!: QualityReport;
  let previous: { output: T; report: QualityReport } | undefined;

  while (attempt < maxAttempts) {
    attempt++;
    output = await opts.generate(attempt, previous);
    report = await opts.evaluate(output);
    if (report.passed && report.score >= minScore) break;
    previous = { output, report };
  }

  const durationMs = Date.now() - started;
  const passed = report.passed && report.score >= minScore;

  try {
    await supabaseAdmin.from("nexora_quality_logs").insert({
      user_id: opts.userId,
      flow: opts.flow,
      project_id: opts.projectId ?? null,
      score: report.score,
      passed,
      attempts: attempt,
      duration_ms: durationMs,
      issues: report.issues as never,
      meta: (opts.meta ?? {}) as never,
    });
  } catch (e) {
    console.warn("[quality-gate] log insert failed", (e as Error)?.message);
  }

  if (!passed) {
    // Falha controlada: nunca entregar conteúdo reprovado ao chamador.
    throw new QualityGateFailure(opts.flow, report, attempt, durationMs);
  }

  return { output, report, attempts: attempt, durationMs };
}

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

export const QualityGate = { runWithQualityGate, evaluateProjectHtml, evaluateCreatives };
