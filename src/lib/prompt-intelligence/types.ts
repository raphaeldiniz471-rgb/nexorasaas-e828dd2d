/**
 * NEXORA — PROMPT INTELLIGENCE LAYER V40 (contratos).
 *
 * Camada semântica ACIMA do V39_ANTI_REPETITION:
 *   Prompt → Prompt Intelligence → Contexto semântico → V39 → Composição
 *   → Contextual Copy → Design → Validação.
 *
 * Regras invioláveis:
 *  - identidade ≠ instrução; fato ≠ intenção; intenção ≠ preferência;
 *    preferência ≠ restrição; inferência ≠ fato; componente ≠ conteúdo;
 *  - ausência de informação NUNCA autoriza invenção.
 */

/** Origem semântica de cada leitura. */
export type Provenance =
  | "explicit"
  | "strongly_inferred"
  | "weakly_inferred"
  | "unknown";

/** Valor interpretado com confiança e evidência real do prompt. */
export type SemanticValue<T> = {
  value: T | null;
  confidence: number; // 0..1
  source: Provenance;
  /** Trecho literal do prompt que sustenta a leitura (nunca inventado). */
  quote?: string;
};

export type PromptKind =
  | "creation"
  | "modification"
  | "expansion"
  | "correction"
  | "identity"
  | "content"
  | "visual"
  | "functional";

export type UserFact = {
  key: string;
  value: string;
  confidence: number;
  source: Provenance;
  quote: string;
};

export type UserIntentItem = {
  /** ação normalizada: create_site | sell | leads | booking | showcase | catalog | contact | reposition | aesthetic */
  action: string;
  quote: string;
  priority: "max" | "high" | "medium" | "low";
};

export type UserPreference = {
  /** style | color | reference | mood | sophistication | motion | layout */
  kind: string;
  value: string;
  quote: string;
};

export type UserConstraintV40 = {
  kind: "forbid" | "require";
  target: string;
  quote: string;
};

export type Inference = {
  key: string;
  value: string;
  confidence: number;
  basis: string;
};

export type MissingKey =
  | "address"
  | "phone"
  | "email"
  | "pricing"
  | "reviews"
  | "testimonials"
  | "opening_hours"
  | "team"
  | "stats"
  | "cases"
  | "certifications"
  | "social";

export type ProvidedTestimonial = {
  author: string | null;
  content: string;
  source: "user_provided";
};

export type SectionDecision = {
  section: string;
  /** capacidade do sistema de renderizar (sempre true — componente existe). */
  componentCapable: true;
  /** existe conteúdo real para preencher? */
  contentAvailable: boolean;
  decision: "render" | "adapt" | "remove";
  reason: string;
};

export type ValidationAnswer = { question: string; answer: string; known: boolean };

export type SemanticContext = {
  version: "V40";
  sourcePrompt: string;
  promptKinds: PromptKind[];
  hybrid: boolean;

  brand: SemanticValue<string>;
  business: SemanticValue<string>;
  niche: SemanticValue<string>;
  location: SemanticValue<string>;
  audience: SemanticValue<string>;
  positioning: SemanticValue<string>;
  tone: SemanticValue<string>;
  valueProposition: SemanticValue<string>;
  conversionGoal: SemanticValue<string>;

  services: string[];
  products: string[];
  features: string[];
  differentials: string[];
  contact: { phone: string | null; email: string | null; whatsapp: string | null; social: string[] };

  facts: UserFact[];
  intent: UserIntentItem[];
  preferences: UserPreference[];
  constraints: UserConstraintV40[];
  inferences: Inference[];

  socialProof: {
    testimonials: ProvidedTestimonial[];
    numbers: string[];
    prices: string[];
    offers: string[];
    available: boolean;
  };

  visualDirection: { styles: string[]; colors: string[]; references: string[]; mood: string[] };

  missingInformation: Record<string, "unknown">;
  neverInvent: string[];

  sections: SectionDecision[];
  validation: ValidationAnswer[];

  /**
   * Prompt simples, sem nenhum fato verificável fornecido: o site é povoado
   * com dados fictícios de demonstração em vez de ficar vazio.
   */
  demoContent: boolean;
  /** 0..1 — completude factual do briefing. */
  completeness: number;
  /** Resumo seguro (sem raciocínio interno) para exibição opcional. */
  safeSummary: string;
};
