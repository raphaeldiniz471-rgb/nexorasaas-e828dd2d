/**
 * NEXORA — PROMPT INTELLIGENCE LAYER V40.
 *
 * V40 (interpretação) → contexto semântico → V39 (anti-repetição) →
 * composição → contextual copy → design → validação.
 */
export * from "./types";
export { interpretUserPrompt, validateBeforeGeneration, buildSafeSummary } from "./semantic-interpreter";
export { buildSemanticDirective } from "./context-directive";
