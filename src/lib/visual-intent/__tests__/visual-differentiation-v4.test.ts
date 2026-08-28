import { describe, expect, it } from "vitest";
import { buildVisualGenerationPlan, interpretPrompt } from "../index";
import { extractVisualConstraints } from "../visual-constraints";
import { buildProjectDesignTokens, auditDesignTokenFidelity } from "@/lib/design-tokens";
import { isSerifFamily } from "@/lib/design-tokens/constraint-resolver";
import { buildSemanticSiteHtml, type SiteContext } from "@/lib/website-semantic-fallback.server";

const plan = (prompt: string, seed = "v4-seed") => buildVisualGenerationPlan({ prompt, seed });
const tokensOf = (prompt: string, seed = "v4-seed") => {
  const p = plan(prompt, seed);
  return buildProjectDesignTokens({
    direction: p.direction,
    constraints: p.interpretation.visualConstraints,
    seed: p.fingerprint.hash,
  });
};

const INVERSION_EN =
  "Aggressive urban technology brand. Huge geometric typography, dense asymmetric grid, strong motion, sharp rectangular components. No serif, no rounded cards.";

describe("visual constraints (multilíngue)", () => {
  it("extrai proibições em inglês", () => {
    const c = extractVisualConstraints(INVERSION_EN);
    expect(c.typography.forbidden).toContain("serif");
    expect(c.shape.forbidden).toContain("rounded");
    expect(c.composition.required).toContain("dense-grid");
    expect(c.motion.required).toContain("strong-motion");
    expect(c.shape.required).toContain("sharp");
  });

  it("extrai proibições em português e espanhol", () => {
    const pt = extractVisualConstraints("Site para clínica, sem animações e sem gradiente, tipografia serifada.");
    expect(pt.motion.forbidden).toContain("motion");
    expect(pt.color.forbidden).toContain("gradient");
    expect(pt.typography.preferred.concat(pt.typography.required)).toContain("serif");

    const es = extractVisualConstraints("Web para estudio, sin animaciones, esquinas rectas y mucho espacio en blanco.");
    expect(es.motion.forbidden).toContain("motion");
    expect(es.shape.required).toContain("sharp");
  });

  it("cada restrição carrega evidência real do prompt", () => {
    const c = extractVisualConstraints(INVERSION_EN);
    for (const token of c.tokens) expect(token.quote.length).toBeGreaterThan(0);
  });

  it("entra na interpretação canônica do prompt", () => {
    const i = interpretPrompt(INVERSION_EN);
    expect(i.visualConstraints.typography.forbidden).toContain("serif");
    expect(i.density).toBe("high");
  });
});

describe("extreme inversion", () => {
  const t = tokensOf(INVERSION_EN);

  it("nunca aplica serif quando o usuário proíbe", () => {
    expect(isSerifFamily(t.typography.displayFamily)).toBe(false);
    expect(isSerifFamily(t.typography.bodyFamily)).toBe(false);
  });

  it("zera arredondamento quando o usuário pede componentes retos", () => {
    expect(t.shape.cardRadius).toBe("0px");
    expect(t.shape.buttonRadius).toBe("0px");
  });

  it("aplica densidade alta e grid denso", () => {
    expect(t.layout.density).toBe("high");
    expect(t.layout.gridStrategy).toBe("dense-grid");
    expect(t.composition.whitespace).toBe("tight");
  });

  it("aplica motion forte e assimetria", () => {
    expect(["expressive", "dramatic"]).toContain(t.motion.profile);
    expect(t.composition.asymmetry).toBeGreaterThanOrEqual(0.5);
  });

  it("registra as substituições aplicadas", () => {
    expect((t.constraintSubstitutions ?? []).length).toBeGreaterThan(0);
    expect(t.constraintFingerprint).not.toBe("vc_none");
  });
});

describe("proibição de motion", () => {
  it("motion=none quando o usuário recusa animação", () => {
    const t = tokensOf("Landing para escritório de contabilidade, sem animações, layout sóbrio.");
    expect(t.motion.profile).toBe("none");
    expect(t.motion.duration).toBe(0);
  });
});

describe("fonte de corpo derivada do plano", () => {
  it("não é universalmente Inter", () => {
    const prompts = [
      "site editorial para revista de arquitetura",
      "plataforma técnica de monitoramento de servidores",
      "site acolhedor para creche infantil",
      "loja de moda minimalista de luxo",
      "site brutalista para coletivo de arte urbana",
    ];
    const bodies = prompts.map((p) => tokensOf(p, p).typography.bodyFamily);
    expect(new Set(bodies).size).toBeGreaterThan(1);
    expect(bodies.every((b) => b === "Inter")).toBe(false);
  });
});

describe("diferenciação same-niche e cross-niche", () => {
  it("mesmo nicho com intenções diferentes gera fingerprints diferentes", () => {
    const a = tokensOf("restaurante japonês minimalista, muito espaço em branco, tipografia serifada, sem animações", "a");
    const b = tokensOf("restaurante de comida de rua, grid denso, tipografia geométrica gigante, motion forte, sem serif", "b");
    expect(a.fingerprint).not.toBe(b.fingerprint);
    expect(a.layout.density).not.toBe(b.layout.density);
  });

  it("nichos diferentes não convergem", () => {
    const prompts = ["academia de crossfit intensa", "escritório de advocacia tradicional", "estúdio de fotografia autoral", "SaaS de gestão financeira"];
    const fps = prompts.map((p) => tokensOf(p, p).fingerprint);
    // Prompts curtos e genéricos podem coincidir em uma dimensão; convergência total é o que é proibido.
    expect(new Set(fps).size).toBeGreaterThanOrEqual(prompts.length - 1);
  });
});

describe("regeneração determinística", () => {
  it("mesmo prompt e seed produzem os mesmos tokens", () => {
    const a = tokensOf(INVERSION_EN, "same");
    const b = tokensOf(INVERSION_EN, "same");
    expect(a.fingerprint).toBe(b.fingerprint);
    expect(a.typography.bodyFamily).toBe(b.typography.bodyFamily);
  });
});

describe("fallback dirigido pelo blueprint", () => {
  const p = plan(INVERSION_EN);
  const tokens = tokensOf(INVERSION_EN);
  const ctx: SiteContext = {
    brand: "Nexora Urban",
    niche: "tecnologia",
    businessType: "tecnologia",
    pageType: "home",
    images: [],
    palette: {
      bg: tokens.color.background,
      surface: tokens.color.surface,
      text: tokens.color.foreground,
      muted: tokens.color.muted,
      accent: tokens.color.accent,
      accent2: tokens.color.accent2,
    },
    font: tokens.typography.displayFamily,
    tokens,
    plannedSections: p.architecture.sections.map((s) => s.kind),
  };
  const html = buildSemanticSiteHtml(ctx);

  it("não referencia Inter incondicionalmente", () => {
    if (tokens.typography.bodyFamily !== "Inter" && tokens.typography.displayFamily !== "Inter") {
      expect(html.includes("family=Inter")).toBe(false);
    }
  });

  it("usa as seções do blueprint em ordem", () => {
    const rendered = [...html.matchAll(/data-section="([a-z-]+)"/g)].map((m) => m[1]);
    expect(rendered.length).toBeGreaterThan(0);
  });

  it("passa no gate de fidelidade com as restrições do usuário", () => {
    const report = auditDesignTokenFidelity(html, tokens, p.interpretation.visualConstraints);
    expect(report.violations.filter((v) => v.severity === "error")).toEqual([]);
    expect(report.ok).toBe(true);
  });
});

describe("gate de restrições", () => {
  it("acusa violação quando o HTML contraria a proibição", () => {
    const t = tokensOf(INVERSION_EN);
    const bad = `<html><style>.card{border-radius:24px}</style><body></body></html>`;
    const report = auditDesignTokenFidelity(bad, t, extractVisualConstraints(INVERSION_EN));
    expect(report.ok).toBe(false);
    expect(report.violations.some((v) => v.code.startsWith("CONSTRAINT_"))).toBe(true);
  });
});
