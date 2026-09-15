import { runGenerativeEngine } from "../src/lib/nexora-engine/orchestrator.server";
const base = "Quero um site para minha marmoraria Granitos Silva em Belo Horizonte. WhatsApp 31988887777. Serviços: bancada de cozinha, pia esculpida, escada.";
const prompt = base + "\n\nCores escolhidas para o site: Verde e areia — cor principal #15803D, cor de apoio #EDE3D1.";
const r: any = await runGenerativeEngine({ projectId: "p9", prompt, priors: [], persist: false } as any);
const css = r.html.match(/--nx-[a-z]+:[^;]+/g)?.slice(0,10);
console.log(css);
console.log("imgs", (r.html.match(/<img/g)||[]).length);
