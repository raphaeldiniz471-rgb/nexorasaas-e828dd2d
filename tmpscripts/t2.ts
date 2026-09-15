import { runGenerativeEngine } from "../src/lib/nexora-engine/orchestrator.server";
const prompt = "Quero um site para minha marmoraria Granitos Silva em Belo Horizonte. Vendemos bancadas de granito e mármore sob medida. WhatsApp 31988887777. Serviços: bancada de cozinha, pia esculpida, escada. Quero um site moderno.";
const imgs = Array.from({length: 8}, (_,i)=>`https://images.pexels.com/photos/${100+i}/x.jpg`);
const r: any = await runGenerativeEngine({ projectId: "p1", prompt, priors: [], persist: false, searchImages: imgs } as any);
const html: string = r.html;
console.log("imgs", (html.match(/<img/g)||[]).length, "bg", (html.match(/background-image/g)||[]).length);
console.log((html.match(/<section[^>]*data-section="hero[^"]*"[\s\S]{0,600}/)||[])[0]);
