/**
 * NEXORA — QUALITY INTELLIGENCE LAYER (FASE 4.4.1)
 *
 * Camada analítica sobre `nexora_quality_logs`. NÃO altera Quality Gate,
 * Quality Brain, Quality Profiles ou fluxos de geração. Apenas:
 *  - agrega métricas por fluxo (e por cérebro),
 *  - identifica problemas recorrentes,
 *  - persiste em `nexora_quality_intelligence` (upsert),
 *  - expõe `getQualityDashboard()` para consumo interno.
 *
 * Chamadas assíncronas fire-and-forget: falha aqui NUNCA quebra geração.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export interface IssueAggregate {
  count: number;
  percentage: number;
}

export interface IssueAggregateWithSource extends IssueAggregate {
  source?: "structural" | "semantic";
}

export interface QualityMetrics {
  flow: string;
  brain: string;
  totalGenerations: number;
  approvedCount: number;
  failedCount: number;
  fallbackCount: number;
  approvalRate: number;
  averageScore: number;
  averageSemanticScore: number | null;
  averageFinalScore: number;
  averageAttempts: number;
  averageDuration: number;
  retryRate: number;
  commonIssues: Record<string, IssueAggregateWithSource>;
  modelPerformance: Record<string, unknown>;
}

interface QualityLogRow {
  flow: string;
  score: number | null;
  semantic_score: number | null;
  final_score: number | null;
  attempts: number | null;
  duration_ms: number | null;
  passed: boolean | null;
  quality_status: string | null;
  issues: unknown;
  semantic_analysis: unknown;
  meta: unknown;
}

/** Deriva o "cérebro" (subcategoria semântica) a partir do log. Nunca retorna null. */
function extractBrain(row: QualityLogRow): string {
  const sem = row.semantic_analysis as { brain?: string | null } | null;
  if (sem?.brain) return sem.brain;
  const meta = row.meta as { brain?: string | null } | null;
  if (meta?.brain) return meta.brain;
  const f = (row.flow ?? "").toLowerCase();
  if (f.includes("project") || f === "ai-builder") return "brain:projects";
  if (f.includes("creative")) return "brain:creatives";
  if (f.includes("chat") || f.includes("assistant") || f.includes("support")) return "brain:messages";
  if (f.includes("crm") || f.includes("agenda")) return "brain:crm";
  if (f.includes("site") || f.includes("blueprint") || f.includes("spec")) return "brain:sites";
  if (f.includes("video")) return "brain:videos";
  return "brain:unknown";
}

/** Normaliza texto de weakness/recommendation em um "issue code" agrupável. */
function normalizeSemanticCode(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .trim()
    .split(/\s+/)
    .slice(0, 4)
    .join("_")
    .slice(0, 60) || "unknown";
}

function num(v: unknown): number | null {
  const n = typeof v === "number" ? v : v == null ? NaN : Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Consulta logs e calcula métricas agrupadas por (flow, brain). */
export async function analyzeQualityMetrics(opts?: {
  sinceDays?: number;
  limit?: number;
}): Promise<QualityMetrics[]> {
  const sinceDays = opts?.sinceDays ?? 30;
  const limit = Math.min(opts?.limit ?? 5000, 20000);
  const since = new Date(Date.now() - sinceDays * 24 * 3600 * 1000).toISOString();

  const { data, error } = await supabaseAdmin
    .from("nexora_quality_logs")
    .select("flow, score, semantic_score, final_score, attempts, duration_ms, passed, quality_status, issues, semantic_analysis, meta, created_at")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw error;
  const rows = (data ?? []) as unknown as QualityLogRow[];

  type ModelStat = {
    ok: number;
    total: number;
    retries: number;
    sumScore: number; countScore: number;
    sumSem: number; countSem: number;
    sumFinal: number; countFinal: number;
  };
  type Bucket = {
    flow: string;
    brain: string;
    total: number;
    approved: number;
    failed: number;
    fallback: number;
    retried: number;
    sumScore: number;
    countScore: number;
    sumSem: number;
    countSem: number;
    sumFinal: number;
    countFinal: number;
    sumAttempts: number;
    countAttempts: number;
    sumDuration: number;
    countDuration: number;
    issues: Map<string, { count: number; source: "structural" | "semantic" }>;
    models: Map<string, ModelStat>;
  };

  const buckets = new Map<string, Bucket>();

  for (const row of rows) {
    const brain = extractBrain(row);
    const key = `${row.flow}::${brain}`;
    let b = buckets.get(key);
    if (!b) {
      b = {
        flow: row.flow, brain,
        total: 0, approved: 0, failed: 0, fallback: 0, retried: 0,
        sumScore: 0, countScore: 0,
        sumSem: 0, countSem: 0,
        sumFinal: 0, countFinal: 0,
        sumAttempts: 0, countAttempts: 0,
        sumDuration: 0, countDuration: 0,
        issues: new Map(),
        models: new Map(),
      };
      buckets.set(key, b);
    }
    b.total++;
    const status = row.quality_status ?? (row.passed ? "passed" : "failed");
    if (status === "fallback") b.fallback++;
    else if (row.passed) b.approved++;
    else b.failed++;

    const s = num(row.score); if (s !== null) { b.sumScore += s; b.countScore++; }
    const sem = num(row.semantic_score); if (sem !== null) { b.sumSem += sem; b.countSem++; }
    const fs = num(row.final_score); if (fs !== null) { b.sumFinal += fs; b.countFinal++; }
    const at = num(row.attempts);
    if (at !== null) {
      b.sumAttempts += at; b.countAttempts++;
      if (at > 1) b.retried++;
    }
    const du = num(row.duration_ms); if (du !== null) { b.sumDuration += du; b.countDuration++; }

    // Issues estruturais
    const issues = Array.isArray(row.issues) ? (row.issues as Array<{ code?: string }>) : [];
    for (const iss of issues) {
      const code = String(iss?.code ?? "unknown");
      const cur = b.issues.get(code);
      if (cur) cur.count++;
      else b.issues.set(code, { count: 1, source: "structural" });
    }

    // Issues semânticas (weaknesses + recommendations do Quality Brain)
    const semAn = row.semantic_analysis as {
      weaknesses?: unknown; recommendations?: unknown;
    } | null;
    const semItems: string[] = [];
    if (Array.isArray(semAn?.weaknesses)) semItems.push(...(semAn!.weaknesses as unknown[]).map(String));
    if (Array.isArray(semAn?.recommendations)) semItems.push(...(semAn!.recommendations as unknown[]).map(String));
    for (const raw of semItems) {
      const code = `sem:${normalizeSemanticCode(raw)}`;
      const cur = b.issues.get(code);
      if (cur) cur.count++;
      else b.issues.set(code, { count: 1, source: "semantic" });
    }

    // Model performance via meta.model / meta.provider
    const meta = row.meta as { model?: string; provider?: string } | null;
    const modelKey = meta?.model ?? meta?.provider;
    if (modelKey) {
      const cur: ModelStat = b.models.get(modelKey) ?? {
        ok: 0, total: 0, retries: 0,
        sumScore: 0, countScore: 0,
        sumSem: 0, countSem: 0,
        sumFinal: 0, countFinal: 0,
      };
      cur.total++;
      if (row.passed) cur.ok++;
      if (at !== null && at > 1) cur.retries++;
      if (s !== null) { cur.sumScore += s; cur.countScore++; }
      if (sem !== null) { cur.sumSem += sem; cur.countSem++; }
      if (fs !== null) { cur.sumFinal += fs; cur.countFinal++; }
      b.models.set(modelKey, cur);
    }
  }

  const result: QualityMetrics[] = [];
  for (const b of buckets.values()) {
    const totalIssues = Array.from(b.issues.values()).reduce((a, v) => a + v.count, 0) || 1;
    const commonIssues: Record<string, IssueAggregateWithSource> = {};
    Array.from(b.issues.entries())
      .sort((a, z) => z[1].count - a[1].count)
      .slice(0, 30)
      .forEach(([code, v]) => {
        commonIssues[code] = {
          count: v.count,
          percentage: Math.round((v.count / totalIssues) * 100),
          source: v.source,
        };
      });

    const modelPerformance: Record<string, {
      approvalRate: number; total: number; retryRate: number;
      averageScore: number; averageSemanticScore: number | null; averageFinalScore: number;
    }> = {};
    for (const [k, v] of b.models.entries()) {
      modelPerformance[k] = {
        approvalRate: v.total ? Math.round((v.ok / v.total) * 100) : 0,
        total: v.total,
        retryRate: v.total ? Math.round((v.retries / v.total) * 100) : 0,
        averageScore: v.countScore ? Math.round((v.sumScore / v.countScore) * 100) / 100 : 0,
        averageSemanticScore: v.countSem ? Math.round((v.sumSem / v.countSem) * 100) / 100 : null,
        averageFinalScore: v.countFinal ? Math.round((v.sumFinal / v.countFinal) * 100) / 100 : 0,
      };
    }

    result.push({
      flow: b.flow,
      brain: b.brain,
      totalGenerations: b.total,
      approvedCount: b.approved,
      failedCount: b.failed,
      fallbackCount: b.fallback,
      approvalRate: b.total ? Math.round((b.approved / b.total) * 100) : 0,
      averageScore: b.countScore ? Math.round((b.sumScore / b.countScore) * 100) / 100 : 0,
      averageSemanticScore: b.countSem ? Math.round((b.sumSem / b.countSem) * 100) / 100 : null,
      averageFinalScore: b.countFinal ? Math.round((b.sumFinal / b.countFinal) * 100) / 100 : 0,
      averageAttempts: b.countAttempts ? Math.round((b.sumAttempts / b.countAttempts) * 100) / 100 : 0,
      averageDuration: b.countDuration ? Math.round(b.sumDuration / b.countDuration) : 0,
      retryRate: b.total ? Math.round((b.retried / b.total) * 100) : 0,
      commonIssues,
      modelPerformance,
    });
  }


  return result;
}

/** Recalcula métricas e faz upsert em `nexora_quality_intelligence`. Seguro para execução repetida. */
export async function updateQualityIntelligence(opts?: { sinceDays?: number }): Promise<{ updated: number }> {
  const metrics = await analyzeQualityMetrics(opts);
  if (!metrics.length) return { updated: 0 };
  const now = new Date().toISOString();
  const payload = metrics.map((m) => ({
    flow: m.flow,
    brain: m.brain,
    total_generations: m.totalGenerations,
    approved_count: m.approvedCount,
    failed_count: m.failedCount,
    fallback_count: m.fallbackCount,
    approval_rate: m.approvalRate,
    average_score: m.averageScore,
    average_semantic_score: m.averageSemanticScore,
    average_final_score: m.averageFinalScore,
    average_attempts: m.averageAttempts,
    average_duration_ms: m.averageDuration,
    common_issues: m.commonIssues as unknown,
    model_performance: m.modelPerformance as unknown,
    last_analysis_at: now,
    updated_at: now,
  }));
  const { error } = await supabaseAdmin
    .from("nexora_quality_intelligence" as never)
    .upsert(payload as never, { onConflict: "flow,brain" });
  if (error) throw error;
  return { updated: payload.length };
}

/** Chamada fire-and-forget usada pelo Quality Gate. Nunca lança. */
export function scheduleQualityIntelligenceUpdate(): void {
  // debounce simples em memória: evita rodar mais de 1x por minuto no mesmo worker
  const g = globalThis as unknown as { __nxQiLastRun?: number };
  const now = Date.now();
  if (g.__nxQiLastRun && now - g.__nxQiLastRun < 60_000) return;
  g.__nxQiLastRun = now;
  updateQualityIntelligence()
    .then(() => import("./quality-evolution.server").then((m) => m.scheduleQualityEvolution()).catch(() => undefined))
    .catch((e) => {
      console.warn("[quality-intelligence] update failed", (e as Error)?.message);
    });
}

export interface QualityDashboard {
  overallScore: number;
  approvalRate: number;
  topIssues: Array<{ code: string; count: number; percentage: number }>;
  flows: Array<{
    flow: string;
    brain: string;
    approvalRate: number;
    averageFinalScore: number;
    totalGenerations: number;
    mainProblems: string[];
  }>;
  best: Array<{ flow: string; approvalRate: number }>;
  worst: Array<{ flow: string; approvalRate: number }>;
}

/** API interna: retorna resumo agregado pronto para dashboard. */
export async function getQualityDashboard(opts?: { sinceDays?: number }): Promise<QualityDashboard> {
  const { data, error } = await supabaseAdmin
    .from("nexora_quality_intelligence" as never)
    .select("*")
    .order("last_analysis_at", { ascending: false });
  let rows: Array<Record<string, unknown>> = [];
  if (error || !data || (data as unknown as unknown[]).length === 0) {
    // fallback: calcula on-the-fly sem persistir
    const metrics = await analyzeQualityMetrics(opts);
    rows = metrics.map((m) => ({
      flow: m.flow, brain: m.brain,
      total_generations: m.totalGenerations,
      approved_count: m.approvedCount,
      approval_rate: m.approvalRate,
      average_final_score: m.averageFinalScore,
      common_issues: m.commonIssues,
    }));
  } else {
    rows = data as unknown as Array<Record<string, unknown>>;
  }

  let totalGen = 0, totalApproved = 0, sumFinal = 0, countFinal = 0;
  const issueAgg = new Map<string, number>();
  const flows: QualityDashboard["flows"] = [];

  for (const r of rows) {
    const tg = Number(r.total_generations ?? 0);
    const ac = Number(r.approved_count ?? 0);
    const af = Number(r.average_final_score ?? 0);
    totalGen += tg;
    totalApproved += ac;
    if (Number.isFinite(af) && af > 0) { sumFinal += af * tg; countFinal += tg; }
    const ci = (r.common_issues ?? {}) as Record<string, IssueAggregate>;
    for (const [code, agg] of Object.entries(ci)) {
      issueAgg.set(code, (issueAgg.get(code) ?? 0) + (agg?.count ?? 0));
    }
    flows.push({
      flow: String(r.flow),
      brain: (r.brain as string | null) ?? "brain:unknown",
      approvalRate: Number(r.approval_rate ?? 0),
      averageFinalScore: af,
      totalGenerations: tg,
      mainProblems: Object.entries(ci)
        .sort((a, z) => (z[1]?.count ?? 0) - (a[1]?.count ?? 0))
        .slice(0, 3)
        .map(([code]) => code),
    });
  }

  const topIssuesTotal = Array.from(issueAgg.values()).reduce((a, v) => a + v, 0) || 1;
  const topIssues = Array.from(issueAgg.entries())
    .sort((a, z) => z[1] - a[1])
    .slice(0, 10)
    .map(([code, count]) => ({
      code, count,
      percentage: Math.round((count / topIssuesTotal) * 100),
    }));

  const sorted = [...flows].sort((a, z) => z.approvalRate - a.approvalRate);

  return {
    overallScore: countFinal ? Math.round((sumFinal / countFinal) * 100) / 100 : 0,
    approvalRate: totalGen ? Math.round((totalApproved / totalGen) * 100) : 0,
    topIssues,
    flows,
    best: sorted.slice(0, 5).map((f) => ({ flow: f.flow, approvalRate: f.approvalRate })),
    worst: sorted.slice(-5).reverse().map((f) => ({ flow: f.flow, approvalRate: f.approvalRate })),
  };
}

export const QualityIntelligence = {
  analyzeQualityMetrics,
  updateQualityIntelligence,
  scheduleQualityIntelligenceUpdate,
  getQualityDashboard,
};
