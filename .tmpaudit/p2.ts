import { runSaasPipeline } from "../src/lib/saas-pipeline.server";
import { officialFrontendManifest } from "../src/lib/__tests__/helpers/official-chain";
const out = await runSaasPipeline("Crie um SaaS de academia profissional", { entities:[{name:"clientes",fields:[{name:"nome",type:"string"}],relations:[]}], frontend: officialFrontendManifest(["/clientes","/dashboard"]) } as never);
console.log(out.reports.map((r:any)=>r.agent+":"+r.ok).join(" | "));
const bp:any = (out.spec as any).blueprint;
const landing = bp?.pages?.find((p:any)=>(p.slug??"")===""||p.slug==="home");
console.log("landing sections:", (landing?.sections??[]).map((s:any)=>s.kind).join(","));
