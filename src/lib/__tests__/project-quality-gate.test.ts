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
      ],
    },
  };
}

describe("project-quality-gate (FASE 7)", () => {
  it("aprova um spec completo de academia", async () => {
    const result = await evaluateProjectQualityGate("Crie um SaaS de academia", academiaSpec(), "saas");
    expect(result.approved).toBe(true);
  });

  it("bloqueia quando faltam camadas SaaS obrigatórias (MISSING_SAAS_LAYER)", async () => {
    const spec = academiaSpec();
    // Remove páginas de auth
    spec.blueprint.pages = spec.blueprint.pages.filter(
      (p) => !/login|cadastro|recuperar/.test(p.slug),
    );
    const result = await evaluateProjectQualityGate("Crie um SaaS de academia", spec, "saas");
    expect(result.approved).toBe(false);
    expect(result.blockedBy).toBe("auditSaaSLayers");
    expect(result.errorCode).toMatch(/MISSING_SAAS_AUTH_LAYER|MISSING_SAAS_MARKETING_LAYER/);
  });

  it("bloqueia contaminação cruzada de nicho (PROJECT_CONTEXT_FAILED)", async () => {
    const spec = academiaSpec();
    spec.modules = [
      { name: "pets", label: "Pets" },
      { name: "tutores", label: "Tutores" },
      { name: "vacinas", label: "Vacinação" },
      { name: "consultas", label: "Consultas" },
    ];
    spec.seed = [{ entity: "pets", records: [{ nome: "Rex vacinação em dia" }, { nome: "Bidu consulta agendada" }] }];
    
    try {
      await enforceProjectQualityGate("Crie um SaaS de academia", spec, "saas");
      expect(true).toBe(false); // não deveria chegar aqui
    } catch (e) {
      expect(e).toBeInstanceOf(QualityGateBlockedError);
    }
  });

  it("lança QualityGateBlockedError com código em BLOCKING_CODES", async () => {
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

  it("chama os auditores em runtime (auditProject + auditRules + auditLayers + diagnostic + auditSecurity)", async () => {
    const result = await evaluateProjectQualityGate("Crie um SaaS de academia", academiaSpec(), "saas");
    expect(result.auditProject).toBeDefined();
    expect(result.auditRules).toBeDefined();
    expect(result.auditLayers).toBeDefined();
    expect(result.diagnostic).toBeDefined();
    expect(result.auditSecurity).toBeDefined();
    expect(result.auditLayers.checks.map((c: any) => c.layer).sort()).toEqual(["auth", "marketing", "product"]);
  });

  it("lê páginas de spec.blueprint.pages quando spec.pages está vazio (fonte materializada oficial)", async () => {
    const spec = academiaSpec() as any;
    spec.pages = []; // materialização oficial está apenas em blueprint.pages
    const result = await evaluateProjectQualityGate("Crie um SaaS de academia profissional", spec, "saas");
    const marketing = result.auditLayers.checks.find((c: any) => c.layer === "marketing");
    const auth = result.auditLayers.checks.find((c: any) => c.layer === "auth");
    expect(marketing?.present).toBe(true);
    expect(auth?.present).toBe(true);
    expect(result.auditLayers.errors).not.toContain("MISSING_SAAS_MARKETING_LAYER");
  });
});
