/**
 * AUDITORIA DE BYPASS DO CREDIT ENGINE.
 *
 * Varre todas as funções de servidor expostas ao usuário (*.functions.ts) e as
 * rotas de API. Sempre que um arquivo chama IA (aiGateway / nexoraCore /
 * runWithQualityGate) ele precisa também usar o Credit Engine, salvo quando
 * está na lista de fluxos internos/gratuitos declarados abaixo.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/** Fluxos que, por decisão de produto, não consomem créditos do usuário. */
const FREE_BY_DESIGN = new Set([
  "src/lib/nx-ai-support.functions.ts", // atendimento da própria Nexora
  "src/lib/chatbot-brain.functions.ts", // chatbot público do site do cliente
  "src/lib/health.functions.ts", // diagnóstico interno da plataforma
  "src/lib/nexora-brain.functions.ts", // operação interna do cérebro
  "src/lib/admin-ai-gateway.functions.ts", // console administrativo
]);

const AI_MARKERS = ["aiGateway", "nexoraCore.plan", "runWithQualityGate"];
const CREDIT_MARKERS = ["credit-engine/engine.server", "reserveCredits", "withCredits"];

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(entry)) out.push(full);
  }
  return out;
}

const files = [...walk("src/lib"), ...walk("src/routes/api")].filter(
  (f) => f.endsWith(".functions.ts") || f.startsWith("src/routes/api"),
);

const offenders: string[] = [];
for (const file of files) {
  const src = readFileSync(file, "utf8");
  const usesAi = AI_MARKERS.some((m) => src.includes(m));
  if (!usesAi) continue;
  const usesCredits = CREDIT_MARKERS.some((m) => src.includes(m));
  if (!usesCredits && !FREE_BY_DESIGN.has(file.replace(/\\/g, "/"))) offenders.push(file);
}

if (offenders.length) {
  console.error("❌ Rotas de IA sem Credit Engine:");
  for (const o of offenders) console.error("  - " + o);
  process.exit(1);
}
console.log(`✅ Nenhum bypass: ${files.length} arquivos verificados, todos os fluxos de IA passam pelo Credit Engine.`);
