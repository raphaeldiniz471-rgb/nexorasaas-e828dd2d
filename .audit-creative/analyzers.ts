/**
 * FASES 3–5 — qualidade premium, detecção de "AI look" e drift do pipeline.
 * Todas as métricas operam sobre o Creative Blueprint congelado e sobre a
 * UI realmente materializada pelo UI Composer.
 */
import type { CreativeBlueprint } from "../src/lib/creative-blueprint";

export type Page = { slug: string; sections: Array<{ kind: string; title?: string; props?: Record<string, unknown> }> };

const s10 = (ok: boolean, w = 10) => (ok ? w : 0);

export type PremiumScore = {
  hierarchy: number; rhythm: number; typography: number; color: number; grid: number;
  motion: number; copyEvidence: number; responsiveness: number; components: number; conversion: number;
  total: number;
};

export function premiumScore(bp: CreativeBlueprint, landing: Page | null): PremiumScore {
  const d = bp.designSystem;
  const kinds = landing?.sections.map((x) => x.kind) ?? [];
  const uniq = new Set(kinds).size;
  const adjacentRepeat = kinds.some((k, i) => i > 0 && kinds[i - 1] === k);
  const withEvidence = (landing?.sections ?? []).filter(
    (x) => Array.isArray((x.props as { evidence?: unknown[] })?.evidence) && ((x.props as { evidence: unknown[] }).evidence.length > 0),
  ).length;

  const r: Omit<PremiumScore, "total"> = {
    hierarchy: s10(Boolean(bp.landing.hero.headline && bp.landing.hero.subheadline && bp.landing.cta.primary)),
    rhythm: s10(kinds.length >= 6 && kinds.length <= 14 && !adjacentRepeat && uniq === kinds.length),
    typography: s10(Boolean(d.typography.family && d.typography.scale && d.typography.headingWeight)),
    color: s10(Boolean(d.colors.palette && d.colors.primary && d.colors.surface && d.colors.accent)),
    grid: s10(Boolean(d.grid && d.spacing.rhythm && d.spacing.sectionGap)),
    motion: s10(Boolean(d.motion && bp.microinteractions.transitions && bp.microinteractions.animations.length > 0)),
    copyEvidence: kinds.length ? Math.round((withEvidence / kinds.length) * 10) : 0,
    responsiveness: s10(d.responsiveness.breakpoints.length >= 4 && d.responsiveness.strategy === "mobile-first"),
    components: Math.min(10, Math.round((bp.ui.components.length / 12) * 10)),
    conversion: s10(bp.conversion.triggers.length > 0 && bp.conversion.trust.length > 0),
  };
  const total = Math.round(Object.values(r).reduce((a, b) => a + b, 0) / 10 * 10) / 10;
  return { ...r, total };
}

/** Frases genéricas típicas de conteúdo gerado por IA sem contexto real. */
const GENERIC_PHRASES = [
  "transforme seu negocio", "simplifique sua gestao", "tudo em um so lugar",
  "a solucao completa", "revolucione", "proximo nivel", "descomplique",
  "gestao inteligente para o seu negocio", "plataforma completa", "muito mais",
  "de forma simples e rapida", "potencialize seus resultados", "sem complicacao",
];

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export type AiLookReport = { detected: boolean; reasons: string[]; genericHits: string[] };

export function detectAiLook(bp: CreativeBlueprint, landing: Page | null, client: { name: string; goal: string; problem: string; segment: string }): AiLookReport {
  const reasons: string[] = [];
  const copy = norm([
    bp.landing.hero.headline, bp.landing.hero.subheadline, bp.landing.cta.primary, bp.landing.cta.title,
    ...bp.copy.headlines, ...bp.copy.benefits,
  ].filter(Boolean).join(" | "));
  const genericHits = GENERIC_PHRASES.filter((p) => copy.includes(p));
  if (genericHits.length) reasons.push(`copy genérica: ${genericHits.join(", ")}`);

  const ctx = norm(`${client.goal} ${client.problem} ${client.segment} ${client.name}`).split(/\s+/).filter((w) => w.length > 3);
  const anchored = ctx.some((w) => copy.includes(w));
  if (!anchored) reasons.push("hero sem qualquer termo da entrevista (copy desancorada)");

  const kinds = landing?.sections.map((x) => x.kind) ?? [];
  if (kinds.length && kinds[0] !== "hero") reasons.push("landing não abre com hero");
  if (kinds.length > 0 && kinds.length < 6) reasons.push("landing rasa (menos de 6 seções)");
  if (!bp.branding.artDirection) reasons.push("sem direção de arte declarada");
  if (bp.creativity.innovationLevel < 50) reasons.push(`innovationLevel baixo (${bp.creativity.innovationLevel})`);

  return { detected: reasons.length > 0, reasons, genericHits };
}

export type DriftReport = { ok: boolean; issues: string[] };

/** FASE 4 — o que o Creative Brain decidiu é exatamente o que a UI materializou. */
export function detectDrift(bp: CreativeBlueprint, landing: Page | null): DriftReport {
  const issues: string[] = [];
  if (!bp.frozen) issues.push("blueprint não congelado antes da composição");
  if (!landing) { issues.push("landing não materializada"); return { ok: false, issues }; }

  const hero = landing.sections.find((s) => s.kind === "hero");
  const arch = (hero?.props as { arch?: { id?: string } } | undefined)?.arch;
  if (!arch?.id) issues.push("hero sem arquitetura injetada");
  else if (arch.id !== bp.designSystem.architectureId) {
    issues.push(`arquitetura divergente: blueprint=${bp.designSystem.architectureId} ui=${arch.id}`);
  }

  const order = bp.landing.sectionOrder;
  const kinds = landing.sections.map((s) => s.kind);
  if (order.length) {
    const materialized = order.filter((k) => kinds.includes(k));
    if (materialized.length / order.length < 0.7) {
      issues.push(`ordem oficial não materializada (${materialized.length}/${order.length})`);
    }
    const seqUi = kinds.filter((k) => order.includes(k));
    if (seqUi.join(">") !== materialized.join(">")) issues.push("sequência da landing reordenada fora do blueprint");
  }

  const headline = bp.landing.hero.headline;
  if (headline && hero?.title && norm(hero.title) !== norm(headline)) {
    issues.push(`hero copy divergente: blueprint="${headline}" ui="${hero.title}"`);
  }
  return { ok: issues.length === 0, issues };
}
