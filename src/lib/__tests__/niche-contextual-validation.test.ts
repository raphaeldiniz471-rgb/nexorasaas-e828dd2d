import { describe, expect, it } from "bun:test";
import { auditProject, type AuditInput } from "../project-auditor";

const base = (over: Partial<AuditInput>): AuditInput => ({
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

// A Niche Library é conhecimento de domínio, NÃO contrato rígido. Todos os
// SaaS abaixo devem ser aceitos mesmo com variações de nome/estrutura, desde
// que o conteúdo pertença ao nicho pedido.
describe("Validação contextual de nicho (não bloqueia por divergência estrutural)", () => {
  it("Academia com sinônimos (membros/programas) → APPROVED", () => {
    const r = auditProject(base({
      requestedPrompt: "Crie um SaaS de academia profissional",
      modules: ["Membros", "Programas", "Frequência", "Mensalidades", "Avaliações"],
      dashboardMetrics: ["Membros ativos", "Receita mensal", "Check-ins da semana"],
      seedData: ["João - musculação", "Maria - crossfit"],
      landingItems: ["gestão para academias", "planos e benefícios"],
    }));
    expect(r.criticalCodes).not.toContain("CROSS_NICHE_CONTAMINATION");
    expect(r.status).toBe("APPROVED");
  });

  it("Veterinário com landing padrão (planos/benefícios) → APPROVED", () => {
    const r = auditProject(base({
      requestedPrompt: "Crie um SaaS veterinário profissional",
      modules: ["Pets", "Tutores", "Consultas", "Vacinação", "Prontuários"],
      dashboardMetrics: ["Consultas hoje", "Próximas vacinas", "Faturamento"],
      seedData: ["Thor Golden - vacina antirrábica"],
      landingItems: ["planos para clínicas", "benefícios da plataforma", "caixa e fechamento diário"],
    }));
    expect(r.criticalCodes).not.toContain("CROSS_NICHE_CONTAMINATION");
    expect(r.criticalCodes).not.toContain("PROJECT_CONTEXT_FAILED");
    expect(r.status).toBe("APPROVED");
  });

  it("Restaurante com landing padrão (caixa/fechamento) → APPROVED", () => {
    const r = auditProject(base({
      requestedPrompt: "Crie um SaaS para gerenciamento de restaurantes",
      modules: ["Cardápio", "Pedidos", "Mesas", "Comandas", "Estoque"],
      dashboardMetrics: ["Pedidos do dia", "Ticket médio", "Mesas ocupadas"],
      seedData: ["Pizza margherita", "Mesa 12 reservada"],
      landingItems: ["planos flexíveis", "caixa e fechamento diário", "benefícios exclusivos"],
    }));
    expect(r.criticalCodes).not.toContain("CROSS_NICHE_CONTAMINATION");
    expect(r.status).toBe("APPROVED");
  });

  it("Farmácia (nicho fora da library) → APPROVED como SaaS livre", () => {
    const r = auditProject(base({
      requestedPrompt: "Crie um SaaS para farmácia de manipulação",
      modules: ["Medicamentos", "Prescrições", "Clientes", "Estoque", "Vendas"],
      dashboardMetrics: ["Vendas do dia", "Estoque baixo", "Prescrições pendentes"],
      seedData: ["Dipirona 500mg", "Prescrição Dr. Silva"],
      landingItems: ["planos e benefícios", "gestão completa"],
    }));
    expect(r.criticalCodes).not.toContain("CROSS_NICHE_CONTAMINATION");
    expect(r.criticalCodes).not.toContain("PROJECT_CONTEXT_FAILED");
    expect(r.status).toBe("APPROVED");
  });

  it("SaaS livre solicitado (coworking) → APPROVED", () => {
    const r = auditProject(base({
      requestedPrompt: "Crie um SaaS para gestão de coworking",
      modules: ["Espaços", "Reservas", "Membros", "Contratos", "Faturamento"],
      dashboardMetrics: ["Ocupação hoje", "Receita mensal", "Novos membros"],
      seedData: ["Sala 3 - reservada", "Membro Premium João"],
      landingItems: ["planos flexíveis", "benefícios para empresas"],
    }));
    expect(r.criticalCodes).not.toContain("CROSS_NICHE_CONTAMINATION");
    expect(r.status).toBe("APPROVED");
  });

  // Segurança: contaminação real continua bloqueada.
  it("Academia com dados claramente de veterinária → BLOCK_DELIVERY", () => {
    const r = auditProject(base({
      requestedPrompt: "Crie um SaaS de academia",
      modules: ["Pets", "Tutores", "Vacinação", "Consultas", "Prontuários"],
      dashboardMetrics: ["Vacinas do mês", "Consultas agendadas"],
      seedData: ["Thor Golden - vacina antirrábica", "Mia Siamês - consulta"],
      landingItems: ["clínica veterinária"],
    }));
    expect(r.criticalCodes).toContain("CROSS_NICHE_CONTAMINATION");
    expect(r.status).toBe("PROJECT_CONTEXT_FAILED");
  });
});
