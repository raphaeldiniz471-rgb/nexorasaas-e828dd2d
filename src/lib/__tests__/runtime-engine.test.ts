import { describe, expect, it } from "bun:test";
import { runProjectPipeline } from "../project-pipeline.server";
import { QualityGateBlockedError } from "../project-quality-gate.server";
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
  it("aprova auditRuntime para SaaS de academia profissional", () => {
    let gate: import("../project-quality-gate.server").QualityGateResult | undefined;
    try {
      const r = runProjectPipeline("Crie um SaaS de academia profissional", bareAcademiaSpec(), "saas", null);
      gate = r.gate;
    } catch (e) {
      if (!(e instanceof QualityGateBlockedError)) throw e;
      gate = e.result;
    }
    const rt = gate!.auditRuntime;
    expect(rt.status).toBe("APPROVED");
    expect(rt.criticalErrors).toEqual([]);
    // Menu, CRUD e estados presentes
    const failing = rt.checks.filter((c) => !c.ok).map((c) => c.area);
    expect(failing).toEqual([]);
  });
});
