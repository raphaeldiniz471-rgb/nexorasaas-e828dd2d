import { describe, expect, it } from "bun:test";
import { auditProject, type AuditInput } from "../project-auditor";

const baseSaas = (over: Partial<AuditInput>): AuditInput => ({
  requestedPrompt: "SaaS",
  detectedType: "saas",
  hasAuth: true,
  hasDatabase: true,
  hasEmptyStates: true,
  hasPermissions: true,
  hasSignupPage: true,
  hasLoginPage: true,
  hasSignupCta: true,
  hasLoginCta: true,
  primaryCta: "Criar conta grátis",
  hasInternalApp: true,
  designScore: 9,
  sections: ["hero", "benefits", "solution", "social_proof", "faq", "final_cta"],
  ...over,
});

describe("project-auditor — quality gates bloqueiam entregas ruins", () => {
  it("Restaurante correto → APPROVED", () => {
    const r = auditProject(
      baseSaas({
        requestedPrompt: "SaaS de restaurante",
        dashboardMetrics: ["Pedidos hoje", "Faturamento", "Produtos mais vendidos", "Mesas ocupadas", "Estoque baixo"],
        modules: ["Cardápio", "Pedidos", "Mesas", "Estoque", "Financeiro"],
        seedData: ["Cardápio pizza", "Pedido preparando", "Mesas reservadas"],
        landingItems: ["gestão de cardápio", "controle de mesas"],
      }),
    );
    expect(r.status).toBe("APPROVED");
    expect(r.criticalCodes).toEqual([]);
  });


  it("Barbearia correta → APPROVED", () => {
    const r = auditProject(
      baseSaas({
        requestedPrompt: "SaaS de barbearia",
        dashboardMetrics: ["Agendamentos", "Clientes", "Receita"],
        modules: ["Clientes", "Agenda", "Serviços", "Equipe", "Financeiro"],
        seedData: ["Corte social", "Barba na régua"],
        landingItems: ["agenda de barbearia"],
      }),
    );
    expect(r.status).toBe("APPROVED");
  });

  it("Marketplace correto → APPROVED", () => {
    const r = auditProject(
      baseSaas({
        requestedPrompt: "Marketplace multi vendedor",
        detectedType: "marketplace",
        dashboardMetrics: ["GMV do dia", "Novos vendedores", "Pedidos em aberto", "Taxa da plataforma", "Avaliações recentes"],
        modules: ["Vendedores", "Compradores", "Catálogo", "Pedidos", "Pagamentos", "Avaliações"],
        seedData: ["Vendedor Loja XPTO", "Pedido #123"],
        landingItems: ["multi vendedor", "vendedores e compradores"],
      }),
    );
    expect(r.status).toBe("APPROVED");
  });


  it("App academia correto → APPROVED", () => {
    const r = auditProject(
      baseSaas({
        requestedPrompt: "SaaS de academia",
        dashboardMetrics: ["Alunos ativos", "Mensalidades em dia", "Frequência semanal", "Receita", "Treinos entregues"],
        modules: ["Alunos", "Treinos", "Exercícios", "Planos", "Evolução", "Pagamentos"],
        seedData: ["Aluno João - musculação"],
        landingItems: ["gestão de academia"],
      }),
    );
    expect(r.status).toBe("APPROVED");
  });


  it("Barbearia com módulos 100% genéricos (infra) → BLOCK_DELIVERY (GENERIC_TEMPLATE_DETECTED)", () => {
    const r = auditProject(
      baseSaas({
        requestedPrompt: "SaaS de barbearia",
        dashboardMetrics: ["Users", "Sessions", "Metrics"],
        modules: ["Users", "Roles", "Permissions", "Sessions"],
        seedData: ["default user"],
      }),
    );
    expect(r.status).toBe("BLOCK_DELIVERY");
    expect(r.criticalCodes).toContain("GENERIC_TEMPLATE_DETECTED");
    // Diferença de módulos/dashboards vira sugestão (informação), não bloqueio.
  });

  it("Restaurante com seed de outro nicho → sugestão, não bloqueia", () => {
    // Niche Library é orientação: seed com sinônimos/variações é permitido.
    // Só bloqueia quando há CONTAMINAÇÃO real com identidade + volume mínimo.
    const r = auditProject(
      baseSaas({
        requestedPrompt: "SaaS de restaurante",
        dashboardMetrics: ["Pedidos do dia", "Ticket médio"],
        modules: ["Cardápio", "Pedidos"],
        seedData: ["Corte social barbeiro", "cliente para barbearia"],
      }),
    );
    expect(r.criticalCodes).not.toContain("CROSS_NICHE_CONTAMINATION");
    expect(r.status).not.toBe("PROJECT_CONTEXT_FAILED");
  });


  it("Landing com lorem ipsum → BLOCK_DELIVERY (GENERIC_TEMPLATE_DETECTED)", () => {
    const r = auditProject(
      baseSaas({
        requestedPrompt: "SaaS de barbearia",
        dashboardMetrics: ["Agendamentos"],
        modules: ["Clientes", "Agenda"],
        copy: ["Lorem ipsum dolor sit amet", "texto aqui"],
      }),
    );
    expect(r.criticalCodes).toContain("GENERIC_TEMPLATE_DETECTED");
    expect(r.status).toBe("BLOCK_DELIVERY");
  });

  it("Restaurante com imagens de escritório → BLOCK_DELIVERY (WRONG_VISUAL_CONTEXT)", () => {
    const r = auditProject(
      baseSaas({
        requestedPrompt: "SaaS de restaurante",
        dashboardMetrics: ["Pedidos do dia"],
        modules: ["Cardápio", "Pedidos"],
        images: [{ alt: "corporate office team", context: "escritorio" }],
      }),
    );
    expect(r.criticalCodes).toContain("WRONG_VISUAL_CONTEXT");
    expect(r.status).toBe("BLOCK_DELIVERY");
  });
});
