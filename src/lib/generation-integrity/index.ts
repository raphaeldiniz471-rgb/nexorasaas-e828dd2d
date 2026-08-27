/**
 * NEXORA — GENERATION INTEGRITY (camada final consolidada).
 *
 * USER PROMPT → V40 → V40.1 → V40.2 → V39 → GENERATION →
 * PROVENANCE VALIDATION → V41 → LOCAL RECOMPOSE → FINAL INTEGRITY GATE → APPROVED
 */
export * from "./types";
export { extractFragments, factualFragments, instructionFragments, hasFactualSignal } from "./fragments";
export {
  buildProvenanceLedger,
  classifySessionContext,
  derivedCopyUnit,
  hasEvidence,
  makeUnit,
  resolveProvenance,
} from "./provenance";
export { isSparseBriefing, filterIllustrativeViolations } from "./illustrative-mode";
export { auditUnknownFacts, auditInternalMetadata } from "./unknown-facts";
export { localRecompose, needsGlobalRecompose, type LocalFix } from "./local-recompose";
export { evaluateGenerationIntegrity, computeIntegrityScores } from "./integrity-gate";
