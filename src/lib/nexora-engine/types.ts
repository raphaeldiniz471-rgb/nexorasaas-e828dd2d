/**
 * NEXORA GENERATIVE EXPERIENCE ENGINE (NGE) — contratos de todas as etapas.
 *
 * UNDERSTAND → STRATEGIZE → WRITE → ARCHITECT → ART DIRECT → COMPOSE
 * → BUILD → RENDER → AUDIT → REPAIR → DELIVER
 *
 * Cada etapa tem entrada, saída e responsabilidade própria. Nenhuma etapa
 * reinterpreta o prompt bruto depois do Briefing Intelligence.
 */

export type FactOrigin = "provided" | "inferred" | "missing";

export type Fact = {
  key: string;
  value: string;
  origin: FactOrigin;
  evidence?: string;
};

/** Serviço como DADO ESTRUTURADO — nunca como copy livre. */
export type ServiceFact = {
  name: string;
  price: string | null;
  priceValue: number | null;
  description: string | null;
  raw: string;
};

export type MenuItemFact = {
  name: string;
  description: string | null;
  price: string | null;
  category: string | null;
  raw: string;
};
export type MenuCategoryFact = { name: string; items: MenuItemFact[] };
export type PersonFact = {
  name: string;
  role: string | null;
  quote: string | null;
  imageRequest: string | null;
};
export type ReservationFact = { label: string; schedule: string; raw: string };
export type ExplicitCtaFact = {
  label: string;
  message: string | null;
  target: "whatsapp" | "phone" | "email" | "link" | "anchor" | null;
  scope: string | null;
};
export type NavLinkFact = { label: string; href: string };
export type PromptSectionFact = { key: string; title: string; lines: string[]; order: number };
export type InteractionRule = {
  trigger: string;
  behavior: string;
  viewport: "desktop" | "mobile" | "all";
};

export type TestimonialFact = { quote: string; author: string };

export type SectionCopy = {
  title: string;
  lead: string;
  closing: string;
};

export type Briefing = {
  version: "NGE_BRIEFING_V1";
  rawPrompt: string;
  businessName: string | null;
  niche: string;
  subniche: string | null;
  location: string | null;
  audience: string | null;
  goal: string | null;
  commercialGoal: string | null;
  offer: string | null;
  products: string[];
  services: string[];
  serviceFacts: ServiceFact[];
  differentials: string[];
  processSteps: string[];
  team: string[];
  testimonials: TestimonialFact[];
  tone: string;
  positioning: "economy" | "standard" | "premium" | "luxury";
  desiredAction: string;
  contacts: { whatsapp?: string; phone?: string; email?: string; instagram?: string };
  address: string | null;
  addressLines: string[];
  hours: string | null;
  hoursLines: string[];
  links: string[];
  constraints: string[];
  visualPreferences: string[];
  references: string[];
  userIntent: string;
  factsProvided: Fact[];
  factsInferred: Fact[];
  factsMissing: string[];
  specificity: number;
  /** Estruturas ricas extraídas literalmente de prompts extensos. */
  menuCategories?: MenuCategoryFact[];
  people?: PersonFact[];
  reservations?: ReservationFact[];
  explicitCtas?: ExplicitCtaFact[];
  navigation?: NavLinkFact[];
  promptSections?: PromptSectionFact[];
  galleryRequests?: string[];
  interactionRules?: InteractionRule[];
};

export type Strategy = {
  version: "NGE_STRATEGY_V1";
  primaryGoal: string;
  secondaryGoal: string;
  audience: string;
  valueProposition: string;
  mainArgument: string;
  benefits: string[];
  objections: string[];
  proofsNeeded: string[];
  trustLevel: "low" | "medium" | "high";
  ctaPrimary: string;
  ctaSecondary: string;
  journey: string[];
  informationPriority: string[];
  whyTheyAct: string;
};

export type CopyBrief = {
  version: "NGE_COPY_V1";
  concept: string;
  headline: string;
  subheadline: string;
  hooks: string[];
  benefits: Array<{ h: string; p: string }>;
  arguments: string[];
  differentials: string[];
  proof: string[];
  objections: Array<{ q: string; a: string }>;
  ctaPrimary: string;
  ctaSecondary: string;
  microcopy: Record<string, string>;
  sectionTitles: Record<string, string>;
  /** Narrativa contextual de cada área: abertura, conteúdo e ponte. */
  sectionCopy: Record<string, SectionCopy>;
  contentNeeds: Record<string, string[]>;
};

export type ConversionRole =
  | "attention"
  | "interest"
  | "value"
  | "trust"
  | "proof"
  | "objection"
  | "action"
  | "utility";

export type SectionPlan = {
  id: string;
  type: string;
  purpose: string;
  reason: string;
  content_requirements: string[];
  conversion_role: ConversionRole;
  visual_role: string;
  priority: number;
  density: "low" | "medium" | "high";
};

export type PagePlan = {
  slug: string;
  name: string;
  purpose: string;
  sections: SectionPlan[];
};

export type ArchitecturePlan = {
  version: "NGE_ARCHITECTURE_V1";
  experienceType: "LANDING_PAGE" | "SITE_MULTIPAGE";
  reason: string;
  pages: PagePlan[];
  navigation: string[];
};

export type DesignSystem = {
  version: "NGE_DESIGN_V1";
  mode: "light" | "dark";
  color: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    surface: string;
    surfaceAlt: string;
    text: string;
    mutedText: string;
    border: string;
    onPrimary: string;
    heading?: string;
  };
  typography: {
    display: string;
    body: string;
    headingScale: string[];
    bodyScale: string[];
    headingWeight: number;
    letterSpacing: string;
    lineHeight: string;
  };
  spacing: { unit: number; scale: string[]; sectionY: string; blockGap: string };
  container: { max: string; gutter: string };
  radius: { sm: string; md: string; lg: string; pill: string };
  shadow: { sm: string; md: string; lg: string };
  button: {
    style: "solid" | "outline" | "ghost" | "gradient";
    radius: string;
    paddingY: string;
    paddingX: string;
    weight: number;
    uppercase: boolean;
  };
  card: { style: "flat" | "bordered" | "elevated" | "glass"; padding: string; radius: string };
  imageTreatment: { ratio: string; radius: string; filter: string; overlay: string };
  rhythm: string[];
  density: "compact" | "balanced" | "spacious";
  hierarchy: "editorial" | "impact" | "systematic";
  motion: { profile: "none" | "subtle" | "expressive"; duration: string; easing: string };
  grid: { columns: number; strategy: "grid" | "asymmetric" | "bento" | "editorial" };
  fingerprint: string;
};

export type ComponentNode = {
  id: string;
  type: string;
  variant: string;
  purpose: string;
  content: Record<string, unknown>;
  data: Array<Record<string, string>>;
  style: Record<string, string>;
  responsive: { mobile: string; tablet: string; desktop: string };
  visualIntent: string;
  richData?: Record<string, unknown[]>;
};

export type SectionNode = {
  id: string;
  type: string;
  purpose: string;
  reason: string;
  conversionRole: ConversionRole;
  visualRole: string;
  variant: string;
  density: "low" | "medium" | "high";
  components: ComponentNode[];
  media: string[];
};

export type PageTree = {
  slug: string;
  name: string;
  purpose: string;
  sections: SectionNode[];
};

export type CompositionTree = {
  version: "NGE_COMPOSITION_V1";
  pages: PageTree[];
  variantsUsed: string[];
};

export type AssetPlan = {
  version: "NGE_ASSETS_V1";
  bySection: Record<string, string[]>;
  pool: string[];
  duplicatesRemoved: number;
  source: "user" | "search" | "mixed" | "none";
};

export type QAIssue = {
  code: string;
  severity: "critical" | "warning" | "info";
  message: string;
  viewport: "desktop" | "tablet" | "mobile" | "all";
  sectionId?: string;
  fix?: string;
};

export type QAReport = {
  version: "NGE_QA_V1";
  ok: boolean;
  issues: QAIssue[];
  viewportsChecked: string[];
  metrics: Record<string, number>;
};

export type QualityScore = {
  visual: number;
  ux: number;
  copy: number;
  structural: number;
  responsive: number;
  conversion: number;
  originality: number;
  completeness: number;
  technical: number;
  total: number;
};

export type EngineFingerprint = {
  hash: string;
  tokens: string[];
  similarity: number;
  recomposeAttempts: number;
};

export type EngineRun = {
  version: "NEXORA_GENERATIVE_ENGINE_V1";
  projectId: string;
  /** Pedido original íntegro — fonte de verdade absoluta durante todo o pipeline. */
  originalUserPrompt: string;
  preservation?: import("./content-preservation").PreservationReport;
  briefing: Briefing;
  strategy: Strategy;
  copy: CopyBrief;
  architecture: ArchitecturePlan;
  design: DesignSystem;
  assets: AssetPlan;
  composition: CompositionTree;
  html: string;
  qa: QAReport;
  score: QualityScore;
  fingerprint: EngineFingerprint;
  repairs: Array<{ code: string; reason: string; action: string }>;
  directive: string;
  contract?: WebsiteContentContract;
  contentGates?: ContentGateReport;
  integrity?: Array<{
    fact: string;
    expected: string;
    stage: string;
    severity: "critical" | "warning";
  }>;
  stages: Array<{ stage: string; ms: number; ok: boolean }>;
  /** Grafo de requisitos do cliente (autoridade central de fidelidade). */
  requirementGraph?: import("./requirement-graph").RequirementGraph;
  /** Auditoria pós-geração: requisitos do cliente × site entregue. */
  fidelityAudit?: ReturnType<
    typeof import("./requirement-graph").auditGeneratedSiteAgainstSourceOfTruth
  >;
  /** Especificação verificável derivada do pedido (REQ-001, REQ-002 …). */
  specification?: import("./specification").SiteSpecification;
  /** Rastreio REQUISITO → ONDE FOI IMPLEMENTADO + Fidelity Score. */
  specTrace?: import("./specification").SpecTrace;
  /** IDs de requisitos reinjetados pela autocorreção. */
  specRepairs?: string[];
  /** Direção de arte extraída do pedido (com as consequências aplicadas). */
  artDirection?: import("./art-direction").ArtDirection;
  /** Composição própria do celular (ordem, colapsos, CTA fixo). */
  mobilePlan?: import("./mobile-composition").MobilePlan;
  /** Briefing canônico (pedido integral + representação estruturada). */
  canonicalBrief?: import("./canonical-brief").CanonicalBrief;
  /** Validação de INTENÇÃO (anti fake compliance) + reparos aplicados. */
  intentFidelity?: import("./intent-fidelity").FidelityReport;
  intentRepairs?: string[];
  /** Afirmações do site sem origem no pedido (antialucinação de fato). */
  inventedFacts?: import("./invented-facts").InventedFactReport;
  /** Conflitos do pedido, decisões tomadas e motivo. */
  conflicts?: import("./conflicts").ConflictReport;
  /** Evidência verificável por requisito funcional (implementado/funcional/responsivo). */
  evidence?: import("./requirement-evidence").RequirementEvidenceReport;
  /** Decisão final do portão de entrega (APPROVED/REPAIR/BLOCKED). */
  delivery?: import("./delivery-gate").DeliveryGateResult;
  /** Erros estruturados do motor (estágio, causa, recuperação). */
  errors?: import("./errors").EngineErrorRecord[];
  /** Diagnóstico do pipeline utilizado (sem dados sensíveis). */
  diagnostics?: {
    pipelineUsed: string;
    promptVersion: string;
    sourceOfTruthVersion: string;
    requirementsVersion: string;
    architectureVersion: string;
    postProcessingVersion: string;
  };
};

/** ─────────────── WEBSITE CONTENT CONTRACT ───────────────
 * Fonte oficial de conteúdo do site. Nenhuma etapa posterior reinterpreta
 * o pedido bruto: tudo o que importa está aqui, estruturado.
 */
export type SectionContentContract = {
  sectionId: string;
  type: string;
  purpose: string;
  title: string;
  supportingText: string;
  contentItems: Array<Record<string, string>>;
  sourceFacts: string[];
  conversionRole: ConversionRole;
  requiredData: string[];
  fallbackStrategy: "omit" | "neutral" | "ask";
  status: "OK" | "REGENERATE" | "RESTRUCTURE" | "REMOVE";
  issues: Array<{ code: string; text: string; reason: string }>;
  richKind?: "menu" | "people" | "reservations" | "map" | "navigation" | "gallery";
};

export type WebsiteContentContract = {
  version: "NGE_CONTENT_CONTRACT_V1";
  businessFacts: {
    businessName: string | null;
    category: string;
    audience: string | null;
    services: ServiceFact[];
    prices: Array<{ service: string; price: string }>;
    address: string[];
    openingHours: string[];
    whatsapp: string | null;
    phone: string | null;
    email: string | null;
    instagram: string | null;
    differentiators: string[];
    process: string[];
    team: string[];
    testimonials: TestimonialFact[];
    location: string | null;
    otherVerifiedFacts: Fact[];
    menuCategories?: MenuCategoryFact[];
    people?: PersonFact[];
    reservations?: ReservationFact[];
    explicitCtas?: ExplicitCtaFact[];
    navigation?: NavLinkFact[];
    promptSections?: PromptSectionFact[];
    galleryRequests?: string[];
    interactionRules?: InteractionRule[];
  };
  strategicInsights: {
    positioning: string;
    primaryGoal: string;
    customerPain: string[];
    desiredOutcome: string;
    valueProposition: string;
    conversionStrategy: string;
  };
  copyContent: {
    hero: { headline: string; subheadline: string; eyebrow: string };
    sections: Record<string, string>;
    sectionCopy: Record<string, SectionCopy>;
    serviceDescriptions: Record<string, string>;
    benefits: Array<{ h: string; p: string }>;
    faq: Array<{ q: string; a: string; source: string }>;
    ctas: { primary: string; secondary: string };
    microcopy: Record<string, string>;
  };
  contentRequirements: Record<string, string[]>;
  missingInformation: string[];
  prohibitedClaims: string[];
  sectionContent: Record<string, SectionContentContract>;
  ctaDestinations: {
    channel: string;
    base: string;
    primary: { label: string; href: string };
    secondary: { label: string; href: string };
    allowedSections: string[];
    displayContact: string | null;
  };
  assets: { bySection: Record<string, string[]>; pool: string[] };
  designIntent: { mode: string; hierarchy: string; density: string; fingerprint: string };
  openQuestions: Array<{ field: string; question: string; options: string[] }>;
};

export type ContentGateReport = {
  version: "NGE_CONTENT_GATE_V1";
  ok: boolean;
  gates: Record<string, { ok: boolean; issues: string[] }>;
};
