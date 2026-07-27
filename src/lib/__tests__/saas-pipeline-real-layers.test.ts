// Isolado em arquivo próprio: `mock.module` do dispatcher-routing test
// contamina o módulo real do pipeline dentro do mesmo arquivo.
import { describe, it, expect } from "bun:test";

describe("runSaasPipeline (real)", () => {
  it("gera Landing + Auth e bloqueia sem camada PRODUCT oficial (modo legado)", async () => {
    const { runSaasPipeline } = await import("../saas-pipeline.server");
    const out = await runSaasPipeline("Crie um SaaS de academia profissional", {});
    const slugs = ((out.spec as { blueprint?: { pages?: Array<{ slug?: string }> } }).blueprint?.pages ?? [])
      .map((p) => p.slug ?? "");
    expect(slugs).toContain("");         // Landing
    expect(slugs).toContain("signup");   // Auth
    expect(slugs).toContain("login");    // Auth
    expect(out.status).toBe("BLOCK_DELIVERY");
  });
});
