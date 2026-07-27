import { it } from "bun:test";
it("dbg", async () => {
  const { runSaasPipeline } = await import("../saas-pipeline.server");
  const out: any = await runSaasPipeline("Crie um SaaS veterinário profissional", {} as any);
  console.log("PAGES", JSON.stringify((out.spec.blueprint?.pages ?? []).map((p: any) => [p.slug, (p.sections ?? []).length])));
  console.log("STATUS", out.status, JSON.stringify(out.gate));
});
