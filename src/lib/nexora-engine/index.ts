/**
 * NEXORA GENERATIVE ENGINE V1 — barrel público (camadas puras).
 * O orquestrador (`orchestrator.server.ts`) e a memória (`memory.server.ts`)
 * são server-only e não entram aqui.
 */
export * from "./types";
export { fnv1a, rngFrom, pickBySeed, shuffleBySeed, jaccard } from "./seed";
export { buildBriefing } from "./briefing";
export { buildStrategy } from "./strategy";
export { buildCopyBrief, auditCopyBrief, copyBriefIssues } from "./copy-brief";
export { buildArchitecture } from "./architecture";
export { generateDesignSystem, designSystemCss } from "./design-system";
export {
  dedupeSemantics,
  fingerprintTokens,
  fingerprintHash,
  maxSimilarity,
  recomposeSeed,
  SIMILARITY_LIMIT,
  enforceVariantRhythm,
  type PriorSignature,
} from "./diversity";
export { planAssets, assetSignature } from "./assets";
export { composeSite, VARIANTS } from "./composition";
export { auditCompleteness, applyCompleteness, type CompletenessDecision } from "./completeness";
export { renderSite } from "./builder";
export { auditRendered } from "./visual-qa";
export { buildWithRepair, type RepairLog } from "./repair";
export { scoreRun } from "./score";
export { buildEngineDirective } from "./directive";
export {
  readBlock,
  parseServiceFacts,
  parseHours,
  parseAddress,
  parseTeam,
  parseTestimonials,
  parseProcess,
  waDigits,
  prettyPhone,
} from "./facts";
export {
  parsePromptSections,
  parseMenuCategories,
  parsePeople,
  parseReservations,
  parseExplicitCtas,
  parseNavigation,
  parseGalleryRequests,
  parseInteractionRules,
} from "./facts-rich";
export {
  validateText,
  isPublishable,
  sanitizeText,
  auditHtmlLeaks,
  type TextIssue,
} from "./sanitizer";
export { buildCtaPlan, contextualHref, contextualLabel, type CtaPlan } from "./cta";
export { buildFaq } from "./faq";
export {
  requiredFacts,
  factPresent,
  auditFactIntegrity,
  auditContractIntegrity,
} from "./integrity";
export { buildContentContract } from "./content-contract";
export { buildSectionContracts, applySectionContracts } from "./section-contract";
export { auditCrossSections, applyCrossSections } from "./cross-section";
export { runContentGates } from "./content-qa";
export {
  extractArtDirection,
  applyArtDirection,
  artDirectionCss,
  artDirectionDirective,
  type ArtDirection,
} from "./art-direction";
export {
  buildMobilePlan,
  mobileCompositionCss,
  mobileStickyCtaHtml,
  mobileDirective,
  type MobilePlan,
} from "./mobile-composition";
export {
  buildCanonicalBrief,
  canonicalBriefDirective,
  logCanonicalBrief,
  type CanonicalBrief,
} from "./canonical-brief";
export {
  auditIntentFidelity,
  repairIntentFidelity,
  enforceIntentFidelity,
  type FidelityReport,
  type FidelityIssue,
} from "./intent-fidelity";
export {
  SECTION_TYPES,
  SECTION_CAPABILITY,
  isSectionType,
  resolveSectionType,
  type SectionType,
} from "./catalog";
export {
  beginEngineDiagnostics,
  recordEngineError,
  engineErrors,
  engineErrorSummary,
  type EngineErrorRecord,
  type EngineStage,
} from "./errors";
export {
  detectInventedFacts,
  stripInventedFacts,
  type InventedFactReport,
  type InventedFact,
} from "./invented-facts";
export {
  detectConflicts,
  conflictDirective,
  CONFLICT_PRIORITY,
  type ConflictReport,
  type SiteConflict,
} from "./conflicts";
export { interactionCss, interactionScript, mapEmbed, type InteractionNeeds } from "./interactions";
export {
  traceRequirementEvidence,
  evidenceLogLine,
  brokenAnchors,
  type RequirementEvidence,
  type RequirementEvidenceReport,
  type FunctionalRequirementCode,
} from "./requirement-evidence";
export {
  runDeliveryGate,
  type DeliveryDecision,
  type DeliveryGateResult,
} from "./delivery-gate";
