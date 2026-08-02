import { test } from "bun:test";
import { runSaasPipeline } from "../saas-pipeline.server";
test("agents", async () => {
  const out: any = await runSaasPipeline("Crie um SaaS veterinário profissional", { projectId: "t1" });
  console.log("OUT:", JSON.stringify({ ok: out.ok, blocked: out.blocked, reason: out.reason, last: out.reports.slice(-3) }).slice(0, 2000));
});
