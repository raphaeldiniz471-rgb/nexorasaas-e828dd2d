import { describe, it, expect } from "bun:test";
import {
  buildSimulationManifest,
  auditSaaSSimulation,
  runAutonomousQA,
} from "../saas-simulation-engine.server";
import { simulationTestValid } from "../saas-simulation.manifest";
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
  users: { profiles: ["Administrador", "Garçom", "Cliente"], permissions: {}, logins: ["email"], loginFeatures: [], authByRole: {} },
  database: { features: [] },
  integrations: [{ service: "Stripe", mode: "now" as const, fields: {} }],
  features: { modules: ["Pedidos", "Estoque", "Financeiro", "Agendamento de mesas"], custom: null },
  rules: { automations: ["Notificar cozinha quando um pedido novo é criado"], ai: [] },
  meta: { createdBy: "wizard" as const, sourceVersion: 1 as const },
} as never;

const blueprint = runProductReasoning(md);
const runtime = buildBusinessRuntimeManifest(md, blueprint)!;
const schema = buildSchemaManifest(runtime, blueprint, null as never)!;

describe("SaaS Simulation Engine + Autonomous QA", () => {
  const manifest = buildSimulationManifest(runtime)!;

  it("gera o Simulation Manifest a partir do Business Runtime", () => {
    expect(manifest).not.toBeNull();
    expect(manifest.simulatedUsers.length).toBeGreaterThan(0);
    expect(manifest.scenarios.length).toBeGreaterThan(0);
    expect(manifest.testCases.length).toBeGreaterThan(0);
    expect(manifest.source).toBe("business_runtime_manifest");
    expect(manifest.signature).toContain("sim:");
  });

  it("todo teste possui objetivo, input, resultado esperado e evidência", () => {
    for (const t of manifest.testCases) expect(simulationTestValid(t)).toBe(true);
  });

  it("simula personas reais derivadas das permissões", () => {
    const roles = manifest.simulatedUsers.map((u) => u.role);
    expect(roles).toContain("Administrador");
    const cliente = manifest.simulatedUsers.find((u) => u.role === "Cliente");
    expect(cliente!.scope).toBe("own");
  });

  it("simula jornadas críticas até o estado final", () => {
    expect(manifest.userJourneys.length).toBeGreaterThan(0);
    for (const j of manifest.userJourneys) {
      expect(j.steps.length).toBeGreaterThan(0);
      expect(j.status).toBe("passed");
    }
  });

  it("valida permissões e workflows", () => {
    expect(manifest.permissionsTests.length).toBeGreaterThan(0);
    expect(manifest.workflowTests.length).toBeGreaterThan(0);
    expect(manifest.permissionsTests.every((t) => t.status === "passed")).toBe(true);
  });

  it("integra com o Schema Manifest (banco e RLS)", () => {
    const withDb = buildSimulationManifest(runtime, { schema })!;
    const dbTests = withDb.testCases.filter((t) => t.category === "database");
    expect(dbTests.length).toBeGreaterThan(0);
    expect(auditSaaSSimulation(withDb).checks.database_ready).toBe(true);
  });

  it("integra com o Frontend Manifest e bloqueia tela sem ação/objetivo", () => {
    const frontend = {
      screens: [{ kind: "list", route: "/x", title: "X", origin: "nada", component: "", visibleTo: [], capabilities: [] }],
    } as never;
    const withFe = buildSimulationManifest(runtime, { frontend })!;
    const audit = auditSaaSSimulation(withFe);
    expect(audit.ok).toBe(false);
    expect(audit.checks.frontend_usable).toBe(false);
    expect(runAutonomousQA(withFe).finalDecision).toBe("REPROVED");
  });

  it("auditoria aprova simulação válida", () => {
    const audit = auditSaaSSimulation(manifest);
    if (!audit.ok) console.log(audit.errors);
    expect(audit.ok).toBe(true);
    expect(audit.checks.journeys_complete).toBe(true);
    expect(audit.checks.permissions_correct).toBe(true);
  });

  it("bloqueia regra de negócio violada (entidade inexistente)", () => {
    const broken = structuredClone(runtime);
    broken.businessRules.push({ rule: "Pedido não finaliza sem pagamento", reason: "regra", evidence: ["MD"], affectedEntities: ["inexistente"] });
    const sim = buildSimulationManifest(broken)!;
    const audit = auditSaaSSimulation(sim);
    expect(audit.ok).toBe(false);
    expect(audit.checks.business_rules_enforced).toBe(false);
  });

  it("bloqueia permissão incorreta", () => {
    const broken = structuredClone(runtime);
    const p = broken.permissions.find((x) => x.scope === "own")!;
    p.actions = ["read", "delete"] as never;
    const sim = buildSimulationManifest(broken)!;
    expect(auditSaaSSimulation(sim).checks.permissions_correct).toBe(false);
  });

  it("bloqueia banco incapaz (entidade sem tabela)", () => {
    const partial = structuredClone(schema);
    partial.tables = partial.tables.slice(0, 1);
    const sim = buildSimulationManifest(runtime, { schema: partial })!;
    expect(auditSaaSSimulation(sim).checks.database_ready).toBe(false);
  });

  it("Autonomous QA gera relatório e decisão final", () => {
    const qa = runAutonomousQA(manifest);
    expect(qa.finalDecision).toBe("APPROVED");
    expect(qa.passedTests).toBe(manifest.coverage.passed);
    expect(qa.criticalIssues.length).toBe(0);
  });

  it("falhas geram recomendação para o agente responsável", () => {
    const broken = structuredClone(runtime);
    broken.workflows.push({ trigger: "", conditions: [], actions: [], result: "", entity: broken.entities[0].key, why: "w", evidence: ["e"] });
    const sim = buildSimulationManifest(broken)!;
    const f = sim.failures.find((x) => x.category === "workflow")!;
    expect(f.responsibleAgent).toBe("backend_agent");
    expect(sim.recommendations.some((r) => r.includes("backend_agent"))).toBe(true);
  });

  it("compatibilidade: sem Business Runtime opera em modo legado", () => {
    expect(buildSimulationManifest(null)).toBeNull();
    expect(auditSaaSSimulation(null).checks.legacy).toBe(true);
    expect(runAutonomousQA(null).finalDecision).toBe("APPROVED");
  });
});
