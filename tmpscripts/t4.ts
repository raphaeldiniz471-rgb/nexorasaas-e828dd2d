import { runGenerativeEngine } from "../src/lib/nexora-engine/orchestrator.server";
const base = "Quero um site para minha marmoraria Granitos Silva em Belo Horizonte. WhatsApp 31988887777. Serviços: bancada de cozinha, pia esculpida, escada.";
for (const [tag, extra] of [["sem-cor",""],["verde","\n\nCores escolhidas para o site: Verde e areia — cor principal #15803D, cor de apoio #EDE3D1."]] as const) {
  const r: any = await runGenerativeEngine({ projectId: "p9", prompt: base+extra, priors: [], persist: false } as any);
  const vars = (r.html.match(/--[a-z-]*(primary|accent|bg)[a-z-]*\s*:\s*[^;}]+/gi)||[]).slice(0,6);
  console.log(tag, vars);
}
