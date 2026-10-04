import {it} from "bun:test";
import { runSaasPipeline } from "../saas-pipeline.server";
import { officialFrontendManifest } from "./helpers/official-chain";
it("d",async()=>{const out:any=await runSaasPipeline("Crie um SaaS de academia profissional",{entities:[{name:"clientes",fields:[{name:"nome",type:"string"}],relations:[]}],frontend:officialFrontendManifest(["/clientes","/dashboard"])} as never);
console.log("OUT",out.status,JSON.stringify(out.reports.filter((r:any)=>r.ok===false).map((r:any)=>r.agent)),(out.spec?.blueprint?.pages||[]).length)});
