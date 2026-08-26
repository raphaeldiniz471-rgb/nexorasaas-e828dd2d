/**
 * NEXORA V40.2 — GENERATION INPUT FIREWALL.
 * Somente dados semanticamente autorizados chegam ao gerador.
 */
export * from "./types";
export { buildGenerationInput, buildFirewallDirective, redactRawPromptForGeneration, canDerive, isPublishable, brandTokenSet } from "./firewall";
export { buildBrandEntity, isBrandFragment, stripBrandFragments, brandIntegrityOk } from "./brand-entity";
export {
  INSTRUCTION_COPY_PATTERNS,
  TEMPLATE_COPY_PATTERNS,
  GENERIC_COPY_PATTERNS,
  CONTAMINATED_LABELS,
  isContaminatedLabel,
  matchesAny,
} from "./patterns";
