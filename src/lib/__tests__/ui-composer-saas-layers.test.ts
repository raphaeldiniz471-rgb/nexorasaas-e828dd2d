import { describe, expect, it } from "bun:test";
import { composeUI } from "../ui-composer.server";
import { detectNiche } from "../niche-library.server";
import type { SystemSpec } from "../system-spec.server";
import { officialFrontendManifest } from "./helpers/official-chain";

/** SaaS de academia com blueprint mínimo — sem páginas globais. */
function bareAcademiaSpec(): SystemSpec {
  return {
    systemType: "saas",
    intention: { goal: "gestão de academia", audience: "", business: "", summary: "", niche: "academia" },
    entities: [
      { name: "alunos", fields: [{ name: "nome", type: "string" }], relations: [] },
      { name: "treinos", fields: [{ name: "nome", type: "string" }], relations: [] },
    ],
    states: [],
    flows: [],
    seed: [],
    roles: [],
    permissions: [],
    modules: [],
    pages: [],
    routes: [],
    components: [],
    navigation: [],
    integrations: [],
    // blueprint sintético mínimo para composeUI atuar.
    blueprint: {
      pages: [],
    },
    frontend: officialFrontendManifest(["/alunos", "/treinos"]),
  } as unknown as SystemSpec;
}

describe("ui-composer — SaaS 3-Layers materialization (R24)", () => {
  it("materializa MARKETING + AUTH e deriva PRODUCT só de fontes reais", () => {
    const spec = bareAcademiaSpec();
    const pack = detectNiche("Crie um SaaS de academia profissional") ?? undefined;
    const out = composeUI(spec, "saas", pack);
    const bp = (out as unknown as { blueprint: { pages: Array<{ slug: string; title: string; type: string }> } }).blueprint;
    const titles = bp.pages.map((p) => p.title.toLowerCase());
    const slugs = bp.pages.map((p) => p.slug.toLowerCase());

    // MARKETING
    expect(titles.some((t) => t.includes("home"))).toBe(true);
    expect(titles.some((t) => t.includes("planos"))).toBe(true);
    // AUTH
    expect(titles.some((t) => t.includes("login"))).toBe(true);
    expect(titles.some((t) => t.includes("criar conta"))).toBe(true);
    expect(titles.some((t) => t.includes("recuperar senha"))).toBe(true);
    // PRODUCT: sem FrontendManifest não existe página global fixa.
    expect(slugs).not.toContain("configuracoes");
    // PRODUCT derivado exclusivamente do FrontendManifest (cadeia oficial).
    expect(slugs.some((s) => s === "alunos" || s === "treinos")).toBe(true);

    // Rotas contratuais presentes.
    expect(slugs).toEqual(expect.arrayContaining(["home", "planos", "signup", "login", "recuperar-senha"]));

    // Landing tem as 8 seções obrigatórias.
    const landing = bp.pages.find((p) => p.slug === "" || p.slug === "home") as unknown as { sections: Array<{ kind: string }> };
    const kinds = (landing.sections ?? []).map((s) => s.kind.toLowerCase());
    for (const k of ["hero", "benefits", "features", "how-it-works", "testimonials", "pricing", "faq", "cta"]) {
      expect(kinds).toContain(k);
    }

    // PRODUCT: módulos populados quando spec veio vazio (via NicheBlueprint).
    expect((out.modules ?? []).length).toBeGreaterThan(0);
  });
});
