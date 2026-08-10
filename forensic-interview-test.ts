import { buildMasterDocumentFromAnswers } from "./src/lib/master-document.server";
import { buildSiteMasterAnswers } from "./src/lib/site-auto-master.server";

const informalPrompt = "quero um app de academia com alunos, treinos e que aceite pagamento via pix. o nome é NEXUS FITNESS e as cores devem ser preto e neon.";
console.log("--- TESTANDO EXTRAÇÃO DE REQUISITOS (Linguagem Informal) ---");
const answers = buildSiteMasterAnswers(informalPrompt);
const md = buildMasterDocumentFromAnswers(answers);

console.log("PROMPT:", informalPrompt);
console.log("NOME EXTRAÍDO:", md.identity.name);
console.log("MÓDULOS:", md.features.modules);
console.log("NICHE:", md.identity.niche);
console.log("CORES (Answers):", (answers as any).palette || 'não mapeado');

if (md.identity.name === "NEXUS FITNESS" && md.features.modules.length > 0) {
  console.log("INTERVIEW_EXTRACTION = SUCCESS");
} else {
  console.log("INTERVIEW_EXTRACTION = PARTIAL");
}
