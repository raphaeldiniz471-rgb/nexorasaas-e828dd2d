import { describe, expect, it } from "bun:test";
import { composeUI } from "../ui-composer.server";
import { detectNiche } from "../niche-library.server";
import { auditSaaSLandingVisualQuality } from "../project-saas-landing-visual-auditor";
import type { SystemSpec } from "../system-spec.server";
import { officialFrontendManifest } from "./helpers/official-chain";

function bareVetSpec(): SystemSpec {
  return {
    systemType: "saas",
    intention: { goal: "gestão veterinária", audience: "", business: "", summary: "", niche: "veterinaria" },
    entities: [{ name: "pets", fields: [{ name: "nome", type: "string" }], relations: [] }],
    states: [], flows: [], seed: [], roles: [], permissions: [],
    modules: [], pages: [], routes: [], components: [], navigation: [], integrations: [],
    blueprint: { pages: [] },
    frontend: officialFrontendManifest(["/operacoes", "/cadastros"]),
  } as unknown as SystemSpec;
}

describe("SAAS_LANDING_VISUAL_QUALITY", () => {
  it("SaaS veterinário: landing sem rótulos técnicos, com 3+ imagens e copy comercial", () => {
    const pack = detectNiche("Crie um SaaS veterinário profissional");
    const spec = composeUI(bareVetSpec(), "saas", pack as never) as unknown as {
      blueprint: { pages: Array<{ slug: string; sections: Array<{ kind: string; title?: string; props?: Record<string, unknown> }> }> };
    };
    const landing = spec.blueprint.pages.find((p) => p.slug === "home")!;
    expect(landing).toBeTruthy();

    const audit = auditSaaSLandingVisualQuality(landing.sections, { nicheSlug: "veterinaria" });
    expect(audit.status).toBe("APPROVED");
    expect(audit.errors).toEqual([]);
    expect(audit.imageCount).toBeGreaterThanOrEqual(3);

    // Nenhum título é rótulo técnico.
    const titles = landing.sections.map((s) => (s.title ?? "").toLowerCase());
    for (const forbidden of ["home", "hero", "benefits", "features", "how it works", "how-it-works", "pricing", "faq", "cta"]) {
      expect(titles).not.toContain(forbidden);
    }
    // Headline persuasiva no hero, não "Home".
    const hero = landing.sections.find((s) => s.kind === "hero")!;
    expect((hero.title ?? "").length).toBeGreaterThan(8);
  });

  it("bloqueia landing com títulos técnicos e menos de 3 imagens", () => {
    const audit = auditSaaSLandingVisualQuality([
      { kind: "hero", title: "Home", props: { image: "https://x/1.jpg", primaryCta: { label: "Criar conta", href: "/signup" } } },
      { kind: "benefits", title: "Benefits" },
      { kind: "features", title: "Features" },
      { kind: "cta", title: "CTA" },
    ], { nicheSlug: "veterinaria" });
    expect(audit.status).toBe("BLOCK_DELIVERY");
    expect(audit.errors.some((e) => e.startsWith("SAAS_LANDING_TECHNICAL_LABEL"))).toBe(true);
    expect(audit.errors.some((e) => e.startsWith("SAAS_LANDING_IMAGES_INSUFFICIENT"))).toBe(true);
  });
});
