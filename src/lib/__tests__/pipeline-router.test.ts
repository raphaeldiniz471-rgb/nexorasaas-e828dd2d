import { describe, expect, it } from "bun:test";
import { inferPipelineCategory, normalizePipelineCategory, pipelineRouter } from "../pipeline-router";

describe("pipeline-router", () => {
  it("infere SaaS a partir de prompts com login, usuários e planos", () => {
    expect(inferPipelineCategory("Criar um SaaS de gestão de clientes com login, usuários e planos")).toBe("saas");
  });

  it("prioriza SaaS quando dashboard/relatórios são módulos do produto", () => {
    expect(inferPipelineCategory("Crie um SaaS completo para clínicas com pacientes agenda assinaturas faturamento relatórios login e permissões.")).toBe("saas");
    expect(inferPipelineCategory("Quero uma plataforma com dashboard, métricas, usuários, planos e assinatura mensal")).toBe("saas");
  });

  it("mapeia aplicativo/app para o pipeline SaaS", () => {
    expect(normalizePipelineCategory("aplicativo")).toBe("saas");
    expect(normalizePipelineCategory("app")).toBe("saas");
  });

  it("R21 — tipo de produto vence keyword de landing", () => {
    expect(inferPipelineCategory("Crie um SaaS de barbearia")).toBe("saas");
    expect(inferPipelineCategory("Crie uma página de vendas para meu SaaS de barbearia")).toBe("saas");
    expect(inferPipelineCategory("Landing page para minha plataforma de agendamento")).toBe("saas");
    expect(inferPipelineCategory("Marketplace de prestadores com landing de captura")).toBe("marketplace");
    // Landing pura continua landing quando não há produto digital envolvido.
    expect(inferPipelineCategory("Página de vendas de um ebook de receitas")).toBe("web");
  });

  it("roteia prompts sem categoria explícita quando a intenção é clara", async () => {
    const calls: string[] = [];
    await pipelineRouter({
      prompt: "Quero um e-commerce com produtos, carrinho e checkout",
      projectId: "p1",
      category: null,
      runSystem: async ({ category }) => calls.push(`system:${category}`),
      runWeb: async () => calls.push("web"),
    });
    expect(calls).toEqual(["system:ecommerce"]);
  });
});