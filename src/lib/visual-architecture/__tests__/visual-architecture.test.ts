import { describe, expect, it } from "bun:test";
import { buildPageArchitecture, resolveNarrative, validateArchitecture } from "../index";
import { buildVisualGenerationPlan } from "../../visual-intent";

const NICHES: Array<[string, string]> = [
  ["restaurante", "Crie um site para um restaurante contemporâneo chamado Casa Ferro"],
  ["clinica", "Crie um site premium para uma clínica médica"],
  ["barbearia", "Crie um site para uma barbearia premium"],
  ["salao", "Crie um site para um salão de beleza"],
  ["petshop", "Crie um site para um petshop com banho e tosa"],
  ["acaiteria", "Crie um site para uma açaiteria"],
  ["mercadinho", "Crie um site para um mercadinho de bairro"],
  ["academia", "Crie um site para uma academia"],
  ["saas", "Crie um site para um SaaS de gestão financeira"],
  ["advocacia", "Crie um site para um escritório de advocacia"],
  ["imobiliaria", "Crie um site para uma imobiliária"],
  ["fotografo", "Crie um site para um fotógrafo de casamentos"],
  ["hotel", "Crie um site para um hotel boutique"],
  ["dentista", "Crie um site para um dentista"],
  ["oficina", "Crie um site para uma oficina mecânica"],
];

function planFor(prompt: string, seed = "seed-1") {
  return buildVisualGenerationPlan({ prompt, seed });
}

describe("visual-architecture — nichos", () => {
  for (const [niche, prompt] of NICHES) {
    it(`${niche}: arquitetura válida, específica e com CTA`, () => {
      const pa = planFor(prompt, `seed-${niche}`).pageArchitecture!;
      expect(pa).toBeDefined();
      expect(pa.validation.ok).toBe(true);
      expect(pa.sections.length).toBeGreaterThanOrEqual(4);
      expect(pa.objective.ctaLabel.length).toBeGreaterThan(2);
      expect(pa.sections.every((s) => s.purpose && s.businessGoal && s.mobileBehavior)).toBe(true);
      expect(pa.sections[0]!.sectionType).toBe("hero");
      expect(resolveNarrative(niche).niche).toBe(niche);
    });
  }

  it("nichos diferentes produzem arquiteturas diferentes", () => {
    const seqs = NICHES.map(([n, p]) => planFor(p, `s-${n}`).pageArchitecture!.sections.map((s) => s.sectionType).join(">"));
    expect(new Set(seqs).size).toBeGreaterThanOrEqual(8);
  });

  it("mesmo nicho com seeds/pedidos diferentes pode variar a arquitetura", () => {
    const a = planFor("Crie um site para uma barbearia premium", "a").pageArchitecture!;
    const b = planFor(
      "Crie um site para uma barbearia premium com galeria, equipe e depoimentos dos clientes",
      "b",
    ).pageArchitecture!;
    expect(a.sections.map((s) => s.sectionType).join(">")).not.toBe(b.sections.map((s) => s.sectionType).join(">"));
  });
});

describe("visual-architecture — prompts", () => {
  it("prompt curto ainda gera arquitetura profissional", () => {
    const pa = planFor("site de barbearia", "curto").pageArchitecture!;
    expect(pa.validation.ok).toBe(true);
    expect(pa.sections.length).toBeGreaterThanOrEqual(4);
  });

  it("prompt longo com exigências preserva requisitos explícitos", () => {
    const pa = planFor(
      "Crie um site completo para uma clínica premium com seção de especialidades, equipe, depoimentos, galeria, perguntas frequentes e agendamento online",
      "longo",
    ).pageArchitecture!;
    const kinds = pa.sections.map((s) => s.sectionType);
    expect(kinds).toContain("people");
    expect(kinds).toContain("faq");
    expect(kinds).toContain("gallery");
    expect(pa.sections.some((s) => s.explicit)).toBe(true);
  });

  it("negação não reintroduz seção proibida", () => {
    const pa = planFor(
      "Crie um site para uma barbearia. Não use depoimentos e não use perguntas frequentes.",
      "neg",
    ).pageArchitecture!;
    const kinds = pa.sections.map((s) => s.sectionType);
    expect(kinds).not.toContain("faq");
  });

  it("prompt em inglês e espanhol geram arquitetura válida", () => {
    for (const p of ["Create a premium website for a dental clinic", "Crea un sitio para una barbería premium"]) {
      const pa = planFor(p, p).pageArchitecture!;
      expect(pa.validation.ok).toBe(true);
    }
  });
});

describe("visual-architecture — ritmo e mídia", () => {
  it("nunca mais de 2 seções de cards consecutivas", () => {
    for (const [n, p] of NICHES) {
      const pa = planFor(p, `r-${n}`).pageArchitecture!;
      let run = 0;
      for (const s of pa.sections) {
        run = s.rhythm === "CARDS" ? run + 1 : 0;
        expect(run).toBeLessThanOrEqual(2);
      }
    }
  });

  it("toda imagem tem função e o volume é controlado", () => {
    const pa = planFor("Crie um site para um hotel boutique com galeria", "media").pageArchitecture!;
    expect(pa.sections.every((s) => s.recommendedMedia !== "decorative")).toBe(true);
    const withMedia = pa.sections.filter((s) => s.recommendedMedia !== "none").length;
    expect(withMedia).toBeLessThanOrEqual(Math.ceil(pa.sections.length / 2) + 1);
  });

  it("diretiva inclui a arquitetura e proíbe clonagem de referência", () => {
    const plan = planFor("Crie um site para restaurante inspirado em sites premium", "dir");
    expect(plan.directive).toContain("ARQUITETURA VISUAL NEXORA");
    expect(plan.directive).toContain("PROIBIDO copiar");
  });
});

describe("visual-architecture — validação", () => {
  it("reprova arquitetura sem CTA e sem propósito", () => {
    const bad = validateArchitecture({
      sections: [
        {
          sectionType: "x",
          purpose: "",
          businessGoal: "",
          contentRole: "",
          visualRole: "",
          priority: "low",
          density: "low",
          recommendedLayout: "cards_grid",
          recommendedMedia: "decorative",
          ctaRelevance: "none",
          mobileBehavior: "stack",
          rhythm: "CARDS",
          explicit: false,
          why: "",
        },
      ],
      explicitRequests: [],
      niche: "generico",
      ctaLabel: "Falar",
    });
    expect(bad.ok).toBe(false);
    expect(bad.issues.length).toBeGreaterThan(0);
  });

  it("repara localmente até passar", () => {
    const pa = buildPageArchitecture({
      seed: "repair",
      brand: "Teste",
      niche: "petshop",
      business: "petshop",
      prompt: "site de petshop",
      audience: "tutores",
      positioning: "mainstream",
      goal: "agendamento",
      conversion: "booking",
      composition: "grid",
      rhythm: "steady",
      hierarchy: "balanced",
      density: "medium",
      textToImageRatio: 0.6,
      navigation: "standard",
      contentVolume: "balanced",
      plannedSections: [],
      explicitRequests: ["gallery"],
      negativeStructureHints: [],
      features: [],
    });
    expect(pa.validation.ok).toBe(true);
    expect(pa.sections.map((s) => s.sectionType)).toContain("gallery");
  });
});
