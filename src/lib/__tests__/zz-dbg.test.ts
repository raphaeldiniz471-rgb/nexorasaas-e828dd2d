import { it } from "bun:test";
it("dbg", async () => {
  const { runSaasPipeline } = await import("../saas-pipeline.server");
  const out: any = await runSaasPipeline("Crie um SaaS de academia profissional", {} as any);
  console.log("DBG", JSON.stringify({ status: out.status, reasons: out.reasons, gate: out.gate, blockers: out.blockers, audit: out.audit }, null, 1).slice(0, 3000));
});
