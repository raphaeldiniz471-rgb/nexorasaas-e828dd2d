/**
 * NEXORA V40.1 — SEMANTIC CONTEXT SANITIZER.
 * INPUT DO USUÁRIO ≠ METADADOS INTERNOS ≠ CONTEÚDO PUBLICÁVEL.
 */
export * from "./types";
export { sanitizeSemanticContext, buildSanitizedDirective } from "./sanitizer";
export { classifyFragment, extractDesiredFeeling, isPublishableType, unit } from "./classifier";
export { validateBrandName, isContaminatedBrand } from "./brand-validation";
export {
  isUiLabel,
  isInternalField,
  looksLikeInstruction,
  normalize as normalizeSemantic,
  UI_LABELS,
  INTERNAL_FIELDS,
} from "./patterns";
