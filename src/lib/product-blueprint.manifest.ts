/**
 * SAAS BLUEPRINT MANIFEST — fonte ESTRATÉGICA entre negócio e interface.
 *
 * Produzido pelo Product Reasoning Engine a partir do Documento Mestre e
 * consumido pelo UI Composer. Nenhuma decisão entra aqui sem `why` +
 * `evidence` (referência textual ao Documento Mestre).
 */

/** Decisão justificada: o quê, por quê e com base em qual evidência do MD. */
export type ProductDecision<T = string> = {
  /** Decisão tomada (nome do módulo, persona, fluxo, princípio…). */
  decision: T;
  /** Motivo funcional da decisão. */
  why: string;
  /** Referências do Documento Mestre que comprovam a necessidade. */
  evidence: string[];
};

export type ProductPersona = ProductDecision & {
  /** Perfis/cargos associados a essa persona. */
  roles: string[];
  /** Dores atendidas. */
  pains: string[];
};

export type ProductModuleDecision = ProductDecision & {
  /** Identificador estável do módulo (slug). */
  module: string;
  /** Perfis que usam o módulo — módulo sem usuário é inválido. */
  users: string[];
  /** Dor real que o módulo resolve — módulo sem dor é inválido. */
  pain: string;
};

export type ProductFlow = ProductDecision & {
  /** Etapas ordenadas do fluxo crítico. */
  steps: string[];
  /** Perfil responsável pelo fluxo. */
  actor: string;
};

export type ReasoningEntry = {
  stage: string;
  decision: string;
  why: string;
  evidence: string[];
};

export type ProductBlueprintManifest = {
  businessGoal: ProductDecision;
  targetAudience: ProductDecision;
  personas: ProductPersona[];
  userRoles: ProductDecision[];
  coreProblems: ProductDecision[];
  essentialModules: ProductModuleDecision[];
  criticalFlows: ProductFlow[];
  uxPrinciples: ProductDecision[];
  forbiddenPatterns: ProductDecision[];
  reasoningHistory: ReasoningEntry[];
  /** Metadados de origem. */
  source: "master_document";
  generatedAt: string;
};

export type ProductBlueprintAudit = {
  ok: boolean;
  errors: string[];
  warnings: string[];
  checks: Record<string, boolean>;
};

/** Bloco de UI só é aceito quando tem propósito + evidência. */
export function isJustified(v: { why?: string; evidence?: unknown[] } | null | undefined): boolean {
  return !!v && typeof v.why === "string" && v.why.trim().length > 0
    && Array.isArray(v.evidence) && v.evidence.length > 0;
}

/** Slug estável para comparar módulos entre manifests. */
export function moduleSlug(name: string): string {
  return (name || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
