/**
 * NEXORA — CREATIVE BLUEPRINT (contrato oficial).
 *
 * Fonte ÚNICA de verdade de toda decisão criativa de um projeto.
 * Nenhum motor gera design diretamente: todos escrevem aqui, o Creative Brain
 * congela o resultado e o UI Composer apenas EXECUTA o que está escrito.
 *
 * Este módulo é puro (sem I/O) e pode ser importado no cliente e no servidor.
 */
import type { Architecture } from "./design-architecture-engine";
import { architectureTokens } from "./design-architecture-engine";
import { canonicalJsonStringify } from "./canonical-json";

// ────────────────────────────────────────────────────────────────────────
// Contrato
// ────────────────────────────────────────────────────────────────────────

export type CreativeIdentity = {
  brand: string;
  personality: string[];
  positioning: string;
  emotionalTone: string;
  language: string;
};

export type CreativeBranding = {
  artDirection: string;
  style: string;
  references: string[];
  feeling: string;
  maturity: "startup" | "scaleup" | "enterprise";
};

export type CreativeDesignSystem = {
  architectureId: string;
  architecture: Architecture | null;
  tokens: Record<string, string> | null;
  colors: { palette: string; primary: string; surface: string; accent: string };
  typography: { family: string; scale: string; headingWeight: string };
  spacing: { rhythm: string; sectionGap: string; density: string };
  radius: string;
  shadows: string;
  grid: string;
  motion: string;
  responsiveness: { breakpoints: string[]; strategy: string; recomposition?: boolean };
};

export type CreativeLandingBlock = {
  kind: string;
  title: string;
  why: string;
  evidence: Array<{ field: string; value: string }>;
  items?: string[];
};

export type CreativeLanding = {
  narrative: string[];
  hero: { headline: string; subheadline: string; image?: string; variant: string };
  cta: { primary: string; secondary: string; title: string };
  storytelling: string[];
  sectionOrder: string[];
  blocks: CreativeLandingBlock[];
  socialProof: string[];
  differentiators: string[];
};

export type CreativeUx = {
  flow: string[];
  informationArchitecture: string[];
  hierarchy: string[];
  onboarding: string[];
  journey: string[];
};

export type CreativeUi = {
  components: string[];
  layouts: string[];
  containers: string[];
  patterns: string[];
  cards: string;
  menus: string;
  dashboards: Array<{ role: string; layout: string; widgets: string[] }>;
};

export type CreativeMicrointeractions = {
  animations: string[];
  hover: string;
  loading: string;
  feedback: string[];
  transitions: string;
};

export type CreativeCopy = {
  headlines: string[];
  subheadlines: string[];
  benefits: string[];
  cta: string[];
  faq: string[];
  objections: string[];
};

export type CreativeConversion = {
  triggers: string[];
  trust: string[];
  scarcity: string[];
  socialProof: string[];
};

export type CreativeNiche = {
  slug: string | null;
  identity: string;
  expectations: string[];
  language: string[];
  patterns: string[];
};

export type CreativeCreativity = {
  innovationLevel: number; // 0..100
  diversityScore: number; // 0..100
  exclusiveElements: string[];
};

export type CreativeContribution = {
  brain: string;
  sections: CreativeSectionKey[];
  notes?: string[];
};

export type CreativeBlueprint = {
  version: "1.0";
  projectSeed: string;
  frozen: boolean;
  signature: string;
  identity: CreativeIdentity;
  branding: CreativeBranding;
  designSystem: CreativeDesignSystem;
  landing: CreativeLanding;
  ux: CreativeUx;
  ui: CreativeUi;
  microinteractions: CreativeMicrointeractions;
  copy: CreativeCopy;
  conversion: CreativeConversion;
  niche: CreativeNiche;
  creativity: CreativeCreativity;
  contributions: CreativeContribution[];
};

export type CreativeSectionKey =
  | "identity" | "branding" | "designSystem" | "landing" | "ux" | "ui"
  | "microinteractions" | "copy" | "conversion" | "niche" | "creativity";

export class CreativeBlueprintFrozenError extends Error {
  readonly code = "CREATIVE_BLUEPRINT_FROZEN";
  constructor(brain: string, section: string) {
    super(`CREATIVE_BLUEPRINT_FROZEN: "${brain}" tentou escrever em "${section}" após a aprovação do Creative Brain.`);
    this.name = "CreativeBlueprintFrozenError";
  }
}

// ────────────────────────────────────────────────────────────────────────
// Construção / escrita
// ────────────────────────────────────────────────────────────────────────

export function emptyCreativeBlueprint(projectSeed: string): CreativeBlueprint {
  return {
    version: "1.0",
    projectSeed,
    frozen: false,
    signature: "",
    identity: { brand: "", personality: [], positioning: "", emotionalTone: "", language: "pt-BR" },
    branding: { artDirection: "", style: "", references: [], feeling: "", maturity: "startup" },
    designSystem: {
      architectureId: "", architecture: null, tokens: null,
      colors: { palette: "", primary: "", surface: "", accent: "" },
      typography: { family: "", scale: "", headingWeight: "" },
      spacing: { rhythm: "", sectionGap: "", density: "" },
      radius: "", shadows: "", grid: "", motion: "",
      responsiveness: { breakpoints: ["sm", "md", "lg", "xl"], strategy: "mobile-first" },
    },
    landing: {
      narrative: [], hero: { headline: "", subheadline: "", variant: "" },
      cta: { primary: "", secondary: "", title: "" },
      storytelling: [], sectionOrder: [], blocks: [], socialProof: [], differentiators: [],
    },
    ux: { flow: [], informationArchitecture: [], hierarchy: [], onboarding: [], journey: [] },
    ui: { components: [], layouts: [], containers: [], patterns: [], cards: "", menus: "", dashboards: [] },
    microinteractions: { animations: [], hover: "", loading: "", feedback: [], transitions: "" },
    copy: { headlines: [], subheadlines: [], benefits: [], cta: [], faq: [], objections: [] },
    conversion: { triggers: [], trust: [], scarcity: [], socialProof: [] },
    niche: { slug: null, identity: "", expectations: [], language: [], patterns: [] },
    creativity: { innovationLevel: 0, diversityScore: 0, exclusiveElements: [] },
    contributions: [],
  };
}

/**
 * Única API de escrita do Creative Blueprint. Depois de `freezeCreativeBlueprint`
 * qualquer escrita lança `CreativeBlueprintFrozenError`.
 */
export function writeCreative<K extends CreativeSectionKey>(
  bp: CreativeBlueprint,
  brain: string,
  section: K,
  patch: Partial<CreativeBlueprint[K]>,
  notes?: string[],
): CreativeBlueprint {
  if (bp.frozen) throw new CreativeBlueprintFrozenError(brain, section);
  bp[section] = { ...(bp[section] as object), ...(patch as object) } as CreativeBlueprint[K];
  const existing = bp.contributions.find((c) => c.brain === brain);
  if (existing) {
    if (!existing.sections.includes(section)) existing.sections.push(section);
    if (notes?.length) existing.notes = [...(existing.notes ?? []), ...notes];
  } else {
    bp.contributions.push({ brain, sections: [section], notes });
  }
  return bp;
}

/** Assina e congela — nenhum cérebro pode alterar o Blueprint depois disto. */
export function freezeCreativeBlueprint(bp: CreativeBlueprint): CreativeBlueprint {
  const body = { ...bp, frozen: false, signature: "" };
  bp.signature = fingerprintHash(canonicalJsonStringify(body));
  bp.frozen = true;
  return bp;
}

export function fingerprintHash(s: string): string {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}

/** Vetor comparável usado pela Memória Criativa e pela auditoria. */
export function creativeFingerprint(bp: CreativeBlueprint): string[] {
  const d = bp.designSystem;
  return [
    `arch:${d.architectureId}`,
    `grid:${d.grid}`, `motion:${d.motion}`, `radius:${d.radius}`,
    `type:${d.typography.family}`, `scale:${d.typography.scale}`,
    `palette:${d.colors.palette}`, `primary:${d.colors.primary}`,
    `cards:${bp.ui.cards}`, `menus:${bp.ui.menus}`,
    `hero:${bp.landing.hero.variant}`,
    ...bp.landing.sectionOrder.map((k) => `section:${k}`),
    ...bp.ui.layouts.map((l) => `layout:${l}`),
    ...bp.ui.components.slice(0, 12).map((c) => `component:${c}`),
    ...bp.landing.narrative.map((n) => `narrative:${n}`),
    ...bp.branding.references.map((r) => `ref:${r}`),
    ...bp.identity.personality.map((p) => `personality:${p}`),
    ...bp.conversion.triggers.map((t) => `trigger:${t}`),
  ].filter((x) => !/:$/.test(x));
}

// ────────────────────────────────────────────────────────────────────────
// Autoridade em tempo de execução — UI Composer é apenas executor
// ────────────────────────────────────────────────────────────────────────

let ACTIVE: CreativeBlueprint | null = null;

/** Ativa o Blueprint da composição corrente (chamado pelo UI Composer). */
export function setActiveCreativeBlueprint(bp: CreativeBlueprint | null): void {
  ACTIVE = bp && bp.frozen ? bp : null;
}

export function getActiveCreativeBlueprint(): CreativeBlueprint | null {
  return ACTIVE;
}

/** Arquitetura visual oficial do projeto — nunca decidida no Composer. */
export function activeCreativeArchitecture(): { arch: Architecture; tokens: ReturnType<typeof architectureTokens> } | null {
  const arch = ACTIVE?.designSystem.architecture;
  if (!arch) return null;
  return { arch, tokens: architectureTokens(arch) };
}

/** Ordem oficial das seções da landing (decidida pelo Creative Brain). */
export function activeLandingOrder(): string[] | null {
  const order = ACTIVE?.landing.sectionOrder;
  return order?.length ? order : null;
}

/** Copy oficial do hero, quando o Creative Brain a definiu. */
export function activeHeroCopy(): { headline: string; subheadline: string } | null {
  const h = ACTIVE?.landing.hero;
  return h?.headline ? { headline: h.headline, subheadline: h.subheadline } : null;
}

export function getCreativeBlueprintFromSpec(spec: unknown): CreativeBlueprint | null {
  const bp = (spec as { creativeBlueprint?: CreativeBlueprint } | null)?.creativeBlueprint;
  return bp && bp.version === "1.0" ? bp : null;
}
