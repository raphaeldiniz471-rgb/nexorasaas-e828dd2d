import { runCreativeBrain } from "../../src/lib/creative-brain.server";
import { auditCreativeBlueprint } from "../../src/lib/creative-audit.server";
import { creativeFingerprint } from "../../src/lib/creative-blueprint";
import { creativeSimilarity } from "../../src/lib/creative-memory.server";

const NICHES = ["academia","clinica","restaurante","petshop","escola","imobiliaria","advocacia","odontologia","barbearia","hotel","oficina","saas","marketplace","financeiro","crm","erp","landing","ecommerce","agencia","consultoria"];
const mem: any[] = []; const fps: string[][] = []; let sum=0, ok=0; const scoreAcc: any = {};
for (const n of NICHES) {
  const spec: any = {
    intention: { niche: n, goal: `organizar a operação de ${n}`, audience: `gestores de ${n}`, business: n, summary: `SaaS de ${n}` },
    entities: [{name:"Cliente"},{name:"Agendamento"},{name:"Pagamento"}],
    modules: [{label:"Agenda"},{label:"Clientes"},{label:"Financeiro"}],
    frontend: { screens: [{name:"Dashboard",layout:"grid",components:["kpi","chart","list"]}], dashboards: [{role:"admin",widgets:[{title:"Receita"}]}] },
    masterDocument: {
      identity: { name: `Nexora ${n}`, goal: `organizar a operação de ${n}`, problem: `perda de controle em ${n}`, audience: `gestores de ${n}`, business: n, niche: n, description: `SaaS de ${n}` },
      features: { modules: ["Agenda","Clientes","Financeiro","Relatórios"] },
      rules: { automations: ["lembrete automático"], ai: ["sugestão de horários"] },
      integrations: [{ service: "WhatsApp" }],
      users: { profiles: ["admin","atendente"] },
      landing: { enabled: true, elements: ["hero","planos","faq"] },
      branding: { styles: ["moderno"], palette: "azul", typography: "Inter" },
    },
  };
  const bp = runCreativeBrain({ spec, category:"saas", prompt:`Crie um SaaS de ${n}`, nicheSlug:n, variant:`v::${n}`, memory: mem });
  const a = auditCreativeBlueprint(bp, mem);
  sum += a.score; if (a.ok) ok++;
  for (const [k,v] of Object.entries(a.scores)) scoreAcc[k]=(scoreAcc[k]??0)+(v as number);
  fps.push(creativeFingerprint(bp));
  mem.push({ projectId:null, niche:n, signature:bp.signature, fingerprint:creativeFingerprint(bp), identity:{}, createdAt:"" });
  console.log(`${n}: score=${a.score} sim=${a.similarity.max.toFixed(3)} ok=${a.ok} arch=${bp.designSystem.architectureId} ${a.errors[0]??""}`);
}
let pairs=0, s=0; for(let i=0;i<fps.length;i++)for(let j=i+1;j<fps.length;j++){s+=creativeSimilarity(fps[i],fps[j]);pairs++;}
console.log("MEDIA score", (sum/NICHES.length).toFixed(1), "aprovados", ok+"/"+NICHES.length, "similaridade media", (s/pairs).toFixed(3));
console.log(Object.fromEntries(Object.entries(scoreAcc).map(([k,v]:any)=>[k,Math.round(v/NICHES.length)])));
