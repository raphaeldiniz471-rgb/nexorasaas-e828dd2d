import { describe, it } from "vitest";
import { runSaasPipeline } from "@/lib/saas-pipeline.server";
import { officialFrontendManifest } from "@/lib/__tests__/helpers/official-chain";
describe("trace", () => {
  it("timeline", async () => {
    const out = await runSaasPipeline("Crie um SaaS veterinário profissional", {
      entities: [{ name: "clientes", fields: [{ name: "nome", type: "string" }], relations: [] }],
      frontend: officialFrontendManifest(["/clientes", "/dashboard"]),
    } as never);
    console.log("STATUS", out.status);
    for (const r of out.reports) console.log(JSON.stringify(r).slice(0, 400));
  }, 120000);
});
