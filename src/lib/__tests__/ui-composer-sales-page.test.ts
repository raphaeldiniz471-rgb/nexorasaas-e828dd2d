import { describe, expect, it } from "bun:test";
import { composeUI } from "../ui-composer.server";
import { detectNiche } from "../niche-library.server";
import { detectNiche as detectSaasNiche } from "../saas-niche-blueprints";
import { auditSalesPageQuality } from "../project-sales-page-auditor";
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

describe("Sales Page Intelligence — SaaS veterinário", () => {
  it("materializa hero persuasivo com headline, imagem, CTA e testimonials específicos", () => {
    const prompt = "Crie um SaaS veterinário profissional";
    const pack = detectNiche(prompt);
    const saasNiche = detectSaasNiche(prompt);
    expect(saasNiche?.slug).toBe("veterinaria");

    const spec = composeUI(bareVetSpec(), "saas", pack as never) as unknown as {
      blueprint: { pages: Array<{ slug: string; sections: Array<{ kind: string; title?: string; props?: Record<string, unknown> }> }> };
    };
    const landing = spec.blueprint.pages.find((p) => p.slug === "home");
    expect(landing).toBeTruthy();
    const sections = landing!.sections;

    const hero = sections.find((s) => s.kind === "hero")!;
    expect(hero.title).toBeTruthy();
    expect(/^home$/i.test(hero.title ?? "")).toBe(false);
    expect(String(hero.title)).toMatch(/clínica veterinária|prontuário|veterinári/i);
    const image = (hero.props as { image?: string })?.image;
    expect(typeof image).toBe("string");
    expect(image!.length).toBeGreaterThan(10);
    const primary = (hero.props as { primaryCta?: { label: string; href: string } })?.primaryCta;
    expect(primary?.href).toBe("/signup");
    expect(primary?.label).toBeTruthy();

    const benefits = sections.find((s) => s.kind === "benefits")!;
    const bItems = (benefits.props as { items?: string[] })?.items ?? [];
    expect(bItems.length).toBeGreaterThan(0);
    expect(bItems.join(" | ").toLowerCase()).not.toMatch(/mais organização|menos retrabalho/);

    const features = sections.find((s) => s.kind === "features")!;
    const fItems = (features.props as { items?: string[] })?.items ?? [];
    const fBlob = fItems.join(" | ").toLowerCase();
    for (const need of ["pet", "vacina"]) expect(fBlob).toMatch(new RegExp(need, "i"));

    const testimonials = sections.find((s) => s.kind === "testimonials")!;
    const tItems = (testimonials.props as { items?: string[] })?.items ?? [];
    expect(tItems.length).toBeGreaterThan(0);
    expect(tItems.join(" ").toLowerCase()).not.toContain("aumentei minha produtividade");
  });

  it("auditoria SALES_PAGE_QUALITY aprova landing veterinária gerada pelo composer", () => {
    const niche = detectNiche("Crie um SaaS veterinário profissional");
    const spec = composeUI(bareVetSpec(), "saas", niche as never) as unknown as {
      blueprint: { pages: Array<{ slug: string; sections: Array<{ kind: string; title?: string; props?: Record<string, unknown> }> }> };
    };
    const landing = spec.blueprint.pages.find((p) => p.slug === "home")!;
    const audit = auditSalesPageQuality(landing.sections, { nicheSlug: "veterinaria" });
    expect(audit.status).toBe("APPROVED");
    expect(audit.errors).toEqual([]);
  });

  it("auditoria bloqueia landing sem hero/CTA/imagem para nicho visual", () => {
    const audit = auditSalesPageQuality(
      [{ kind: "hero", title: "Home" }, { kind: "features", props: { items: ["mais organização", "menos retrabalho", "mais produtividade"] } }],
      { nicheSlug: "veterinaria" },
    );
    expect(audit.status).toBe("BLOCK_DELIVERY");
    expect(audit.errors).toContain("SALES_HERO_HEADLINE_MISSING");
    expect(audit.errors).toContain("SALES_HERO_CTA_MISSING");
    expect(audit.errors).toContain("SALES_LANDING_IMAGE_MISSING");
    expect(audit.errors).toContain("SALES_CONTENT_TOO_GENERIC");
  });
});
