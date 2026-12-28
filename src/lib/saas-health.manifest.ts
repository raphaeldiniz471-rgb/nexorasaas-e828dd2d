/**
 * SAAS HEALTH MANIFEST — fonte oficial da INTELIGÊNCIA PÓS-PUBLICAÇÃO.
 *
 * Produzido pelo Feedback Intelligence Engine a partir de sinais REAIS
 * coletados no SaaS publicado (feedback por componente, erros, uso,
 * abandono, performance, conversão) e consumido pelo Evolution Agent.
 *
 *   Publicação → Feedback Intelligence → SaaS Health Manifest
 *              → Evolution Agent → Simulation → Autonomous QA → Nova versão
 *
 * Nenhuma recomendação existe sem `why` + `evidence` + `priority` +
 * `responsibleAgent`. Nenhum número é inventado: sem sinal, o campo fica
 * nulo/zero e o painel mostra "sem dados".
 */

export type HealthAgent =
  | "product_reasoning"
  | "business_runtime"
  | "database_agent"
  | "backend_agent"
  | "frontend_agent"
  | "ui_composer"
  | "autonomous_qa";

export type HealthPriority = "low" | "medium" | "high" | "critical";

export type FeedbackSentiment = "positive" | "negative";

/** Sinal cru coletado no SaaS publicado. */
export type UsageSignalKind =
  | "page_view"
  | "action"
  | "error"
  | "abandon"
  | "conversion"
  | "performance";

export type UsageSignal = {
  kind: UsageSignalKind;
  /** Página, componente, fluxo ou módulo alvo. */
  target: string;
  value: number;
  createdAt?: string;
  metadata?: Record<string, unknown>;
};

export type ComponentFeedbackSignal = {
  component: string;
  page?: string | null;
  flow?: string | null;
  module?: string | null;
  sentiment: FeedbackSentiment;
  reasons: string[];
  comment?: string | null;
  version?: string | null;
  userId?: string | null;
  createdAt?: string;
};

export type FeedbackSignals = {
  feedback: ComponentFeedbackSignal[];
  usage: UsageSignal[];
};

export type ComponentFeedbackSummary = {
  component: string;
  page: string | null;
  module: string | null;
  positive: number;
  negative: number;
  /** -1 (péssimo) a 1 (ótimo); null quando não há feedback. */
  score: number | null;
  topReasons: string[];
};

export type HealthErrorSummary = {
  target: string;
  occurrences: number;
  lastMessage: string | null;
};

export type HealthUsageSummary = {
  target: string;
  views: number;
  actions: number;
  abandons: number;
};

export type HealthRecommendation = {
  id: string;
  title: string;
  why: string;
  evidence: string[];
  priority: HealthPriority;
  responsibleAgent: HealthAgent;
  expectedImpact: string;
  /** Área tocada — usada pela auditoria de evolução controlada. */
  changeKind: "ui" | "flow" | "content" | "performance" | "business_rule" | "database" | "removal";
  target: string;
};

export type EvolutionHistoryEntry = {
  recommendationId: string;
  decidedAt: string;
  decision: "proposed" | "blocked" | "approved" | "applied";
  reason: string;
  evidence: string[];
  outcome?: string | null;
};

export type SaasHealthManifest = {
  performance: {
    samples: number;
    averageMs: number | null;
    slowestTargets: { target: string; averageMs: number }[];
  };
  stability: {
    errorCount: number;
    /** 0..1; null quando não há tráfego registrado. */
    errorRate: number | null;
    topErrors: HealthErrorSummary[];
  };
  userSatisfaction: {
    positive: number;
    negative: number;
    /** 0..100; null quando não há feedback. */
    score: number | null;
  };
  componentFeedback: ComponentFeedbackSummary[];
  errors: HealthErrorSummary[];
  usageMetrics: {
    totalViews: number;
    totalActions: number;
    mostUsed: HealthUsageSummary[];
    leastUsed: HealthUsageSummary[];
    abandonPoints: { target: string; abandons: number; rate: number | null }[];
  };
  conversionSignals: {
    conversions: number;
    /** conversões / visualizações; null sem tráfego. */
    rate: number | null;
    byTarget: { target: string; conversions: number }[];
  };
  recommendations: HealthRecommendation[];
  evolutionHistory: EvolutionHistoryEntry[];
  /** 0..100 — consolidação de estabilidade, satisfação, performance e uso. */
  overallScore: number;
  hasRealData: boolean;
  signature: string;
  generatedAt: string;
};

export type EvolutionAuditFinding = {
  code:
    | "MISSING_EVIDENCE"
    | "BUSINESS_RULE_UNVALIDATED"
    | "DATABASE_BREAKING"
    | "CRITICAL_FEATURE_REMOVAL"
    | "QA_REPROVED"
    | "MISSING_WHY";
  detail: string;
};

export type EvolutionAudit = {
  ok: boolean;
  findings: EvolutionAuditFinding[];
  errors: string[];
};

export type EvolutionCycleResult = {
  health: SaasHealthManifest;
  approved: HealthRecommendation[];
  blocked: { recommendation: HealthRecommendation; audit: EvolutionAudit }[];
  history: EvolutionHistoryEntry[];
  decision: "EVOLVE" | "HOLD";
};

export function healthSlug(name: string): string {
  return (name || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

/** Recomendação só é válida com motivo, evidência, prioridade e responsável. */
export function healthRecommendationValid(r: HealthRecommendation | null | undefined): boolean {
  return (
    !!r &&
    r.title.trim().length > 0 &&
    r.why.trim().length > 0 &&
    Array.isArray(r.evidence) &&
    r.evidence.length > 0 &&
    !!r.priority &&
    !!r.responsibleAgent
  );
}
