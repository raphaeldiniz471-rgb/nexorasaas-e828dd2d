import { describe, expect, it } from "bun:test";
import { runSaasPipeline } from "../saas-pipeline.server";
import { auditSaaSPresentationPage } from "../project-saas-presentation-page-auditor";
import { officialFrontendManifest } from "./helpers/official-chain";

type Sec = { kind: string; title?: string; props?: Record<string, unknown> };

async function landingSections(prompt: string): Promise<Sec[]> {
  // Camada PRODUCT nasce exclusivamente do FrontendManifest (cadeia oficial).
  const out = await runSaasPipeline(prompt, {
    entities: [{ name: "clientes", fields: [{ name: "nome", type: "string" }], relations: [] }],
    frontend: officialFrontendManifest(["/clientes", "/dashboard"]),
  } as never);
  const bp = (out.spec as { blueprint?: { pages?: Array<{ slug?: string; sections?: Sec[] }> } }).blueprint;
  const landing = bp?.pages?.find((p) => (p.slug ?? "") === "" || p.slug === "home");
  return (landing?.sections ?? []) as Sec[];
}

describe("SAAS_PRESENTATION_PAGE_QUALITY", () => {
  const CASES = [
    "Crie um SaaS veterinário profissional",
    "Crie um SaaS de academia profissional",
    "Crie um SaaS para restaurante profissional",
    "Crie um SaaS para barbearia profissional",
  ];

  for (const prompt of CASES) {
    it(`landing gerada pelo pipeline passa na auditoria :: ${prompt}`, async () => {
      const sections = await landingSections(prompt);
      const audit = auditSaaSPresentationPage(sections);
      if (!audit.ok) console.log("presentation audit errors:", prompt, audit.errors);
      expect(audit.status).toBe("PASS");
      expect(audit.imageCount).toBeGreaterThanOrEqual(3);

      // Nenhum título expõe rótulo técnico.
      const titles = sections.map((s) => (s.title ?? "").toLowerCase());
      for (const forbidden of ["home", "hero", "benefits", "features", "how-it-works", "pricing", "faq", "cta"]) {
        expect(titles).not.toContain(forbidden);
      }

      // Hero com headline comercial e CTA /signup.
      const hero = sections.find((s) => s.kind === "hero")!;
      expect((hero.title ?? "").length).toBeGreaterThan(12);
      expect((hero.props as { primaryCta?: { href?: string } } | undefined)?.primaryCta?.href).toBe("/signup");
    });
  }

  it("bloqueia landing genérica (rótulos técnicos + poucas imagens + copy genérica)", () => {
    const audit = auditSaaSPresentationPage([
      { kind: "hero", title: "Home", props: { primaryCta: { label: "OK", href: "/x" } } },
      { kind: "benefits", title: "Benefits", props: { items: ["mais organização", "menos retrabalho"] } },
      { kind: "features", title: "Features" },
      { kind: "cta", title: "CTA" },
    ]);
    expect(audit.status).toBe("NEEDS_IMPROVEMENT");
    expect(audit.errors.some((e) => e.startsWith("SAAS_PRESENTATION_TECHNICAL_LABEL"))).toBe(true);
    expect(audit.errors.some((e) => e.startsWith("SAAS_PRESENTATION_IMAGES_INSUFFICIENT"))).toBe(true);
    expect(audit.errors.some((e) => e.startsWith("SAAS_PRESENTATION_CONTENT_TOO_GENERIC"))).toBe(true);
  });
});
