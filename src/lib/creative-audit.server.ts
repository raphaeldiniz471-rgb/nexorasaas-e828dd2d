/**
 * NEXORA — CREATIVE AUDIT.
 *
 * Auditoria criativa executada ANTES do Preview. Avalia completude,
 * coerência e originalidade do Creative Blueprint e compara com a
 * Creative Memory. Reprovação NÃO reconstrói Documento Mestre, Banco,
 * Business Runtime, Feature Engine, Architect, Database ou AI Orchestration:
 * apenas pede ao Creative Brain para regenerar a camada criativa.
 */
import type { CreativeBlueprint } from "./creative-blueprint";
import { creativeFingerprint } from "./creative-blueprint";
import { creativeSimilarity, type CreativeMemoryEntry } from "./creative-memory.server";

export type CreativeAuditScores = {
  branding: number;
  identity: number;
  ux: number;
  ui: number;
  landing: number;
  hero: number;
  cta: number;
  storytelling: number;
  copy: number;
  components: number;
  layout: number;
  grid: number;
  motion: number;
  responsiveness: number;
  dashboard: number;
  home: number;
  navigation: number;
  conversion: number;
  originality: number;
  diversity: number;
  visualQuality: number;
  consistency: number;
};

export type CreativeSimilarity = {
  structural: number;
  visual: number;
  narrative: number;
  branding: number;
  ux: number;
  ui: number;
  landing: number;
  components: number;
  max: number;
};

export type CreativeAuditReport = {
  ok: boolean;
  score: number;
  scores: CreativeAuditScores;
  similarity: CreativeSimilarity;
  errors: string[];
  warnings: string[];
};

/** Limite de similaridade aceitável entre projetos (0..1). */
export const CREATIVE_SIMILARITY_LIMIT = 0.72;
/** Nota mínima do Creative Audit. */
export const CREATIVE_MIN_SCORE = 70;

const pct = (n: number, max: number) => Math.max(0, Math.min(100, Math.round((n / max) * 100)));
const filled = (v: unknown): boolean =>
  Array.isArray(v) ? v.length > 0 : typeof v === "string" ? v.trim().length > 0 : v != null;

function subsetSimilarity(a: string[], b: string[], prefixes: string[]): number {
  const f = (xs: string[]) => new Set(xs.filter((x) => prefixes.some((p) => x.startsWith(p))));
  const A = f(a), B = f(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return inter / new Set([...A, ...B]).size;
}

export function auditCreativeBlueprint(
  bp: CreativeBlueprint,
  memory: CreativeMemoryEntry[] = [],
): CreativeAuditReport {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!bp.frozen) errors.push("CREATIVE_BLUEPRINT_NOT_FROZEN: blueprint não foi congelado pelo Creative Brain");
  if (!bp.signature) errors.push("CREATIVE_BLUEPRINT_UNSIGNED: blueprint sem assinatura");
  if (!bp.identity.brand) errors.push("CREATIVE_BLUEPRINT_INCOMPLETE: identity.brand ausente");
  if (!bp.designSystem.architecture) errors.push("CREATIVE_BLUEPRINT_INCOMPLETE: designSystem.architecture ausente");
  if (!bp.designSystem.tokens) errors.push("CREATIVE_BLUEPRINT_INCOMPLETE: designSystem.tokens ausente");
  if (!bp.landing.sectionOrder.length) errors.push("CREATIVE_BLUEPRINT_INCOMPLETE: landing.sectionOrder vazio");
  if (!bp.landing.hero.headline) errors.push("CREATIVE_BLUEPRINT_INCOMPLETE: landing.hero.headline ausente");
  if (!bp.landing.cta.primary) errors.push("CREATIVE_BLUEPRINT_INCOMPLETE: landing.cta.primary ausente");

  const d = bp.designSystem;
  const scores: CreativeAuditScores = {
    branding: pct([bp.branding.artDirection, bp.branding.style, bp.branding.feeling, bp.branding.references].filter(filled).length, 4),
    identity: pct([bp.identity.brand, bp.identity.positioning, bp.identity.emotionalTone, bp.identity.personality].filter(filled).length, 4),
    ux: pct([bp.ux.flow, bp.ux.informationArchitecture, bp.ux.hierarchy, bp.ux.onboarding, bp.ux.journey].filter(filled).length, 5),
    ui: pct([bp.ui.components, bp.ui.layouts, bp.ui.containers, bp.ui.patterns, bp.ui.cards, bp.ui.menus].filter(filled).length, 6),
    landing: pct(Math.min(bp.landing.blocks.length, 8), 8),
    hero: pct([bp.landing.hero.headline, bp.landing.hero.subheadline, bp.landing.hero.variant].filter(filled).length, 3),
    cta: pct([bp.landing.cta.primary, bp.landing.cta.secondary, bp.landing.cta.title].filter(filled).length, 3),
    storytelling: pct(Math.min(bp.landing.storytelling.length, 3), 3),
    copy: pct([bp.copy.headlines, bp.copy.subheadlines, bp.copy.benefits, bp.copy.cta, bp.copy.faq, bp.copy.objections].filter(filled).length, 6),
    components: pct(Math.min(bp.ui.components.length, 12), 12),
    layout: pct(Math.min(bp.ui.layouts.length, 4), 4),
    grid: d.grid ? 100 : 0,
    motion: d.motion ? (bp.microinteractions.transitions ? 100 : 70) : 0,
    responsiveness: pct(d.responsiveness.breakpoints.length, 4),
    dashboard: pct(Math.min(bp.ui.dashboards.length, 2), 2),
    home: bp.ux.journey.length ? 100 : bp.ux.flow.length ? 70 : 0,
    navigation: bp.ui.menus ? 100 : 0,
    conversion: pct([bp.conversion.triggers, bp.conversion.trust, bp.conversion.socialProof].filter(filled).length, 3),
    originality: bp.creativity.innovationLevel,
    diversity: bp.creativity.diversityScore,
    visualQuality: pct([d.radius, d.shadows, d.typography.family, d.colors.primary, d.spacing.rhythm].filter(filled).length, 5),
    consistency: bp.contributions.length >= 3 ? 100 : bp.contributions.length * 30,
  };

  const fp = creativeFingerprint(bp);
  const dims: Array<[keyof CreativeSimilarity, string[]]> = [
    ["structural", ["section:", "layout:"]],
    ["visual", ["arch:", "grid:", "radius:", "palette:", "primary:", "type:", "scale:"]],
    ["narrative", ["narrative:"]],
    ["branding", ["ref:", "personality:"]],
    ["ux", ["section:", "narrative:"]],
    ["ui", ["cards:", "menus:", "component:"]],
    ["landing", ["hero:", "section:"]],
    ["components", ["component:"]],
  ];
  const sim = { structural: 0, visual: 0, narrative: 0, branding: 0, ux: 0, ui: 0, landing: 0, components: 0, max: 0 } as CreativeSimilarity;
  for (const entry of memory) {
    for (const [key, prefixes] of dims) {
      sim[key] = Math.max(sim[key], subsetSimilarity(fp, entry.fingerprint, prefixes));
    }
    sim.max = Math.max(sim.max, creativeSimilarity(fp, entry.fingerprint));
  }

  if (sim.max > CREATIVE_SIMILARITY_LIMIT) {
    errors.push(`CREATIVE_SIMILARITY_EXCEEDED: similaridade ${sim.max.toFixed(3)} > limite ${CREATIVE_SIMILARITY_LIMIT}`);
  }

  const values = Object.values(scores);
  const score = Math.round(values.reduce((a, b) => a + b, 0) / values.length);
  for (const [k, v] of Object.entries(scores)) if (v < 50) warnings.push(`dimensão fraca: ${k}=${v}`);
  if (score < CREATIVE_MIN_SCORE) errors.push(`CREATIVE_SCORE_BELOW_MIN: ${score} < ${CREATIVE_MIN_SCORE}`);

  return { ok: errors.length === 0, score, scores, similarity: sim, errors, warnings };
}
