import { describe, expect, it } from "bun:test";
import {
  evaluateProjectQualityGate,
  enforceProjectQualityGate,
  QualityGateBlockedError,
  BLOCKING_CODES,
} from "../project-quality-gate.server";

/** Spec mínimo aceitável para academia que passa em todos os auditores. */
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
            { kind: "hero", title: "Gestão de academia", props: { primaryCta: { label: "Criar conta grátis", href: "/cadastro" }, items: ["gestão de alunos", "controle de treinos", "planos e pagamentos"] } },
            { kind: "features", props: { items: ["alunos", "treinos", "planos"] } },
            { kind: "pricing", props: { items: ["plano 1", "plano 2"] } },
            { kind: "cta", title: "Criar conta", props: { label: "Entrar", href: "/login" } },
          ],
        },
        { slug: "login", type: "auth", title: "Login", sections: [{ kind: "auth-form" }] },
        { slug: "cadastro", type: "auth", title: "Criar conta", sections: [{ kind: "auth-form" }] },
        { slug: "recuperar-senha", type: "auth", title: "Recuperar senha", sections: [{ kind: "auth-form" }] },
        { slug: "dashboard", type: "dashboard", title: "Dashboard", sections: [{ kind: "kpi-grid", props: { items: ["Alunos ativos", "Receita"] } }] },
        { slug: "configuracoes", type: "settings", title: "Configurações", sections: [{ kind: "settings-form" }] },
        { slug: "alunos", type: "dashboard", title: "Alunos", sections: [{ kind: "table", props: { entity: "alunos" } }] },
        { slug: "treinos", type: "dashboard", title: "Treinos", sections: [{ kind: "table", props: { entity: "treinos" } }] },
        { slug: "planos", type: "dashboard", title: "Planos", sections: [{ kind: "table", props: { entity: "planos" } }] },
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
    expect(result.blockedBy).toBe("auditSaaSLayers");
  });

  it("bloqueia contaminação de contexto (PROJECT_CONTEXT_FAILED)", async () => {
    const spec = academiaSpec();
    spec.modules = [{ name: "pets", label: "Pets" }];
    const result = await evaluateProjectQualityGate("Crie um SaaS de academia", spec, "saas");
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
      traceId: "123" 
    });
    expect(result.approved).toBe(false);
    expect(result.errorCode).toBe("SECURITY_VIOLATION");
  });
});
