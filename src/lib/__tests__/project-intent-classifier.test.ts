import { describe, expect, it } from "bun:test";
import { classifyProjectIntent } from "../project-intent-classifier";
import { inferPipelineCategory } from "../pipeline-router";
import { detectCategory } from "../project-blueprint-resolver";

describe("project-intent-classifier — classificador único", () => {
  const cases: [string, ReturnType<typeof classifyProjectIntent>][] = [
    ["SaaS restaurante", "saas"],
    ["Crie um SaaS de restaurante", "saas"],
    ["plataforma onde vendedores vendem produtos", "marketplace"],
    ["Marketplace de prestadores com landing de captura", "marketplace"],
    ["aplicativo de academia", "app"],
    ["aplicativo para alunos treinarem", "app"],
    ["sistema interno empresarial", "internal"],
    ["software para empresa controlar funcionários", "internal"],
    ["CRM de vendas", "internal"],
    ["site institucional", "web"],
    ["site para uma empresa", "web"],
    ["Página de vendas de um ebook de receitas", "web"],
    ["Quero um e-commerce com produtos, carrinho e checkout", "ecommerce"],
    ["Landing page para minha plataforma de agendamento", "saas"],
    ["Crie uma página de vendas para meu SaaS de barbearia", "saas"],
  ];

  for (const [prompt, expected] of cases) {
    it(`"${prompt}" → ${expected}`, () => {
      expect(classifyProjectIntent(prompt)).toBe(expected);
    });
  }

  it("pipeline-router consome o classificador único (app → saas system-first)", () => {
    expect(inferPipelineCategory("aplicativo de academia")).toBe("saas");
    expect(inferPipelineCategory("plataforma onde vendedores vendem produtos")).toBe("marketplace");
    expect(inferPipelineCategory("site institucional")).toBe("web");
  });

  it("blueprint-resolver consome o classificador único", () => {
    // "app" de negócio é tratado como SaaS system-first pelo classificador único.
    expect(detectCategory("aplicativo de academia")).toBe("saas");
    expect(detectCategory("plataforma onde vendedores vendem produtos")).toBe("marketplace");
    expect(detectCategory("site institucional")).toBe("web");
    expect(detectCategory("SaaS de barbearia")).toBe("saas");
    // Sistemas internos também seguem o pipeline SaaS system-first.
    expect(detectCategory("sistema interno empresarial")).toBe("saas");
  });
});
