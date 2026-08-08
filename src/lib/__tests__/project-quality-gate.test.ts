import { describe, expect, it } from "bun:test";
import {
  evaluateProjectQualityGate,
  enforceProjectQualityGate,
  QualityGateBlockedError,
  BLOCKING_CODES,
} from "../project-quality-gate.server";

/** Spec mínimo aceitável para academia. */
function academiaSpec() {
  return {
    systemType: "saas",
    entities: [
      { name: "alunos", fields: [{ name: "nome", type: "string" }] },
      { name: "treinos", fields: [{ name: "nome", type: "string" }] },
      { name: "planos", fields: [{ name: "nome", type: "string" }] },
    ],
    states: [{ entity: "alunos", machine: [{ name: "ativo", initial: true }] }],
    modules: [
      { name: "alunos", label: "Alunos" },
      { name: "treinos", label: "Treinos" },
      { name: "planos", label: "Planos" },
      { name: "pagamentos", label: "Pagamentos" },
    ],
    seed: [
      { entity: "alunos", records: [{ nome: "Aluno João - musculação" }, { nome: "Aluna Maria - treino" }] },
    ],
    permissions: [{ role: "admin", entity: "alunos", canView: true }],
    blueprint: {
      pages: [
        {
          slug: "",
          type: "landing",
          title: "Home",
          sections: [
            { kind: "hero", title: "Gestão de academia", props: { primaryCta: { label: "Criar conta grátis" }, items: ["gestão de alunos", "controle de treinos", "planos e pagamentos"] } },
            { kind: "benefits", props: { items: ["alunos", "treinos", "planos"] } },
            { kind: "features" },
            { kind: "how-it-works" },
            { kind: "testimonials" },
            { kind: "pricing" },
            { kind: "faq" },
            { kind: "cta", title: "Criar conta", props: { label: "Entrar" } },
          ],
        },
        { slug: "login", type: "auth", title: "Login", sections: [] },
        { slug: "cadastro", type: "auth", title: "Criar conta", sections: [] },
        { slug: "recuperar-senha", type: "auth", title: "Recuperar senha", sections: [] },
        { slug: "dashboard", type: "dashboard", title: "Dashboard", sections: [{ kind: "kpi-grid", props: { items: ["Alunos ativos", "Mensalidades em dia", "Frequência semanal", "Receita", "Treinos entregues"] } }] },
        { slug: "configuracoes", type: "settings", title: "Configurações", sections: [] },
        { slug: "planos", type: "list", title: "Planos", sections: [] },
      ],
    },
    pages: [
      { slug: "", type: "landing", title: "Home" },
      { slug: "login", type: "auth", title: "Login" },
      { slug: "cadastro", type: "auth", title: "Criar conta" },
      { slug: "recuperar-senha", type: "auth", title: "Recuperar senha" },
      { slug: "dashboard", type: "dashboard", title: "Dashboard" },
      { slug: "configuracoes", type: "settings", title: "Configurações" },
    ],
  };
}

describe("project-quality-gate — pipeline runtime gate", () => {
  it("bloqueia quando SaaS não possui páginas de auth (MISSING_SAAS_AUTH_LAYER)", () => {
    const spec = academiaSpec();
    spec.pages = spec.pages.filter((p) => !/login|cadastro|recuperar/.test(p.slug));
    (spec.blueprint.pages as unknown as { slug: string }[]) = spec.blueprint.pages.filter(
      (p) => !/login|cadastro|recuperar/.test(p.slug),
    );
    const result = await evaluateProjectQualityGate("Crie um SaaS de academia", spec, "saas");
    expect(result.approved).toBe(false);
    expect(result.blockedBy).toBe("auditSaaSLayers");
    expect(result.errorCode).toMatch(/MISSING_SAAS_AUTH_LAYER|MISSING_SAAS_MARKETING_LAYER/);
  });

  it("bloqueia contaminação cruzada de nicho (PROJECT_CONTEXT_FAILED)", () => {
    const spec = academiaSpec();
    spec.modules = [
      { name: "pets", label: "Pets" },
      { name: "tutores", label: "Tutores" },
      { name: "vacinas", label: "Vacinação" },
      { name: "consultas", label: "Consultas" },
    ];
    spec.seed = [{ entity: "pets", records: [{ nome: "Rex vacinação em dia" }, { nome: "Bidu consulta agendada" }] }];
    expect(() => await enforceProjectQualityGate("Crie um SaaS de academia", spec, "saas")).toThrow(QualityGateBlockedError);
  });

  it("lança QualityGateBlockedError com código em BLOCKING_CODES", () => {
    const spec = academiaSpec();
    spec.modules = [{ name: "users", label: "Users" }, { name: "roles", label: "Roles" }, { name: "sessions", label: "Sessions" }];
    try {
      await enforceProjectQualityGate("Crie um SaaS de barbearia", spec, "saas");
      throw new Error("deveria ter bloqueado");
    } catch (e) {
      expect(e).toBeInstanceOf(QualityGateBlockedError);
      const err = e as QualityGateBlockedError;
      expect(BLOCKING_CODES.has(err.result.errorCode ?? "")).toBe(true);
    }
  });

  it("chama os 4 auditores em runtime (auditProject + auditRules + auditLayers + diagnostic)", () => {
    const result = await evaluateProjectQualityGate("Crie um SaaS de academia", academiaSpec(), "saas");
    expect(result.auditProject).toBeDefined();
    expect(result.auditRules).toBeDefined();
    expect(result.auditLayers).toBeDefined();
    expect(result.diagnostic).toBeDefined();
    expect(result.auditLayers.checks.map((c) => c.layer).sort()).toEqual(["auth", "marketing", "product"]);
  });

  it("lê páginas de spec.blueprint.pages quando spec.pages está vazio (fonte materializada oficial)", () => {
    const spec = academiaSpec();
    spec.pages = []; // materialização oficial está apenas em blueprint.pages
    const result = await evaluateProjectQualityGate("Crie um SaaS de academia profissional", spec, "saas");
    const marketing = result.auditLayers.checks.find((c) => c.layer === "marketing");
    const auth = result.auditLayers.checks.find((c) => c.layer === "auth");
    expect(marketing?.present).toBe(true);
    expect(auth?.present).toBe(true);
    expect(result.auditLayers.errors).not.toContain("MISSING_SAAS_MARKETING_LAYER");
    expect(result.auditLayers.errors).not.toContain("MISSING_SAAS_AUTH_LAYER");
  });
});

