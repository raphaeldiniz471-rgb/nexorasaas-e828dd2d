import { describe, it, expect } from "bun:test";
import {
  buildBusinessRuntimeManifest,
  auditBusinessRuntime,
  runtimeEntityKeys,
} from "../business-runtime-intelligence-engine.server";
import { hasJustification, runtimeSlug } from "../business-runtime.manifest";
import { runProductReasoning } from "../product-reasoning-engine.server";

const md = {
  identity: {
    name: "Sabor Digital",
    slogan: null,
    type: "saas",
    niche: "restaurante",
    goal: "Controlar pedidos e caixa do restaurante em tempo real",
    problem: "Pedidos anotados no papel se perdem e o caixa nunca fecha certo",
    audience: "Donos de restaurantes de bairro",
    description: "Sistema de pedidos e financeiro para restaurantes",
    languages: ["pt"],
    countries: ["BR"],
    business: "Restaurante",
    aiPersona: false,
  },
  branding: { brandName: "Sabor", styles: ["moderno"], palette: null, typography: null, extras: [] },
  landing: { enabled: true, pages: ["home"], elements: ["hero"] },
  dashboards: [{ name: "Operação", kpis: ["Pedidos do dia"] }],
  users: {
    profiles: ["Administrador", "Garçom", "Cliente"],
    permissions: {},
    logins: ["email"],
    loginFeatures: [],
    authByRole: {},
  },
  database: { features: [] },
  integrations: [{ service: "Stripe", mode: "now" as const, fields: {} }],
  features: { modules: ["Pedidos", "Estoque", "Financeiro", "Agendamento de mesas"], custom: null },
  rules: { automations: ["Notificar cozinha quando um pedido novo é criado"], ai: [] },
  meta: { createdBy: "wizard" as const, sourceVersion: 1 as const },
} as never;

describe("Business Runtime Intelligence Engine", () => {
  const blueprint = runProductReasoning(md);
  const manifest = buildBusinessRuntimeManifest(md, blueprint);

  it("gera o Business Runtime Manifest a partir do MD + Blueprint", () => {
    expect(manifest).not.toBeNull();
    expect(manifest!.entities.length).toBeGreaterThan(0);
    expect(manifest!.states.length).toBeGreaterThan(0);
    expect(manifest!.workflows.length).toBeGreaterThan(0);
    expect(manifest!.permissions.length).toBeGreaterThan(0);
    expect(manifest!.source).toBe("master_document+product_blueprint");
    expect(manifest!.signature).toContain("br:");
  });

  it("toda decisão tem why + evidence", () => {
    for (const e of manifest!.entities) expect(hasJustification(e)).toBe(true);
    for (const st of manifest!.states) expect(hasJustification(st)).toBe(true);
    for (const w of manifest!.workflows) expect(hasJustification(w)).toBe(true);
    for (const a of manifest!.automations) expect(hasJustification(a)).toBe(true);
    for (const p of manifest!.permissions) expect(hasJustification(p)).toBe(true);
    for (const v of manifest!.validationRules) expect(hasJustification(v)).toBe(true);
    for (const r of manifest!.businessRules) expect(r.evidence.length).toBeGreaterThan(0);
  });

  it("entidades possuem propósito, campos, ciclo de vida e atores", () => {
    for (const e of manifest!.entities) {
      expect(e.purpose.length).toBeGreaterThan(0);
      expect(e.fields.length).toBeGreaterThan(0);
      expect(e.lifecycle.length).toBeGreaterThan(0);
      expect(e.actors.length).toBeGreaterThan(0);
    }
  });

  it("estados não-finais possuem transição válida", () => {
    const byEntity = new Map<string, Set<string>>();
    for (const st of manifest!.states) {
      if (!byEntity.has(st.entity)) byEntity.set(st.entity, new Set());
      byEntity.get(st.entity)!.add(st.state);
    }
    for (const st of manifest!.states) {
      if (st.final) continue;
      expect(st.next.length).toBeGreaterThan(0);
      for (const n of st.next) expect(byEntity.get(st.entity)!.has(n)).toBe(true);
    }
  });

  it("regras operacionais reais são derivadas (pagamento/agenda/estoque)", () => {
    const all = manifest!.businessRules.map((r) => r.rule.toLowerCase()).join(" | ");
    expect(all).toContain("conflito");
    expect(all).toContain("negativa");
  });

  it("permissões: admin total, cliente somente próprios dados", () => {
    const admin = manifest!.permissions.find((p) => p.role === "Administrador");
    const cliente = manifest!.permissions.find((p) => p.role === "Cliente");
    expect(admin!.actions).toContain("delete");
    expect(admin!.scope).toBe("tenant");
    expect(cliente!.scope).toBe("own");
    expect(cliente!.actions).toEqual(["read"]);
  });

  it("auditoria aprova manifesto válido", () => {
    const audit = auditBusinessRuntime(manifest);
    if (!audit.ok) console.log(audit.errors);
    expect(audit.ok).toBe(true);
    expect(audit.checks.entities_purposeful).toBe(true);
    expect(audit.checks.states_complete).toBe(true);
    expect(audit.checks.permissions_consistent).toBe(true);
  });

  it("auditoria bloqueia entidade sem propósito", () => {
    const broken = structuredClone(manifest!);
    broken.entities[0].purpose = "";
    const audit = auditBusinessRuntime(broken);
    expect(audit.ok).toBe(false);
    expect(audit.errors.some((e) => e.startsWith("entidade_sem_proposito"))).toBe(true);
  });

  it("auditoria bloqueia regra sem evidence", () => {
    const broken = structuredClone(manifest!);
    broken.businessRules.push({ rule: "Regra inventada", reason: "porque sim", evidence: [], affectedEntities: [] });
    const audit = auditBusinessRuntime(broken);
    expect(audit.ok).toBe(false);
    expect(audit.errors.some((e) => e.startsWith("regra_sem_evidencia"))).toBe(true);
  });

  it("auditoria bloqueia workflow impossível e estado sem transição", () => {
    const b1 = structuredClone(manifest!);
    b1.workflows.push({ trigger: "", conditions: [], actions: [], result: "", entity: "inexistente", why: "", evidence: [] });
    expect(auditBusinessRuntime(b1).errors.some((e) => e.startsWith("workflow_impossivel"))).toBe(true);

    const b2 = structuredClone(manifest!);
    const nonFinal = b2.states.find((st) => !st.final)!;
    nonFinal.next = [];
    expect(auditBusinessRuntime(b2).errors.some((e) => e.startsWith("estado_invalido"))).toBe(true);
  });

  it("auditoria bloqueia permissão conflitante", () => {
    const broken = structuredClone(manifest!);
    const p = broken.permissions[0];
    broken.permissions.push({ ...p, scope: p.scope === "own" ? "tenant" : "own" });
    const audit = auditBusinessRuntime(broken);
    expect(audit.ok).toBe(false);
    expect(audit.errors.some((e) => e.startsWith("permissao_conflitante"))).toBe(true);
  });

  it("auditoria bloqueia banco incapaz de suportar a lógica", () => {
    const audit = auditBusinessRuntime(manifest, { databaseTables: ["sx_abc_outra_coisa"] });
    expect(audit.ok).toBe(false);
    expect(audit.errors.some((e) => e.startsWith("banco_incompativel"))).toBe(true);
  });

  it("integra com Database Manifest quando as tabelas cobrem as entidades", () => {
    const tables = runtimeEntityKeys(manifest).map((k) => `sx_proj_${k}`);
    const audit = auditBusinessRuntime(manifest, { databaseTables: tables });
    expect(audit.ok).toBe(true);
    expect(audit.checks.database_supports_runtime).toBe(true);
  });

  it("compatibilidade: sem Documento Mestre opera em modo legado", () => {
    expect(buildBusinessRuntimeManifest({ foo: 1 })).toBeNull();
    const audit = auditBusinessRuntime(null);
    expect(audit.ok).toBe(true);
    expect(audit.checks.legacy).toBe(true);
  });

  it("entidades do runtime alimentam o Frontend (módulos validados)", () => {
    const keys = runtimeEntityKeys(manifest);
    for (const m of blueprint!.essentialModules) {
      expect(keys).toContain(runtimeSlug(m.decision));
    }
  });
});
