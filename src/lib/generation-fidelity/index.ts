/**
 * NEXORA — GENERATION FIDELITY LAYER V41.
 *
 * V40 entende · V39 diferencia/compõe · o gerador cria livremente ·
 * V41 verifica se o gerador respeitou o entendimento.
 *
 * generated ≠ approved · generated + fidelity_pass = approved
 */
export * from "./types";
export { auditGenerationFidelity } from "./auditor";
export { fidelityRecomposeDirective, applySafeFallback } from "./recompose";
export { buildReport, computeScores, worstSeverity } from "./score";
export {
  auditIdentity,
  auditFacts,
  auditTestimonials,
  auditSections,
  auditIntent,
  auditVisual,
  auditCopy,
  auditStructureAndMetadata,
  auditConstraints,
  auditBusinessCoherence,
} from "./auditors";
export { auditSemanticLeakage } from "./leakage-auditor";
export { auditFirewallLeakage } from "./firewall-leakage-auditor";
