/**
 * NEXORA — VISUAL ARCHITECTURE ENGINE (barrel).
 *
 * Referência = conhecimento de arquitetura. Nunca template, nunca clonagem.
 */
export * from "./types";
export { ARCHITECTURE_PRINCIPLES, PURPOSE_LIBRARY } from "./principles";
export { NARRATIVES, DEFAULT_NARRATIVE, CTA_BY_STRATEGY, resolveNarrative, type NicheNarrative } from "./niche-narratives";
export { applyVisualRhythm, rhythmSignature } from "./rhythm";
export { validateArchitecture, type ValidationInput } from "./validator";
export { buildPageArchitecture, type ArchitectureInput } from "./page-architecture";
export { architectureDirective } from "./architecture-directive";
