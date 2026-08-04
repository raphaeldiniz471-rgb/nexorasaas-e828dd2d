// Isolado em arquivo próprio: `mock.module` do dispatcher-routing test
// contamina o módulo real do pipeline dentro do mesmo arquivo.
import { describe, it, expect } from "bun:test";

describe("runSaasPipeline (real)", () => {
  it("modo legado (sem FrontendManifest) não materializa nenhuma página e bloqueia", async () => {
    const { runSaasPipeline } = await import("../saas-pipeline.server");
    const out = await runSaasPipeline("Crie um SaaS de academia profissional", {});
    const pages = (out.spec as { blueprint?: { pages?: Array<{ slug?: string }> } }).blueprint?.pages ?? [];
    // Nenhuma página nasce fora da cadeia oficial — nem landing, nem auth.
    expect(pages.length).toBe(0);
    expect(out.status).toBe("BLOCK_DELIVERY");
  });
});
