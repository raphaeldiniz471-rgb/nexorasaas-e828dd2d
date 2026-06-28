import { describe, expect, it } from "bun:test";
import { inferPipelineCategory, normalizePipelineCategory, pipelineRouter } from "../pipeline-router";

describe("pipeline-router", () => {
  it("infere SaaS a partir de prompts com login, usuários e planos", () => {
    expect(inferPipelineCategory("Criar um SaaS de gestão de clientes com login, usuários e planos")).toBe("saas");
  });

  it("mapeia aplicativo/app para o pipeline SaaS", () => {
    expect(normalizePipelineCategory("aplicativo")).toBe("saas");
    expect(normalizePipelineCategory("app")).toBe("saas");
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