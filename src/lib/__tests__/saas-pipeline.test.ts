import { describe, it, expect } from "bun:test";
import { runSaasPipeline, isSaasPrompt } from "../saas-pipeline.server";
import { dispatchProjectPipeline } from "../project-pipeline-dispatcher.server";

describe("SaaS Pipeline (isolado)", () => {
  it("classifica prompt de SaaS de academia como saas", () => {
    expect(isSaasPrompt("Crie um SaaS de academia profissional")).toBe(true);
  });

  it("modo legado (sem Documento Mestre/FrontendManifest) bloqueia e não cria páginas", async () => {
    const out = await runSaasPipeline("Crie um SaaS de academia profissional", {});
    expect(out.intent).toBe("saas");
    expect(out.status).toBe("BLOCK_DELIVERY");

    const agents = out.reports.map((r: { agent: string }) => r.agent);
    for (const a of ["orchestrator", "classifier", "niche_knowledge", "strategy", "frontend", "quality_gate"] as const) {
      expect(agents).toContain(a);
    }

    // Nenhuma página materializada fora da cadeia oficial.
    const bp = (out.spec as { blueprint?: { pages?: Array<{ slug?: string }> } }).blueprint;
    expect((bp?.pages ?? []).length).toBe(0);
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
