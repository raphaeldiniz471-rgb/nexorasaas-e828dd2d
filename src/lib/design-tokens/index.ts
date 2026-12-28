/**
 * NEXORA — PROJECT DESIGN INTELLIGENCE ENGINE V1 (barrel).
 *
 * PROMPT → INTENT → CREATIVE DIRECTOR → PROJECT DESIGN TOKENS →
 * ARCHITECTURE DIRECTOR → BLUEPRINT → RENDERER → CSS/DOM.
 */
export * from "./types";
export {
  buildProjectDesignTokens,
  legacyDesignTokens,
  tokensFromVisualPlan,
  tokensToCssVariables,
  tokensToProjectCss,
  visualFingerprint,
  visualFingerprintTokens,
  visualDistance,
  sectionPaddingFor,
  imageRatioForRole,
  type BuildTokensInput,
} from "./project-design-tokens";
export { auditDesignTokenFidelity, type TokenFidelityReport, type TokenViolation } from "./design-token-fidelity-gate";
