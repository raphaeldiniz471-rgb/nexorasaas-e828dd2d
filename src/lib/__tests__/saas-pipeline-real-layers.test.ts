// Isolado em arquivo próprio: `mock.module` do dispatcher-routing test
// contamina o módulo real do pipeline dentro do mesmo arquivo.
import { describe, it, expect } from "bun:test";

describe("runSaasPipeline (real)", () => {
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
