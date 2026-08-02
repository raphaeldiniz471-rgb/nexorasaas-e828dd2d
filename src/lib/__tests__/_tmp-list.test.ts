import { test } from "bun:test";
import { runSaasPipeline } from "../saas-pipeline.server";
test("agents", async () => {
  const out: any = await runSaasPipeline("Crie um SaaS veterinário profissional", { projectId: "t1" });
  console.log("AGENTS:", out.reports.map((r: any) => `${r.agent}:${r.status ?? ""}`).join(" | "));
});
