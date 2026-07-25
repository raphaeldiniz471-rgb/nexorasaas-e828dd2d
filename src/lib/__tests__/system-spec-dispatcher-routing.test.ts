import { describe, it, expect, mock, afterAll } from "bun:test";
import * as realSaasPipeline from "../saas-pipeline.server";

// `mock.module` é global ao processo de teste: sem restaurar, outros
// arquivos recebem o pipeline mockado.
afterAll(() => {
  mock.module("../saas-pipeline.server", () => realSaasPipeline);
});

describe("system-spec.functions → dispatcher routing", () => {
  it("SaaS entra no dispatcher e executa runSaasPipeline (não o legado)", async () => {
    const saasCalls: Array<{ prompt: string }> = [];
    const legacyCalls: Array<{ prompt: string }> = [];

    mock.module("../saas-pipeline.server", () => ({
      runSaasPipeline: (prompt: string, spec: unknown) => {
        saasCalls.push({ prompt });
        return {
          status: "APPROVED",
          intent: "saas",
          spec: (spec ?? {}) as Record<string, unknown>,
          reports: [],
          gate: { ok: true, errors: [] },
          strategy: {}, blueprint: {},
        };
      },
      isSaasPrompt: () => true,
    }));
    mock.module("../project-pipeline.server", () => ({
      runProjectPipeline: (prompt: string) => {
        legacyCalls.push({ prompt });
        return { status: "APPROVED" };
      },
    }));

    const { dispatchProjectPipeline } = await import("../project-pipeline-dispatcher.server");
    const r = dispatchProjectPipeline("Crie um SaaS de academia profissional", {}, "saas", null);

    expect(r.kind).toBe("saas");
    expect(saasCalls.length).toBe(1);
    expect(legacyCalls.length).toBe(0);
  });
});