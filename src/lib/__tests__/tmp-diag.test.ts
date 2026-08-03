import { it } from "bun:test";
import { runSaasPipeline } from "../saas-pipeline.server";
import { officialFrontendManifest } from "./helpers/official-chain";
it("diag", async () => {
  const out = await runSaasPipeline("Crie um SaaS de academia profissional", { entities:[{name:"clientes",fields:[{name:"nome",type:"string"}],relations:[]}], frontend: officialFrontendManifest(["/clientes","/dashboard"]) } as never);
  console.log(out.reports.map((r:any)=>r.agent+":"+r.ok).join(" | "));
  console.log(JSON.stringify(out.reports.filter((r:any)=>!r.ok).map((r:any)=>({a:r.agent,n:r.notes})).slice(0,6)));
});
