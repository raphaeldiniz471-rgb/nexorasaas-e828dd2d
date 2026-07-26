/**
 * FEEDBACK INTELLIGENCE ENGINE + EVOLUTION AGENT.
 *
 * Coleta sinais REAIS do SaaS publicado (feedback por componente, erros,
 * uso, abandono, performance, conversão), consolida o SaaS Health Manifest
 * e propõe evoluções com `why` + `evidence` + `priority` + `responsibleAgent`.
 *
 * Regras absolutas:
 *  - Nenhum dado fictício: sem sinal → métrica nula e `hasRealData = false`.
 *  - Nenhuma evolução escapa da auditoria (`auditEvolutionRecommendation`).
 *  - Evolução aprovada volta ao ciclo: Simulation → Autonomous QA → Publicação.
 */
import type { BusinessRuntimeManifest } from "./business-runtime.manifest";
import type { SchemaManifest } from "./schema.manifest";
import {
  healthSlug,
  healthRecommendationValid,
  type ComponentFeedbackSummary,
  type EvolutionAudit,
  type EvolutionAuditFinding,
  type EvolutionCycleResult,
  type EvolutionHistoryEntry,
  type FeedbackSignals,
  type HealthErrorSummary,
  type HealthRecommendation,
  type HealthUsageSummary,
  type SaasHealthManifest,
  type UsageSignal,
} from "./saas-health.manifest";

function fingerprint(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `health:${(h >>> 0).toString(36)}`;
}

function round(n: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

function byKind(usage: UsageSignal[], kind: UsageSignal["kind"]) {
  return usage.filter((u) => u.kind === kind);
}

function sumBy(list: UsageSignal[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const s of list) m.set(s.target, (m.get(s.target) ?? 0) + (Number(s.value) || 0));
  return m;
}

// ---------------------------------------------------------------- FEEDBACK
export function buildHealthManifest(
  signals: FeedbackSignals,
  options: { previousHistory?: EvolutionHistoryEntry[] } = {},
): SaasHealthManifest {
  const feedback = signals?.feedback ?? [];
  const usage = signals?.usage ?? [];
  const generatedAt = new Date().toISOString();

  // --- satisfação e feedback por componente
  const compMap = new Map<string, ComponentFeedbackSummary & { reasons: Map<string, number> }>();
  for (const f of feedback) {
    const key = healthSlug(f.component) || "componente";
    if (!compMap.has(key)) {
      compMap.set(key, {
        component: f.component,
        page: f.page ?? null,
        module: f.module ?? null,
        positive: 0,
        negative: 0,
        score: null,
        topReasons: [],
        reasons: new Map(),
      });
    }
    const entry = compMap.get(key)!;
    if (f.sentiment === "positive") entry.positive += 1;
    else entry.negative += 1;
    for (const r of f.reasons ?? []) entry.reasons.set(r, (entry.reasons.get(r) ?? 0) + 1);
  }
  const componentFeedback: ComponentFeedbackSummary[] = [...compMap.values()].map((c) => {
    const total = c.positive + c.negative;
    return {
      component: c.component,
      page: c.page,
      module: c.module,
      positive: c.positive,
      negative: c.negative,
      score: total ? round((c.positive - c.negative) / total) : null,
      topReasons: [...c.reasons.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([r]) => r),
    };
  });

  const positive = feedback.filter((f) => f.sentiment === "positive").length;
  const negative = feedback.length - positive;
  const satisfactionScore = feedback.length ? round((positive / feedback.length) * 100, 1) : null;

  // --- estabilidade
  const errorSignals = byKind(usage, "error");
  const errorMap = new Map<string, HealthErrorSummary>();
  for (const e of errorSignals) {
    const cur = errorMap.get(e.target) ?? { target: e.target, occurrences: 0, lastMessage: null };
    cur.occurrences += Number(e.value) || 1;
    const msg = (e.metadata?.message as string | undefined) ?? null;
    if (msg) cur.lastMessage = msg;
    errorMap.set(e.target, cur);
  }
  const errors = [...errorMap.values()].sort((a, b) => b.occurrences - a.occurrences);
  const errorCount = errors.reduce((a, e) => a + e.occurrences, 0);

  // --- uso
  const views = sumBy(byKind(usage, "page_view"));
  const actions = sumBy(byKind(usage, "action"));
  const abandons = sumBy(byKind(usage, "abandon"));
  const targets = new Set<string>([...views.keys(), ...actions.keys(), ...abandons.keys()]);
  const usageRows: HealthUsageSummary[] = [...targets].map((target) => ({
    target,
    views: views.get(target) ?? 0,
    actions: actions.get(target) ?? 0,
    abandons: abandons.get(target) ?? 0,
  }));
  const totalViews = [...views.values()].reduce((a, b) => a + b, 0);
  const totalActions = [...actions.values()].reduce((a, b) => a + b, 0);
  const ranked = [...usageRows].sort((a, b) => b.views + b.actions - (a.views + a.actions));

  const abandonPoints = usageRows
    .filter((r) => r.abandons > 0)
    .map((r) => ({
      target: r.target,
      abandons: r.abandons,
      rate: r.views ? round(r.abandons / r.views) : null,
    }))
    .sort((a, b) => b.abandons - a.abandons);

  // --- performance
  const perf = byKind(usage, "performance");
  const perfMap = new Map<string, { total: number; count: number }>();
  for (const p of perf) {
    const cur = perfMap.get(p.target) ?? { total: 0, count: 0 };
    cur.total += Number(p.value) || 0;
    cur.count += 1;
    perfMap.set(p.target, cur);
  }
  const slowestTargets = [...perfMap.entries()]
    .map(([target, v]) => ({ target, averageMs: round(v.total / v.count, 0) }))
    .sort((a, b) => b.averageMs - a.averageMs)
    .slice(0, 5);
  const averageMs = perf.length
    ? round(perf.reduce((a, p) => a + (Number(p.value) || 0), 0) / perf.length, 0)
    : null;

  // --- conversão
  const conv = sumBy(byKind(usage, "conversion"));
  const conversions = [...conv.values()].reduce((a, b) => a + b, 0);

  const hasRealData = feedback.length > 0 || usage.length > 0;

  const health: SaasHealthManifest = {
    performance: { samples: perf.length, averageMs, slowestTargets },
    stability: {
      errorCount,
      errorRate: totalViews ? round(errorCount / totalViews) : null,
      topErrors: errors.slice(0, 5),
    },
    userSatisfaction: { positive, negative, score: satisfactionScore },
    componentFeedback,
    errors,
    usageMetrics: {
      totalViews,
      totalActions,
      mostUsed: ranked.slice(0, 5),
      leastUsed: ranked.slice(-5).reverse().filter((r) => r.views + r.actions >= 0),
      abandonPoints,
    },
    conversionSignals: {
      conversions,
      rate: totalViews ? round(conversions / totalViews) : null,
      byTarget: [...conv.entries()].map(([target, c]) => ({ target, conversions: c })),
    },
    recommendations: [],
    evolutionHistory: options.previousHistory ?? [],
    overallScore: 0,
    hasRealData,
    signature: "",
    generatedAt,
  };

  health.overallScore = computeOverallScore(health);
  health.signature = fingerprint(
    JSON.stringify({
      f: feedback.length,
      u: usage.length,
      e: errorCount,
      s: satisfactionScore,
      v: totalViews,
    }),
  );
  return health;
}

/** 0..100 — só considera dimensões que têm dados reais. */
export function computeOverallScore(h: SaasHealthManifest): number {
  const parts: number[] = [];
  if (h.userSatisfaction.score !== null) parts.push(h.userSatisfaction.score);
  if (h.stability.errorRate !== null) parts.push(Math.max(0, 100 - h.stability.errorRate * 100));
  else if (h.stability.errorCount > 0) parts.push(Math.max(0, 100 - h.stability.errorCount * 5));
  if (h.performance.averageMs !== null) {
    parts.push(Math.max(0, Math.min(100, 100 - (h.performance.averageMs - 500) / 20)));
  }
  if (h.usageMetrics.totalViews > 0) {
    const abandons = h.usageMetrics.abandonPoints.reduce((a, p) => a + p.abandons, 0);
    parts.push(Math.max(0, 100 - (abandons / h.usageMetrics.totalViews) * 100));
  }
  if (!parts.length) return 0;
  return round(parts.reduce((a, b) => a + b, 0) / parts.length, 1);
}

// -------------------------------------------------------- EVOLUTION AGENT
export type EvolutionContext = {
  runtime?: BusinessRuntimeManifest | null;
  schema?: SchemaManifest | null;
  qaDecision?: "APPROVED" | "REPROVED" | null;
  /** Funcionalidades críticas que nenhuma evolução pode remover. */
  criticalFeatures?: string[];
};

/** Analisa o Health Manifest e propõe melhorias justificadas por dados reais. */
export function runEvolutionAgent(
  health: SaasHealthManifest,
  _ctx: EvolutionContext = {},
): HealthRecommendation[] {
  const recs: HealthRecommendation[] = [];
  if (!health.hasRealData) return recs;

  // 1) abandono de fluxo
  for (const point of health.usageMetrics.abandonPoints.slice(0, 3)) {
    const pct = point.rate !== null ? `${Math.round(point.rate * 100)}%` : `${point.abandons} abandonos`;
    recs.push({
      id: `evo_abandon_${healthSlug(point.target)}`,
      title: `Simplificar o fluxo "${point.target}"`,
      why: `Usuários abandonam "${point.target}" antes de concluir (${pct}).`,
      evidence: [
        `sinal abandon em ${point.target}: ${point.abandons} ocorrência(s)`,
        ...(point.rate !== null ? [`taxa de abandono ${pct} sobre ${health.usageMetrics.totalViews} acessos`] : []),
      ],
      priority: point.rate !== null && point.rate >= 0.5 ? "critical" : "high",
      responsibleAgent: "ui_composer",
      expectedImpact: "Reduzir abandono e aumentar conclusão do fluxo",
      changeKind: "flow",
      target: point.target,
    });
  }

  // 2) componentes com feedback negativo
  for (const c of health.componentFeedback.filter((c) => (c.score ?? 1) < 0).slice(0, 5)) {
    recs.push({
      id: `evo_component_${healthSlug(c.component)}`,
      title: `Revisar o componente "${c.component}"`,
      why: `Feedback majoritariamente negativo (${c.negative} negativos x ${c.positive} positivos).`,
      evidence: [
        `feedback negativo em ${c.component}: ${c.negative}`,
        ...(c.topReasons.length ? [`motivos: ${c.topReasons.join(", ")}`] : []),
        ...(c.page ? [`página: ${c.page}`] : []),
      ],
      priority: c.negative >= 5 ? "high" : "medium",
      responsibleAgent: "frontend_agent",
      expectedImpact: "Elevar a satisfação do componente e reduzir reclamações",
      changeKind: "ui",
      target: c.component,
    });
  }

  // 3) erros recorrentes
  for (const e of health.errors.slice(0, 3)) {
    recs.push({
      id: `evo_error_${healthSlug(e.target)}`,
      title: `Corrigir falha recorrente em "${e.target}"`,
      why: `Erro repetido ${e.occurrences} vez(es) em produção.`,
      evidence: [
        `sinal error em ${e.target}: ${e.occurrences} ocorrência(s)`,
        ...(e.lastMessage ? [`última mensagem: ${e.lastMessage}`] : []),
      ],
      priority: e.occurrences >= 5 ? "critical" : "high",
      responsibleAgent: "backend_agent",
      expectedImpact: "Aumentar estabilidade e reduzir erros do usuário final",
      changeKind: "flow",
      target: e.target,
    });
  }

  // 4) performance
  for (const p of health.performance.slowestTargets.filter((p) => p.averageMs > 1500).slice(0, 2)) {
    recs.push({
      id: `evo_perf_${healthSlug(p.target)}`,
      title: `Otimizar performance de "${p.target}"`,
      why: `Tempo médio de resposta de ${p.averageMs}ms acima do aceitável (1500ms).`,
      evidence: [`performance média em ${p.target}: ${p.averageMs}ms (${health.performance.samples} amostras)`],
      priority: p.averageMs > 3000 ? "high" : "medium",
      responsibleAgent: "database_agent",
      expectedImpact: "Reduzir tempo de carregamento e abandono por lentidão",
      changeKind: "performance",
      target: p.target,
    });
  }

  // 5) módulos pouco usados
  const unused = health.usageMetrics.leastUsed.filter((u) => u.views + u.actions === 0);
  for (const u of unused.slice(0, 2)) {
    recs.push({
      id: `evo_unused_${healthSlug(u.target)}`,
      title: `Reposicionar "${u.target}" na navegação`,
      why: `Funcionalidade sem uso registrado apesar de estar publicada.`,
      evidence: [`uso registrado de ${u.target}: 0 acessos e 0 ações`],
      priority: "low",
      responsibleAgent: "ui_composer",
      expectedImpact: "Aumentar descoberta da funcionalidade ou justificar sua retirada",
      changeKind: "ui",
      target: u.target,
    });
  }

  // 6) conversão baixa
  if (health.conversionSignals.rate !== null && health.conversionSignals.rate < 0.05 && health.usageMetrics.totalViews >= 20) {
    recs.push({
      id: "evo_conversion",
      title: "Reforçar a proposta de valor no fluxo de conversão",
      why: `Taxa de conversão de ${Math.round(health.conversionSignals.rate * 100)}% sobre ${health.usageMetrics.totalViews} acessos.`,
      evidence: [
        `conversões registradas: ${health.conversionSignals.conversions}`,
        `acessos registrados: ${health.usageMetrics.totalViews}`,
      ],
      priority: "medium",
      responsibleAgent: "ui_composer",
      expectedImpact: "Aumentar conversão sem alterar regra de negócio",
      changeKind: "content",
      target: "conversao",
    });
  }

  return recs;
}

// ------------------------------------------------------- EVOLUTION AUDIT
/** Bloqueia evoluções inseguras — evolução controlada é obrigatória. */
export function auditEvolutionRecommendation(
  rec: HealthRecommendation,
  ctx: EvolutionContext = {},
): EvolutionAudit {
  const findings: EvolutionAuditFinding[] = [];

  if (!rec?.why || !rec.why.trim()) {
    findings.push({ code: "MISSING_WHY", detail: "recomendação sem justificativa (why)" });
  }
  if (!healthRecommendationValid(rec)) {
    findings.push({
      code: "MISSING_EVIDENCE",
      detail: "recomendação sem evidência real, prioridade ou agente responsável",
    });
  }

  const targetSlug = healthSlug(rec?.target ?? "");

  // Regra de negócio só evolui se o Business Runtime conhecer a regra alvo.
  if (rec?.changeKind === "business_rule") {
    const runtime = ctx.runtime;
    const known =
      !!runtime &&
      (runtime.rules ?? []).some(
        (r) =>
          healthSlug((r as { name?: string; id?: string }).name ?? (r as { id?: string }).id ?? "") ===
          targetSlug,
      );
    if (!known) {
      findings.push({
        code: "BUSINESS_RULE_UNVALIDATED",
        detail: `alteração de regra de negócio "${rec.target}" não validada pelo Business Runtime Manifest`,
      });
    }
  }

  // Alteração de banco só é permitida sobre tabelas existentes no Schema Manifest.
  if (rec?.changeKind === "database") {
    const schema = ctx.schema;
    const known =
      !!schema && (schema.tables ?? []).some((t) => healthSlug(t.name).endsWith(targetSlug) || healthSlug(t.sourceEntity) === targetSlug);
    if (!known) {
      findings.push({
        code: "DATABASE_BREAKING",
        detail: `alteração de banco em "${rec.target}" não corresponde a nenhuma tabela do Schema Manifest`,
      });
    }
  }

  // Remoção de funcionalidade crítica é sempre bloqueada.
  if (rec?.changeKind === "removal") {
    const critical = (ctx.criticalFeatures ?? []).map(healthSlug);
    const runtimeEntities = (ctx.runtime?.entities ?? []).map((e) => healthSlug(e.key));
    if (critical.includes(targetSlug) || runtimeEntities.includes(targetSlug)) {
      findings.push({
        code: "CRITICAL_FEATURE_REMOVAL",
        detail: `remoção de funcionalidade crítica "${rec.target}" bloqueada`,
      });
    }
  }

  if (ctx.qaDecision === "REPROVED") {
    findings.push({ code: "QA_REPROVED", detail: "Autonomous QA reprovou o estado atual do SaaS" });
  }

  return {
    ok: findings.length === 0,
    findings,
    errors: findings.map((f) => `${f.code}: ${f.detail}`),
  };
}

/** Ciclo completo: sinais → health → recomendações → auditoria → histórico. */
export function runEvolutionCycle(
  signals: FeedbackSignals,
  ctx: EvolutionContext = {},
  previousHistory: EvolutionHistoryEntry[] = [],
): EvolutionCycleResult {
  const health = buildHealthManifest(signals, { previousHistory });
  const recommendations = runEvolutionAgent(health, ctx);
  const approved: HealthRecommendation[] = [];
  const blocked: { recommendation: HealthRecommendation; audit: EvolutionAudit }[] = [];
  const history: EvolutionHistoryEntry[] = [...previousHistory];
  const decidedAt = new Date().toISOString();

  for (const rec of recommendations) {
    const audit = auditEvolutionRecommendation(rec, ctx);
    if (audit.ok) {
      approved.push(rec);
      history.push({
        recommendationId: rec.id,
        decidedAt,
        decision: "approved",
        reason: rec.why,
        evidence: rec.evidence,
        outcome: null,
      });
    } else {
      blocked.push({ recommendation: rec, audit });
      history.push({
        recommendationId: rec.id,
        decidedAt,
        decision: "blocked",
        reason: audit.errors.join(" | "),
        evidence: rec.evidence,
        outcome: null,
      });
    }
  }

  health.recommendations = recommendations;
  health.evolutionHistory = history;

  return {
    health,
    approved,
    blocked,
    history,
    decision: approved.length > 0 ? "EVOLVE" : "HOLD",
  };
}

export const FeedbackIntelligence = {
  buildHealthManifest,
  runEvolutionAgent,
  auditEvolutionRecommendation,
  runEvolutionCycle,
};
