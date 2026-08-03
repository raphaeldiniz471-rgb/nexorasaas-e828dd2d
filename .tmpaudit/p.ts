import { runSaasPipeline } from "../src/lib/saas-pipeline.server";
const out = await runSaasPipeline("Crie um SaaS de academia profissional", { entities: [{name:"clientes",fields:[{name:"nome",type:"string"}],relations:[]}] } as never);
console.log(out.reports.map((r:any)=>r.agent+":"+r.ok).join("\n"));
console.log(JSON.stringify(out.reports.filter((r:any)=>!r.ok),null,1).slice(0,2500));
