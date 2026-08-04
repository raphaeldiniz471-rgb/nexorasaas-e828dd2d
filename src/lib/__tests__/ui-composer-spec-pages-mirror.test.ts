import { describe, expect, it } from "bun:test";
import { composeUI } from "../ui-composer.server";
import { detectNiche } from "../niche-library.server";
import type { SystemSpec } from "../system-spec.server";
import { officialFrontendManifest } from "./helpers/official-chain";

function bareSpec(): SystemSpec {
  return {
    systemType: "saas",
    intention: { goal: "gestão de academia", audience: "", business: "", summary: "", niche: "academia" },
    entities: [{ name: "alunos", fields: [{ name: "nome", type: "string" }], relations: [] }],
    states: [], flows: [], seed: [], roles: [], permissions: [],
    modules: [], pages: [], routes: [], components: [], navigation: [], integrations: [],
    blueprint: { pages: [] },
    frontend: officialFrontendManifest(["/operacoes", "/cadastros"]),
  } as unknown as SystemSpec;
}

describe("composeUI — espelho spec.pages ← spec.blueprint.pages", () => {
  it("spec.pages reflete blueprint.pages (mesma referência, mesma ordem)", () => {
    const prompt = "Crie um SaaS de academia profissional";
    const pack = detectNiche(prompt) ?? undefined;
    const spec = composeUI(bareSpec(), "saas", pack) as unknown as {
      pages: Array<{ slug: string }>;
      blueprint: { pages: Array<{ slug: string }> };
    };
    expect(spec.blueprint.pages.length).toBeGreaterThan(0);
    expect(spec.pages).toBe(spec.blueprint.pages);
    const slugs = spec.pages.map((p) => p.slug);
    for (const req of ["home", "login", "signup", "recuperar-senha", "operacoes"]) {
      expect(slugs).toContain(req);
    }
  });
});
