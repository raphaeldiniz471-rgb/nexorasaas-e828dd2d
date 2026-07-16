import { describe, expect, it } from "bun:test";
import { runProjectPipeline } from "../project-pipeline.server";
import type { SystemSpec } from "../system-spec.server";

function bareAcademiaSpec(): SystemSpec {
  return {
    systemType: "saas",
    intention: { goal: "gestão de academia", audience: "", business: "", summary: "", niche: "academia" },
    entities: [
      { name: "alunos", fields: [{ name: "nome", type: "string" }], relations: [] },
      { name: "treinos", fields: [{ name: "nome", type: "string" }], relations: [] },
    ],
    states: [], flows: [], seed: [], roles: [], permissions: [],
    modules: [], pages: [], routes: [], components: [], navigation: [], integrations: [],
    blueprint: { pages: [] },
  } as unknown as SystemSpec;
}

describe("runProjectPipeline — composeUI antes do Quality Gate", () => {
  it("materializa MARKETING+AUTH+PRODUCT e aprova o SaaS de academia", () => {
    const outcome = runProjectPipeline(
      "Crie um SaaS de academia profissional",
      bareAcademiaSpec(),
      "saas",
      null,
    );
    const bp = (outcome.spec as { blueprint: { pages: Array<{ slug: string; title: string }> } }).blueprint;
    const slugs = bp.pages.map((p) => p.slug.toLowerCase());
    expect(slugs).toEqual(expect.arrayContaining(["", "planos", "signup", "login", "recuperar-senha", "dashboard"]));

    const landing = bp.pages.find((p) => p.slug === "" || p.slug === "home") as unknown as { sections: Array<{ kind: string }> };
    const kinds = (landing.sections ?? []).map((s) => s.kind.toLowerCase());
    for (const k of ["hero", "benefits", "features", "how-it-works", "testimonials", "pricing", "faq", "cta"]) {
      expect(kinds).toContain(k);
    }

    const marketing = outcome.gate.auditLayers.checks.find((c) => c.layer === "marketing");
    const auth = outcome.gate.auditLayers.checks.find((c) => c.layer === "auth");
    expect(marketing?.present).toBe(true);
    expect(auth?.present).toBe(true);
    expect(outcome.gate.auditLayers.errors).not.toContain("MISSING_SAAS_MARKETING_LAYER");
    expect(outcome.gate.auditLayers.errors).not.toContain("MISSING_SAAS_AUTH_LAYER");
  });
});
