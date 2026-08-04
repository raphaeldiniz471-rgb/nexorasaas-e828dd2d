import { describe, expect, it } from "bun:test";
import { composeUI } from "../ui-composer.server";
import { detectNiche } from "../niche-library.server";
import { auditSaaSLandingComposition } from "../project-saas-landing-composition-auditor";
import type { SystemSpec } from "../system-spec.server";
import { officialFrontendManifest } from "./helpers/official-chain";

function bareSpec(niche: string): SystemSpec {
  return {
    systemType: "saas",
    intention: { goal: "", audience: "", business: "", summary: "", niche },
    entities: [{ name: "x", fields: [{ name: "n", type: "string" }], relations: [] }],
    states: [], flows: [], seed: [], roles: [], permissions: [],
    modules: [], pages: [], routes: [], components: [], navigation: [], integrations: [],
    blueprint: { pages: [] },
    frontend: officialFrontendManifest(["/operacoes", "/cadastros"]),
  } as unknown as SystemSpec;
}

describe("SAAS_LANDING_COMPOSITION_QUALITY", () => {
  it("compõe landing com imagens nas 3 zonas (hero/meio/final) sem empilhar", () => {
    const pack = detectNiche("Crie um SaaS veterinário profissional");
    const spec = composeUI(bareSpec("veterinaria"), "saas", pack as never) as unknown as {
      blueprint: { pages: Array<{ slug: string; sections: Array<{ kind: string; props?: Record<string, unknown> }> }> };
    };
    const landing = spec.blueprint.pages.find((p) => p.slug === "home")!;
    const audit = auditSaaSLandingComposition(landing.sections, { nicheSlug: "veterinaria" });

    expect(audit.zones.hero).toBe(true);
    expect(audit.zones.middle).toBe(true);
    expect(audit.zones.final).toBe(true);
    expect(audit.status).toBe("APPROVED");
    expect(audit.errors).toEqual([]);
    expect(audit.imageCount).toBeGreaterThanOrEqual(3);
    expect(audit.imageCount).toBeLessThanOrEqual(4);
  });

  it("bloqueia landing com imagens empilhadas em seções adjacentes", () => {
    const audit = auditSaaSLandingComposition([
      { kind: "hero", props: { image: "a.jpg" } },
      { kind: "benefits", props: { image: "b.jpg" } },
      { kind: "features", props: { image: "c.jpg" } },
      { kind: "cta", props: { image: "d.jpg" } },
    ]);
    expect(audit.status).toBe("BLOCK_DELIVERY");
    expect(audit.errors.some((e) => e.startsWith("COMPOSITION_IMAGES_ADJACENT"))).toBe(true);
  });

  it("bloqueia landing sem imagem no hero", () => {
    const audit = auditSaaSLandingComposition([
      { kind: "hero" },
      { kind: "features", props: { image: "c.jpg" } },
      { kind: "cta", props: { image: "d.jpg" } },
    ]);
    expect(audit.errors).toContain("COMPOSITION_HERO_IMAGE_MISSING");
  });
});
