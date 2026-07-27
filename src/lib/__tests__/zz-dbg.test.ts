import { it } from "bun:test";
it("dbg", async () => {
  const { runSaasPipeline } = await import("../saas-pipeline.server");
  const out: any = await runSaasPipeline("Crie um SaaS de academia profissional", {} as any);
  console.log("REPORTS", JSON.stringify(out.reports.map((r: any) => [r.agent, r.ok, (r.notes ?? []).join("|").slice(0,90)])));
});
