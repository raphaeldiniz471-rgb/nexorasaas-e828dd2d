import { describe, it } from "bun:test";
import { buildSiteMasterAnswers } from "../site-auto-master";
import { buildMasterDocumentFromAnswers, auditMasterDocument } from "../master-document.server";
describe("dbg", () => { it("dbg", () => {
  const a = buildSiteMasterAnswers("Crie um site institucional para a clínica OdontoVida em Curitiba");
  const doc = buildMasterDocumentFromAnswers(a);
  console.log("ANSWERS_PROMPT", JSON.stringify(a.sourcePrompt), "META", JSON.stringify(doc.meta));
  console.log("ISSUES", JSON.stringify(auditMasterDocument(doc).issues));
}); });
