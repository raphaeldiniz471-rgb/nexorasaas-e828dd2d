import { composeUI } from "../src/lib/ui-composer.server";
import { detectNiche } from "../src/lib/niche-library.server";
import { auditSaaSLandingVisualQuality } from "../src/lib/project-saas-landing-visual-auditor";
import { officialFrontendManifest } from "../src/lib/__tests__/helpers/official-chain";
const pack = detectNiche("Crie um SaaS veterinário profissional");
const spec:any = { systemType:"saas", intention:{goal:"gestão vet",audience:"",business:"",summary:"",niche:pack?.key??""},
 entities:["pets","prontuarios","vacinas"].map(n=>({name:n,fields:[{name:"nome",type:"string"}],relations:[]})),
 states:[],flows:[],seed:[],roles:[],permissions:[],modules:[],pages:[],routes:[],components:[],navigation:[],integrations:[],
 blueprint:{pages:[]}, frontend: officialFrontendManifest(["/operacoes","/cadastros"]) };
const out:any = composeUI(spec,"saas",pack as never);
const home = out.blueprint.pages.find((p:any)=>p.slug==="home");
console.log("kinds", home.sections.map((s:any)=>s.kind).join(","));
const a = auditSaaSLandingVisualQuality(home.sections, { nicheSlug: "veterinaria" });
console.log(JSON.stringify(a,null,1).slice(0,1500));
console.log("hero", JSON.stringify(home.sections.find((s:any)=>s.kind==="hero"),null,1).slice(0,1200));
