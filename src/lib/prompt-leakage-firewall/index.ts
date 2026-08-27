/**
 * NEXORA — PROMPT LEAKAGE FIREWALL (global, permanente, universal).
 * Nenhum prompt, instrução do sistema, regra do Builder ou metaconteúdo
 * pode virar conteúdo visível em qualquer site gerado.
 */
export * from "./types";
export { classifyContentFragment, isLeakedInstruction, semanticSimilarity } from "./detector";
export { runPromptLeakageFirewall, sanitizeContentTree, regenerateFragment } from "./firewall";
export { guardRenderText, guardRenderData, isRenderableProvenance } from "./renderer-guard";
export { getFirewallMetrics, resetFirewallMetrics, reportFalsePositive } from "./metrics";
export { INTERNAL_INSTRUCTION_CORPUS, buildInternalCorpus } from "./corpus";
