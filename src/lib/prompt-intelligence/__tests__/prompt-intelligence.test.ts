import { describe, expect, it } from "vitest";
import { buildSemanticDirective, interpretUserPrompt } from "@/lib/prompt-intelligence";

const BLACKWOOD =
  "Crie um site para a Blackwood Barber Club, uma barbearia masculina premium. Quero algo sofisticado e focado em agendamento. Temos corte, barba e degradê.";

describe("V40 — Prompt Intelligence Layer", () => {
  it("separa identidade de instrução (nome ≠ descrição)", () => {
    const ctx = interpretUserPrompt(BLACKWOOD);
    expect(ctx.brand.value).toBe("Blackwood Barber Club");
    expect(ctx.brand.source).toBe("explicit");
    expect(ctx.business.value).toBe("barbearia");
  });

  it("não confunde preferência visual com nome de marca", () => {
    const ctx = interpretUserPrompt("Quero um site sofisticado para minha barbearia.");
    expect(ctx.business.value).toBe("barbearia");
    expect(ctx.visualDirection.styles).toContain("sofisticado");
    expect(ctx.brand.value === null || !/sofisticado/i.test(ctx.brand.value)).toBe(true);
  });

  it("extrai serviços e objetivo de agendamento", () => {
    const ctx = interpretUserPrompt(BLACKWOOD);
    expect(ctx.services.join(" ").toLowerCase()).toContain("corte");
    expect(ctx.services.join(" ").toLowerCase()).toContain("barba");
    expect(ctx.conversionGoal.value).toBe("booking");
  });

  it("registra dados ausentes como unknown e nunca os inventa", () => {
    const ctx = interpretUserPrompt(BLACKWOOD);
    for (const k of ["address", "phone", "pricing", "reviews", "testimonials", "opening_hours"]) {
      expect(ctx.missingInformation[k]).toBe("unknown");
    }
    expect(ctx.neverInvent).toContain("testimonials");
  });

  it("mantém inferência separada de fato", () => {
    const ctx = interpretUserPrompt(BLACKWOOD);
    const inferredKeys = ctx.inferences.map((i) => i.key);
    expect(inferredKeys).toContain("positioning");
    expect(ctx.facts.some((f) => f.source !== "explicit")).toBe(false);
    expect(ctx.facts.some((f) => /years_in_business|customers|rating|awards/.test(f.key))).toBe(false);
  });

  it("componente ≠ conteúdo: depoimentos removidos sem dado real", () => {
    const ctx = interpretUserPrompt(BLACKWOOD);
    const t = ctx.sections.find((s) => s.section === "depoimentos")!;
    expect(t.componentCapable).toBe(true);
    expect(t.contentAvailable).toBe(false);
    expect(t.decision).toBe("remove");
  });

  it("renderiza depoimentos quando o usuário fornece", () => {
    const ctx = interpretUserPrompt(
      "Crie um site para a Padaria Aurora.\nMaria: atendimento excelente.\nJoão: o melhor pão da cidade.",
    );
    expect(ctx.socialProof.testimonials).toHaveLength(2);
    expect(ctx.socialProof.testimonials[0]!.author).toBe("Maria");
    expect(ctx.socialProof.testimonials[0]!.source).toBe("user_provided");
    expect(ctx.sections.find((s) => s.section === "depoimentos")!.decision).toBe("render");
  });

  it("captura restrições explícitas com prioridade máxima", () => {
    const ctx = interpretUserPrompt(
      "Crie um site para a Clínica Vitta. Não invente avaliações e não mostre preços.",
    );
    const targets = ctx.constraints.filter((c) => c.kind === "forbid").map((c) => c.target);
    expect(targets).toContain("fake-reviews");
    expect(ctx.sections.find((s) => s.section === "depoimentos")!.decision).toBe("remove");
  });

  it("classifica tipos de prompt e detecta híbrido", () => {
    expect(interpretUserPrompt("Troque o fundo para preto").promptKinds).toContain("modification");
    expect(interpretUserPrompt("Adicione uma área de galeria").promptKinds).toContain("expansion");
    expect(interpretUserPrompt("Melhore o Hero").promptKinds).toContain("correction");
    expect(interpretUserPrompt("Minha empresa se chama Nova Onda").promptKinds).toContain("identity");
    expect(interpretUserPrompt("Preciso de agendamento online").promptKinds).toContain("functional");
    const hybrid = interpretUserPrompt("Crie um site minimalista e preciso de agendamento online");
    expect(hybrid.hybrid).toBe(true);
  });

  it("preserva conflitos sem escolher simplistamente", () => {
    const ctx = interpretUserPrompt(
      "Minha marca é minimalista, mas quero uma seção visualmente intensa.",
    );
    expect(ctx.visualDirection.styles).toContain("minimalista");
    expect(ctx.sourcePrompt).toContain("intensa");
  });

  it("lê preços, localização e contato reais quando fornecidos", () => {
    const ctx = interpretUserPrompt(
      "Site da Barbearia Norte em Niterói - RJ. Corte R$ 60. Telefone (21) 99700-2538. contato@norte.com",
    );
    expect(ctx.socialProof.prices.length).toBeGreaterThan(0);
    expect(ctx.location.value).toBeTruthy();
    expect(ctx.contact.phone).toBeTruthy();
    expect(ctx.contact.email).toBe("contato@norte.com");
    expect(ctx.missingInformation["phone"]).toBeUndefined();
  });

  it("lida com prompt extremamente curto e extremamente longo", () => {
    const short = interpretUserPrompt("site");
    expect(short.version).toBe("V40");
    expect(short.completeness).toBeLessThan(0.5);
    const long = interpretUserPrompt(
      `${BLACKWOOD} ` + "Detalhe adicional sobre o atendimento e a experiência do cliente. ".repeat(120),
    );
    expect(long.business.value).toBe("barbearia");
  });

  it("gera diretiva sem expor raciocínio interno e com regra anti-invenção", () => {
    const d = buildSemanticDirective(interpretUserPrompt(BLACKWOOD));
    expect(d).toContain("CONTEXTO SEMÂNTICO");
    expect(d).toContain("testimonial_data = unavailable");
    expect(d).toContain("NÃO autoriza invenção");
    expect(d.toLowerCase()).not.toContain("chain of thought");
  });

  it("responde a validação pré-geração", () => {
    const ctx = interpretUserPrompt(BLACKWOOD);
    expect(ctx.validation.length).toBeGreaterThanOrEqual(18);
    expect(ctx.validation.find((v) => v.question.includes("nome da marca"))!.known).toBe(true);
    expect(ctx.validation.find((v) => v.question.includes("depoimentos reais"))!.known).toBe(false);
    expect(ctx.safeSummary).toContain("Blackwood Barber Club");
  });

  it("distingue nichos diferentes e nome no meio da frase", () => {
    const ctx = interpretUserPrompt("Preciso de um site para o restaurante Casa Verde, comida italiana.");
    expect(ctx.business.value).toBe("restaurante");
    expect(ctx.brand.value).toBeTruthy();
  });
});
