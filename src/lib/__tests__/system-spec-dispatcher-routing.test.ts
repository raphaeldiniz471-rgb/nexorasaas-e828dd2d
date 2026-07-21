import { describe, it, expect, mock } from "bun:test";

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

  it("runSaasPipeline real gera Landing + Auth + Dashboard", async () => {
    const { runSaasPipeline } = await import("../saas-pipeline.server");
    const out = await runSaasPipeline("Crie um SaaS de academia profissional", {});
    const slugs = ((out.spec as { blueprint?: { pages?: Array<{ slug?: string }> } }).blueprint?.pages ?? [])
      .map((p) => p.slug ?? "");
    expect(slugs).toContain("");         // Landing
    expect(slugs).toContain("signup");   // Auth
    expect(slugs).toContain("login");    // Auth
    expect(slugs).toContain("dashboard");// Product
    expect(out.status).toBe("APPROVED");
  });
});
