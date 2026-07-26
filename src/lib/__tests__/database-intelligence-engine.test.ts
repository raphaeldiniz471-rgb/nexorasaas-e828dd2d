import { describe, it, expect } from "bun:test";
import {
  buildSchemaManifest,
  auditDatabaseSchema,
  schemaTableNames,
} from "../database-intelligence-engine.server";
import { schemaJustified } from "../schema.manifest";
import { buildBusinessRuntimeManifest } from "../business-runtime-intelligence-engine.server";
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
  features: { modules: ["Pedidos", "Produtos", "Estoque", "Agendamento de mesas"], custom: null },
  rules: { automations: ["Notificar cozinha quando um pedido novo é criado"], ai: [] },
  meta: { createdBy: "wizard" as const, sourceVersion: 1 as const },
} as never;

describe("Database Intelligence Engine 2.0 + Schema Reasoning Layer", () => {
  const blueprint = runProductReasoning(md);
  const runtime = buildBusinessRuntimeManifest(md, blueprint)!;
  const schema = buildSchemaManifest(runtime, blueprint)!;

  it("gera schema a partir do Business Runtime", () => {
    expect(schema).not.toBeNull();
    expect(schema.source).toBe("business_runtime_manifest");
    expect(schema.tables.length).toBeGreaterThanOrEqual(runtime.entities.length);
    expect(schema.migrations.length).toBe(schema.tables.length);
    expect(schema.signature).toContain("schema:");
  });

  it("Schema Reasoning registra a pergunta que originou cada estrutura", () => {
    expect(schema.reasoningHistory.length).toBeGreaterThan(0);
    for (const r of schema.reasoningHistory) {
      expect(r.question.length).toBeGreaterThan(0);
      expect(r.why.length).toBeGreaterThan(0);
      expect(r.evidence.length).toBeGreaterThan(0);
    }
  });

  it("toda estrutura tem why + evidence", () => {
    for (const t of schema.tables) expect(schemaJustified(t)).toBe(true);
    for (const c of schema.columns) expect(schemaJustified(c)).toBe(true);
    for (const c of schema.constraints) expect(schemaJustified(c)).toBe(true);
    for (const r of schema.relationships) expect(schemaJustified(r)).toBe(true);
    for (const i of schema.indexes) expect(schemaJustified(i)).toBe(true);
    for (const tg of schema.triggers) expect(schemaJustified(tg)).toBe(true);
    for (const p of schema.policies) expect(schemaJustified(p)).toBe(true);
    for (const m of schema.migrations) expect(schemaJustified(m)).toBe(true);
  });

  it("cada entidade do Runtime vira tabela com PK, colunas e status", () => {
    for (const e of runtime.entities) {
      const t = schema.tables.find((x) => x.sourceEntity === e.key && !x.derivedFrom);
      expect(t).toBeDefined();
      expect(t!.primaryKey).toEqual(["id"]);
      expect(t!.columns.some((c) => c.name === "status")).toBe(true);
      for (const f of e.fields) {
        expect(t!.columns.some((c) => c.sourceField === `${e.key}.${f.name}`)).toBe(true);
      }
    }
  });

  it("relacionamentos gerados apontam para tabelas existentes (nada isolado)", () => {
    const names = new Set(schemaTableNames(schema));
    expect(schema.relationships.length).toBeGreaterThan(0);
    for (const r of schema.relationships) {
      expect(names.has(r.from)).toBe(true);
      expect(names.has(r.to)).toBe(true);
      if (r.junction) expect(names.has(r.junction)).toBe(true);
    }
  });

  it("cria tabelas derivadas de itens e pagamentos quando a operação exige", () => {
    const names = schemaTableNames(schema);
    expect(names.some((n) => n.endsWith("_items"))).toBe(true);
    expect(names.some((n) => n.endsWith("_payments"))).toBe(true);
    const pay = schema.tables.find((t) => t.name.endsWith("_payments"))!;
    const check = schema.constraints.find(
      (c) => c.table === pay.name && c.kind === "check" && c.columns.includes("status"),
    );
    expect(check!.expression).toContain("'pending'");
    expect(check!.expression).toContain("'paid'");
    expect(check!.expression).toContain("'cancelled'");
  });

  it("integridade: NOT NULL, UNIQUE, FOREIGN KEY e CHECK de domínio", () => {
    const kinds = new Set(schema.constraints.map((c) => c.kind));
    expect(kinds.has("not_null")).toBe(true);
    expect(kinds.has("unique")).toBe(true);
    expect(kinds.has("foreign_key")).toBe(true);
    expect(kinds.has("check")).toBe(true);
    const statusChecks = schema.constraints.filter((c) => c.kind === "check" && c.columns.includes("status"));
    expect(statusChecks.length).toBeGreaterThan(0);
    for (const fk of schema.constraints.filter((c) => c.kind === "foreign_key")) {
      expect(fk.expression).toContain("REFERENCES public.");
    }
  });

  it("índices cobrem tenant, estado e relacionamentos críticos", () => {
    for (const t of schema.tables) {
      expect(schema.indexes.some((i) => i.table === t.name && i.columns.includes("tenant_id"))).toBe(true);
    }
    expect(schema.indexes.some((i) => i.columns.includes("status"))).toBe(true);
  });

  it("multi-tenant: tenant_id + RLS + policy em toda tabela", () => {
    expect(schema.multiTenant).toBe(true);
    for (const t of schema.tables) {
      expect(t.rlsEnabled).toBe(true);
      expect(t.columns.some((c) => c.name === "tenant_id" && !c.nullable)).toBe(true);
      expect(schema.policies.some((p) => p.table === t.name)).toBe(true);
    }
  });

  it("RLS reflete a matriz de permissões: admin=tenant, cliente=own", () => {
    const admin = schema.policies.find((p) => /admin/i.test(p.businessRole));
    const cliente = schema.policies.find((p) => /cliente/i.test(p.businessRole));
    expect(admin!.scope).toBe("tenant");
    expect(admin!.using).toContain("is_tenant_member");
    expect(cliente!.scope).toBe("own");
    expect(cliente!.using).toContain("owner_id = auth.uid()");
  });

  it("migrações são compatíveis com Supabase (GRANT + RLS + policies)", () => {
    for (const m of schema.migrations) {
      expect(m.sql).toContain("CREATE TABLE IF NOT EXISTS public.");
      expect(m.sql).toContain("GRANT SELECT, INSERT, UPDATE, DELETE ON public.");
      expect(m.sql).toContain("GRANT ALL ON public.");
      expect(m.sql).toContain("ENABLE ROW LEVEL SECURITY");
      expect(m.sql).toContain("CREATE POLICY");
    }
  });

  it("auditoria aprova schema válido", () => {
    const audit = auditDatabaseSchema(schema, runtime);
    if (!audit.ok) console.log(audit.errors);
    expect(audit.ok).toBe(true);
    expect(audit.checks.tenant_isolated).toBe(true);
    expect(audit.checks.rls_complete).toBe(true);
    expect(audit.checks.entities_persisted).toBe(true);
    expect(audit.checks.rules_supported).toBe(true);
  });

  it("auditoria bloqueia tabela sem origem no Business Runtime", () => {
    const broken = structuredClone(schema);
    broken.tables.push({ ...broken.tables[0], name: "tabela_generica", sourceEntity: "inexistente" });
    const audit = auditDatabaseSchema(broken, runtime);
    expect(audit.ok).toBe(false);
    expect(audit.errors.some((e) => e.startsWith("tabela_sem_origem_runtime"))).toBe(true);
  });

  it("auditoria bloqueia campo sem propósito e relacionamento quebrado", () => {
    const b1 = structuredClone(schema);
    b1.tables[0].columns[0].why = "";
    expect(auditDatabaseSchema(b1, runtime).errors.some((e) => e.startsWith("campo_sem_proposito"))).toBe(true);

    const b2 = structuredClone(schema);
    b2.relationships.push({ from: "nao_existe", to: "tambem_nao", kind: "1:N", column: "x", why: "w", evidence: ["e"] });
    expect(auditDatabaseSchema(b2, runtime).errors.some((e) => e.startsWith("relacionamento_quebrado"))).toBe(true);
  });

  it("auditoria bloqueia entidade sem persistência e permissão sem policy", () => {
    const b1 = structuredClone(schema);
    const target = b1.tables.findIndex((t) => !t.derivedFrom);
    const removed = b1.tables[target];
    b1.tables.splice(target, 1);
    b1.policies = b1.policies.filter((p) => p.table !== removed.name);
    const a1 = auditDatabaseSchema(b1, runtime);
    expect(a1.ok).toBe(false);
    expect(a1.errors.some((e) => e.startsWith("entidade_sem_persistencia"))).toBe(true);

    const b2 = structuredClone(schema);
    b2.policies = [];
    const a2 = auditDatabaseSchema(b2, runtime);
    expect(a2.errors.some((e) => e.startsWith("tabela_sem_policy"))).toBe(true);
    expect(a2.errors.some((e) => e.startsWith("permissao_sem_policy"))).toBe(true);
  });

  it("auditoria bloqueia tabela sem RLS/tenant", () => {
    const broken = structuredClone(schema);
    broken.tables[0].rlsEnabled = false;
    broken.tables[0].columns = broken.tables[0].columns.filter((c) => c.name !== "tenant_id");
    const audit = auditDatabaseSchema(broken, runtime);
    expect(audit.ok).toBe(false);
    expect(audit.checks.tenant_isolated).toBe(false);
  });

  it("compatibilidade: sem Business Runtime opera em modo legado", () => {
    expect(buildSchemaManifest(null)).toBeNull();
    const audit = auditDatabaseSchema(null);
    expect(audit.ok).toBe(true);
    expect(audit.checks.legacy).toBe(true);
  });
});
