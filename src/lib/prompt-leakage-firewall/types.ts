/**
 * NEXORA — PROMPT LEAKAGE FIREWALL (camada GLOBAL e permanente).
 *
 * Separação estrutural de contexto:
 *   SYSTEM · BUILDER  →  nunca atravessam para  →  CONTENT · RENDER DATA
 *
 * A proteção é universal: independe de nicho, idioma, template, modelo de IA,
 * quantidade de páginas ou tipo de componente. Qualquer novo componente,
 * página ou fluxo herda a proteção automaticamente, porque o gate roda sobre
 * o CONTEÚDO final (HTML ou árvore JSON), não sobre um formato específico.
 */

/** Origem de cada fragmento de conteúdo. */
export type ContentProvenance =
  | "user_content"
  | "generated_content"
  | "derived_content"
  | "system_instruction"
  | "builder_instruction";

/** Proveniências que JAMAIS podem ser renderizadas. */
export const NEVER_RENDER: ContentProvenance[] = ["system_instruction", "builder_instruction"];

export type LeakageSignal =
  | "GENERATION_IMPERATIVE"
  | "META_LANGUAGE"
  | "SELF_REFERENCE"
  | "PROCESS_REFERENCE"
  | "REQUIREMENT_LANGUAGE"
  | "INTERNAL_SIMILARITY"
  | "RECOMPOSED_INSTRUCTION";

export type LeakageClassification = "clean" | "suspicious" | "leak";

export type LeakageFinding = {
  /** caminho do fragmento: seção/componente/campo */
  path: string;
  /** tag ou campo onde o texto apareceu */
  field: string;
  text: string;
  classification: LeakageClassification;
  provenance: ContentProvenance;
  leakageScore: number; // 0..1
  signals: LeakageSignal[];
  action: "kept" | "regenerated" | "removed";
  /** conteúdo que substituiu o fragmento contaminado (regeneração local) */
  replacement?: string;
};

export type FirewallMetrics = {
  generations: number;
  fragmentsAnalyzed: number;
  leaksDetected: number;
  leaksBlocked: number;
  regenerations: number;
  failuresAfterRegeneration: number;
  falsePositivesReported: number;
  validationTimeMs: number;
};

export type FirewallReport = {
  version: "PLF-V1";
  generationId: string;
  projectId?: string | null;
  pageId?: string | null;
  passed: boolean;
  blocked: boolean;
  fragmentsAnalyzed: number;
  findings: LeakageFinding[];
  durationMs: number;
};

export type FirewallOptions = {
  generationId?: string;
  projectId?: string | null;
  pageId?: string | null;
  /** Instruções internas (SYSTEM + BUILDER) usadas nesta geração. */
  internalInstructions?: string[];
  /** Pedido bruto do usuário — instruções dele também não viram copy. */
  rawPrompt?: string;
  /** Frases legítimas fornecidas pelo usuário e autorizadas como conteúdo. */
  allowedLiterals?: string[];
};
