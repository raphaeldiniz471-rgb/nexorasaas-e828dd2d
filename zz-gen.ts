import { requestArchitectSpec } from "@/lib/nexora-engine-v2/architect/architect.server";
import { generateItemImagesV2, generateBrandVisualsV2 } from "@/lib/nexora-engine-v2/images.server";
import { tabPhotoSubjects } from "@/lib/nexora-engine-v2/prompt-tabs";
import { runEngineV2 } from "@/lib/nexora-engine-v2";
import { writeFileSync } from "fs";
const P: Record<string,string> = {
nutri: `Crie o aplicativo NutriTrack Elite, app de nutrição com tema escuro e verde neon.
Abas: Início, Refeições, Progresso, Perfil.
Refeições:
- Café da manhã 07:30 - Ovos mexidos com aveia 450 kcal
- Almoço 12:30 - Frango grelhado com arroz integral 650 kcal
- Lanche 16:00 - Iogurte com frutas 250 kcal
- Jantar 20:00 - Salmão com legumes 550 kcal
Meta diária de 2000 kcal, proteína 150 g, carboidratos 200 g, gordura 65 g. Meta de água 2,5 L. Sequência de dias.`,
oficina: `Crie o aplicativo MecaPro Garage, app de oficina mecânica para clientes acompanharem revisões, tema escuro grafite com laranja.
Abas: Início, Serviços, Meus Veículos, Histórico, Perfil.
Serviços:
- Troca de óleo - R$ 180 - 40 min
- Alinhamento e balanceamento - R$ 150 - 60 min
- Revisão de freios - R$ 320 - 90 min
- Diagnóstico eletrônico - R$ 120 - 30 min
Meus Veículos: cadastrar carro com modelo, placa, ano e quilometragem. Lembrete da próxima troca de óleo a cada 10.000 km.
WhatsApp (11) 98888-7777.`};
const k = process.argv[2]; const prompt = P[k]; const t0 = Date.now(); const id = crypto.randomUUID();
const subj = tabPhotoSubjects(prompt, 8);
const chm = await import("@/lib/nexora-engine-v2/chameleon");
if (!subj.items.length && !subj.team.length && chm.isChameleonPrompt(prompt)) subj.items = chm.buildChameleonSpec(prompt, "").categories.slice(0, 6);
const [architect, itemImages, visuals] = await Promise.all([
  requestArchitectSpec(prompt).catch((e)=>{console.log("arch err",e.message);return null}),
  generateItemImagesV2({ prompt, projectId: id, brand: k, items: subj.items, portraits: subj.team, service: k==="oficina", deadlineMs: 18000 }).catch((e)=>{console.log("img err",e.message);return {}}),
  generateBrandVisualsV2({ prompt, projectId: id, brand: k, kind: "modular", skipHero: false, modules: [], scene: null, deadlineMs: 18000 }).catch((e)=>{console.log("vis err",e.message);return null}),
]);
console.log("tempo", Date.now()-t0, "arch", !!architect, architect?.kind, architect?.appName, "subj", subj.items, "fotos", Object.keys(itemImages||{}), "capa", !!visuals?.hero);
const r = runEngineV2({ prompt, projectName: "Novo projeto", architect, itemImages, visuals } as any);
console.log("stages", r.stages);
writeFileSync(`/tmp/browser/f1/${k}.html`, (r.html||"").replaceAll("/api/public/site-image","http://localhost:8080/api/public/site-image"));
