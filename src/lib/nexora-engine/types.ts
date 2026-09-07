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
  differentials: string[];
  tone: string;
  positioning: "economy" | "standard" | "premium" | "luxury";
  desiredAction: string;
  contacts: { whatsapp?: string; phone?: string; email?: string; instagram?: string };
  address: string | null;
  hours: string | null;
  links: string[];
  constraints: string[];
  visualPreferences: string[];
  references: string[];
  userIntent: string;
  factsProvided: Fact[];
  factsInferred: Fact[];
  factsMissing: string[];
  specificity: number;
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
  contentNeeds: Record<string, string[]>;
};

export type ConversionRole = "attention" | "interest" | "value" | "trust" | "proof" | "objection" | "action" | "utility";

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
  button: { style: "solid" | "outline" | "ghost" | "gradient"; radius: string; paddingY: string; paddingX: string; weight: number; uppercase: boolean };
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
  stages: Array<{ stage: string; ms: number; ok: boolean }>;
};
