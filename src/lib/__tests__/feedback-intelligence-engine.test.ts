import { describe, it, expect } from "bun:test";
import {
  buildHealthManifest,
  runEvolutionAgent,
  auditEvolutionRecommendation,
  runEvolutionCycle,
} from "../feedback-intelligence-engine.server";
import { healthRecommendationValid, type FeedbackSignals, type HealthRecommendation } from "../saas-health.manifest";
import { buildBusinessRuntimeManifest } from "../business-runtime-intelligence-engine.server";
import { buildSchemaManifest } from "../database-intelligence-engine.server";
import { runProductReasoning } from "../product-reasoning-engine.server";

const md = {
  identity: {
    name: "Sabor Digital", slogan: null, type: "saas", niche: "restaurante",
    goal: "Controlar pedidos e caixa do restaurante em tempo real",
    problem: "Pedidos anotados no papel se perdem e o caixa nunca fecha certo",
    audience: "Donos de restaurantes de bairro",
    description: "Sistema de pedidos e financeiro para restaurantes",
    languages: ["pt"], countries: ["BR"], business: "Restaurante", aiPersona: false,
  },
  branding: { brandName: "Sabor", styles: ["moderno"], palette: null, typography: null, extras: [] },
  landing: { enabled: true, pages: ["home"], elements: ["hero"] },
  dashboards: [{ name: "Operação", kpis: ["Pedidos do dia"] }],
  users: { profiles: ["Administrador", "Garçom"], permissions: {}, logins: ["email"], loginFeatures: [], authByRole: {} },
  database: { features: [] },
  integrations: [],
  features: { modules: ["Pedidos", "Estoque"], custom: null },
  rules: { automations: ["Notificar cozinha quando um pedido novo é criado"], ai: [] },
  meta: { createdBy: "wizard" as const, sourceVersion: 1 as const },
} as never;

const blueprint = runProductReasoning(md);
const runtime = buildBusinessRuntimeManifest(md, blueprint)!;
const schema = buildSchemaManifest(runtime, blueprint, null as never)!;

const signals: FeedbackSignals = {
  feedback: [
    { component: "Dashboard", page: "/dashboard", sentiment: "negative", reasons: ["layout confuso", "informação difícil de encontrar"] },
    { component: "Dashboard", page: "/dashboard", sentiment: "negative", reasons: ["layout confuso"] },
    { component: "Dashboard", page: "/dashboard", sentiment: "positive", reasons: [] },
    { component: "Pedidos", page: "/pedidos", sentiment: "positive", reasons: [] },
  ],
  usage: [
    { kind: "page_view", target: "onboarding", value: 100 },
    { kind: "abandon", target: "onboarding", value: 70 },
    { kind: "page_view", target: "/pedidos", value: 40 },
    { kind: "action", target: "/pedidos", value: 25 },
    { kind: "error", target: "/pedidos", value: 6, metadata: { message: "falha ao salvar pedido" } },
    { kind: "performance", target: "/relatorios", value: 3200 },
    { kind: "conversion", target: "checkout", value: 2 },
  ],
};

describe("Feedback Intelligence Engine", () => {
  const health = buildHealthManifest(signals);

  it("gera o Health Manifest a partir de sinais reais", () => {
    expect(health.hasRealData).toBe(true);
    expect(health.signature).toContain("health:");
    expect(health.overallScore).toBeGreaterThan(0);
  });

  it("consolida feedback por componente com motivos", () => {
    const dash = health.componentFeedback.find((c) => c.component === "Dashboard")!;
    expect(dash.negative).toBe(2);
    expect(dash.positive).toBe(1);
    expect(dash.score).toBeLessThan(0);
    expect(dash.topReasons).toContain("layout confuso");
  });

  it("analisa métricas de uso, abandono, erros, performance e conversão", () => {
    expect(health.usageMetrics.totalViews).toBe(140);
    expect(health.usageMetrics.abandonPoints[0].target).toBe("onboarding");
    expect(health.usageMetrics.abandonPoints[0].rate).toBeCloseTo(0.7, 2);
    expect(health.errors[0].occurrences).toBe(6);
    expect(health.performance.averageMs).toBe(3200);
    expect(health.conversionSignals.conversions).toBe(2);
  });

  it("não inventa dados quando não há sinal", () => {
    const empty = buildHealthManifest({ feedback: [], usage: [] });
    expect(empty.hasRealData).toBe(false);
    expect(empty.userSatisfaction.score).toBeNull();
    expect(empty.performance.averageMs).toBeNull();
    expect(empty.stability.errorRate).toBeNull();
    expect(empty.recommendations).toEqual([]);
    expect(empty.overallScore).toBe(0);
  });
});

describe("Evolution Agent", () => {
  const health = buildHealthManifest(signals);
  const recs = runEvolutionAgent(health, { runtime, schema });

  it("toda recomendação tem why, evidence, prioridade e agente responsável", () => {
    expect(recs.length).toBeGreaterThan(0);
    for (const r of recs) expect(healthRecommendationValid(r)).toBe(true);
  });

  it("detecta abandono de fluxo com evidência quantitativa", () => {
    const abandon = recs.find((r) => r.target === "onboarding")!;
    expect(abandon.changeKind).toBe("flow");
    expect(abandon.priority).toBe("critical");
    expect(abandon.evidence.join(" ")).toContain("70");
  });

  it("detecta componente com feedback negativo e erro recorrente", () => {
    expect(recs.some((r) => r.target === "Dashboard" && r.responsibleAgent === "frontend_agent")).toBe(true);
    expect(recs.some((r) => r.target === "/pedidos" && r.responsibleAgent === "backend_agent")).toBe(true);
  });

  it("não recomenda nada sem dados reais", () => {
    expect(runEvolutionAgent(buildHealthManifest({ feedback: [], usage: [] }))).toEqual([]);
  });
});

describe("auditEvolutionRecommendation — evolução controlada", () => {
  const base: HealthRecommendation = {
    id: "evo_x", title: "Ajustar tela", why: "feedback negativo", evidence: ["3 feedbacks negativos"],
    priority: "medium", responsibleAgent: "ui_composer", expectedImpact: "melhor satisfação",
    changeKind: "ui", target: "Dashboard",
  };

  it("bloqueia recomendação sem evidência", () => {
    const audit = auditEvolutionRecommendation({ ...base, evidence: [] }, { runtime, schema });
    expect(audit.ok).toBe(false);
    expect(audit.findings.some((f) => f.code === "MISSING_EVIDENCE")).toBe(true);
  });

  it("bloqueia alteração de regra de negócio não validada", () => {
    const audit = auditEvolutionRecommendation(
      { ...base, changeKind: "business_rule", target: "regra inexistente" },
      { runtime, schema },
    );
    expect(audit.ok).toBe(false);
    expect(audit.findings.some((f) => f.code === "BUSINESS_RULE_UNVALIDATED")).toBe(true);
  });

  it("bloqueia alteração de banco fora do Schema Manifest", () => {
    const audit = auditEvolutionRecommendation(
      { ...base, changeKind: "database", target: "tabela_fantasma" },
      { runtime, schema },
    );
    expect(audit.findings.some((f) => f.code === "DATABASE_BREAKING")).toBe(true);
  });

  it("bloqueia remoção de funcionalidade crítica", () => {
    const critical = runtime.entities[0].key;
    const audit = auditEvolutionRecommendation(
      { ...base, changeKind: "removal", target: critical },
      { runtime, schema, criticalFeatures: ["Pedidos"] },
    );
    expect(audit.findings.some((f) => f.code === "CRITICAL_FEATURE_REMOVAL")).toBe(true);
  });

  it("bloqueia qualquer evolução quando o Autonomous QA reprovou", () => {
    const audit = auditEvolutionRecommendation(base, { runtime, schema, qaDecision: "REPROVED" });
    expect(audit.ok).toBe(false);
    expect(audit.findings.some((f) => f.code === "QA_REPROVED")).toBe(true);
  });

  it("aprova recomendação segura com evidência", () => {
    expect(auditEvolutionRecommendation(base, { runtime, schema, qaDecision: "APPROVED" }).ok).toBe(true);
  });
});

describe("Ciclo completo de evolução", () => {
  it("gera health, recomendações auditadas e histórico rastreável", () => {
    const cycle = runEvolutionCycle(signals, { runtime, schema, qaDecision: "APPROVED" });
    expect(cycle.decision).toBe("EVOLVE");
    expect(cycle.approved.length).toBeGreaterThan(0);
    expect(cycle.history.length).toBe(cycle.approved.length + cycle.blocked.length);
    for (const h of cycle.history) {
      expect(h.reason.length).toBeGreaterThan(0);
      expect(Array.isArray(h.evidence)).toBe(true);
    }
    expect(cycle.health.recommendations.length).toBeGreaterThan(0);
    expect(cycle.health.evolutionHistory.length).toBe(cycle.history.length);
  });

  it("segura a evolução quando o QA reprova", () => {
    const cycle = runEvolutionCycle(signals, { runtime, schema, qaDecision: "REPROVED" });
    expect(cycle.decision).toBe("HOLD");
    expect(cycle.approved.length).toBe(0);
    expect(cycle.blocked.length).toBeGreaterThan(0);
  });

  it("mantém HOLD sem dados reais", () => {
    const cycle = runEvolutionCycle({ feedback: [], usage: [] }, { runtime, schema });
    expect(cycle.decision).toBe("HOLD");
    expect(cycle.health.hasRealData).toBe(false);
  });
});
