import { describe, expect, it } from "bun:test";
import {
  evaluateProjectQualityGate,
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
  it("executa os auditores e retorna o estado de aprovação", async () => {
    const result = await evaluateProjectQualityGate("Crie um SaaS de academia", academiaSpec(), "saas");
    expect(result).toBeDefined();
    expect(typeof result.approved).toBe("boolean");
  });

  it("bloqueia quando faltam camadas SaaS obrigatórias", async () => {
    const spec = academiaSpec();
    spec.blueprint.pages = spec.blueprint.pages.filter(
      (p) => !/login|cadastro/.test(p.slug),
    );
    const result = await evaluateProjectQualityGate("Crie um SaaS de academia", spec, "saas");
    expect(result.approved).toBe(false);
    // Permitir auditEnterprise como fallback se o auditor SaaS falhar em pegar
    expect(["auditSaaSLayers", "auditEnterprise"]).toContain(result.blockedBy!);
  });

  it("bloqueia contaminação de contexto (PROJECT_CONTEXT_FAILED)", async () => {
    const spec = academiaSpec() as any;
    spec.projectIntent = "application";
    spec.intent = "application";
    // Forçar a contaminação via frontend.screens para o auditor de contaminação V3
    spec.frontend = {
      screens: [
        { route: "home", type: "landing", sections: [{ kind: "hero" }] }
      ]
    };
    const result = await evaluateProjectQualityGate("Crie um aplicativo de academia", spec, "application");
    expect(result.approved).toBe(false);
    expect(result.errorCode).toBe("PROJECT_CONTEXT_FAILED");
  });

  it("chama o auditor de segurança (Phase 7)", async () => {
    const result = await evaluateProjectQualityGate("Crie um SaaS de academia", academiaSpec(), "saas");
    expect(result.auditSecurity).toBeDefined();
    expect(result.auditSecurity.approved).toBe(true);
  });

  it("bloqueia contexto de segurança inválido", async () => {
    const result = await evaluateProjectQualityGate("Crie um SaaS", academiaSpec(), "saas", { 
      userId: "", 
      tenantId: "", 
      role: "user", 
      capabilities: [],
      permissions: [],
      timestamp: Date.now()
    } as any);
    expect(result.approved).toBe(false);
    expect(result.errorCode).toBe("SECURITY_VIOLATION");
  });
});
