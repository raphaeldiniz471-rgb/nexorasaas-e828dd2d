import { it } from "bun:test";
it("dbg", async () => {
  const { runSaasPipeline } = await import("../saas-pipeline.server");
  const out: any = await runSaasPipeline("Crie um SaaS de academia profissional", {} as any);
  const s: any = out.spec;
  console.log("PAGES", JSON.stringify((s.blueprint?.pages ?? []).map((p: any) => [p.slug, p.title])));
  console.log("TOPBAR", JSON.stringify(s.frontend?.navigation?.topbar));
  console.log("MODULES", JSON.stringify((s.modules ?? []).map((m: any) => m.name)));
});
