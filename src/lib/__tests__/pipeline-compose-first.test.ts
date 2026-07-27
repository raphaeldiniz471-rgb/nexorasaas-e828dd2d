import { describe, expect, it } from "bun:test";
import { runOfficialUiCompositionStage } from "../project-pipeline.server";
import type { SystemSpec } from "../system-spec.server";
import { officialFrontendManifest } from "./helpers/official-chain";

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
    frontend: officialFrontendManifest(["/alunos", "/treinos"]),
  } as unknown as SystemSpec;
}

describe("estágio oficial de composição — camadas MARKETING + AUTH", () => {
  it("materializa landing e auth e deriva PRODUCT só do FrontendManifest", () => {
    const out = runOfficialUiCompositionStage(
      bareAcademiaSpec() as unknown as Record<string, unknown>,
      "saas",
      undefined,
      "test::compose-first",
    ) as { blueprint?: { pages?: Array<{ slug?: string; type?: string }> } };

    const pages = out.blueprint?.pages ?? [];
    const slugs = pages.map((p) => String(p.slug ?? ""));
    expect(pages.some((p) => p.type === "landing")).toBe(true);
    expect(slugs.some((s) => s.includes("login"))).toBe(true);
    // PRODUCT vem exclusivamente do FrontendManifest
    expect(slugs.some((s) => s.includes("alunos"))).toBe(true);
  });
});
