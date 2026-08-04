import { describe, expect, it } from "bun:test";
import { runOfficialUiCompositionStage } from "../project-pipeline.server";
import type { SystemSpec } from "../system-spec.server";

function bareAcademiaSpec(): SystemSpec {
  return {
    systemType: "saas",
    intention: { goal: "gestão de academia", audience: "", business: "", summary: "", niche: "academia" },
    entities: [
      { name: "alunos", fields: [{ name: "nome", type: "string" }], relations: [] },
      { name: "treinos", fields: [{ name: "titulo", type: "string" }], relations: [] },
    ],

    states: [], flows: [], seed: [], roles: [], permissions: [],
    modules: [], pages: [], routes: [], components: [], navigation: [], integrations: [],
    blueprint: { pages: [] },
  } as unknown as SystemSpec;
}

describe("runtime engine — materialização de menu, CRUD e estados", () => {
  it("spec legada sem FrontendManifest bloqueia a composição (sem fallback)", () => {
    let code: string | undefined;
    try {
      runOfficialUiCompositionStage(
        bareAcademiaSpec() as unknown as Record<string, unknown>,
        "saas",
        undefined,
        "test::runtime-engine",
      );
    } catch (e) {
      code = (e as { code?: string }).code;
    }
    expect(code).toBe("UI_COMPOSITION_BLOCKED");
  });
});
