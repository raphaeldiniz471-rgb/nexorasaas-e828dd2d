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
      { name: "treinos", fields: [{ name: "nome", type: "string" }], relations: [] },
    ],
    states: [], flows: [], seed: [], roles: [], permissions: [],
    modules: [], pages: [], routes: [], components: [], navigation: [], integrations: [],
    blueprint: { pages: [] },
  } as unknown as SystemSpec;
}

describe("runProjectPipeline — composeUI antes do Quality Gate", () => {
  it("materializa MARKETING+AUTH+PRODUCT e aprova auditSaaSLayers", () => {
    let gate: import("../project-quality-gate.server").QualityGateResult | undefined;
    let spec: Record<string, unknown> | undefined;
    try {
      const out = runProjectPipeline("Crie um SaaS de academia profissional", bareAcademiaSpec(), "saas", null);
      gate = out.gate; spec = out.spec as Record<string, unknown>;
    } catch (e) {
      // Outras auditorias podem bloquear — o teste só valida composeUI + camadas SaaS.
      if (!(e instanceof QualityGateBlockedError)) throw e;
      gate = e.result;
      // spec já foi mutado in-place por composeUI.
      spec = (bareAcademiaSpec() as unknown as Record<string, unknown>);
    }

    // Camadas materializadas por composeUI antes do gate.
    const marketing = gate!.auditLayers.checks.find((c) => c.layer === "marketing");
    const auth = gate!.auditLayers.checks.find((c) => c.layer === "auth");
    const product = gate!.auditLayers.checks.find((c) => c.layer === "product");
    expect(marketing?.present).toBe(true);
    expect(auth?.present).toBe(true);
    expect(product?.present).toBe(true);
    expect(gate!.auditLayers.errors).not.toContain("MISSING_SAAS_MARKETING_LAYER");
    expect(gate!.auditLayers.errors).not.toContain("MISSING_SAAS_AUTH_LAYER");
    expect(gate!.auditLayers.errors).not.toContain("MISSING_SAAS_PRODUCT_LAYER");
  });
});

