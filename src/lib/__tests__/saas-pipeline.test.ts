import { describe, it, expect } from "bun:test";
import { runSaasPipeline, isSaasPrompt } from "../saas-pipeline.server";
import { dispatchProjectPipeline } from "../project-pipeline-dispatcher.server";

describe("SaaS Pipeline (isolado)", () => {
  it("classifica prompt de SaaS de academia como saas", () => {
    expect(isSaasPrompt("Crie um SaaS de academia profissional")).toBe(true);
  });

  it("executa fluxo SaaS com Marketing → Auth → Product e aprova gate", async () => {
    const out = await runSaasPipeline("Crie um SaaS de academia profissional", {});
    expect(out.intent).toBe("saas");
    expect(out.status).toBe("APPROVED");

    const agents = out.reports.map((r: { agent: string }) => r.agent);
    for (const a of [
      "orchestrator",
      "classifier",
      "niche_knowledge",
      "strategy",
      "product_blueprint",
      "frontend",
      "frontend_validation",
      "backend",
      "database",
      "integration",
      "dashboard",
      "runtime_testing",
      "quality_gate",
    ] as const) {
      expect(agents).toContain(a);
    }

    const bp = (out.spec as { blueprint?: { pages?: Array<{ slug?: string }> } }).blueprint;
    const slugs = (bp?.pages ?? []).map((p) => p.slug ?? "");
    expect(slugs).toContain("");
    expect(slugs).toContain("signup");
    expect(slugs).toContain("login");
    expect(slugs).toContain("dashboard");
  });

  it("dispatcher roteia SaaS → saas-pipeline sem tocar no fluxo legado", async () => {
    const r = dispatchProjectPipeline("Crie um SaaS veterinário profissional", {}, "saas");
    expect(r.kind).toBe("saas");
    if (r.kind === "saas") {
      const outcome = await r.outcome;
      expect(outcome.intent).toBe("saas");
    }
  });
});
