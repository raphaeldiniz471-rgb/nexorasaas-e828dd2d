/**
 * ETAPA 6 — CREATIVE DIVERSITY ENGINE + ANTI-REPETIÇÃO (3 níveis).
 *
 * NÍVEL 1 — mesma seção: nunca repetir o mesmo componente sem necessidade.
 * NÍVEL 2 — mesma página: redundância semântica entre seções equivalentes.
 * NÍVEL 3 — entre projetos: similaridade de fingerprint força recomposição.
 *
 * Diversidade CONTROLADA + COERENTE + ESTRATÉGICA. Sem Math.random().
 */
import type { ArchitecturePlan, CompositionTree, DesignSystem } from "./types";
import { fnv1a, jaccard } from "./seed";

export type PriorSignature = { hash: string; tokens: string[] };

const REDUNDANT_GROUPS: string[][] = [
  ["benefits", "highlights", "differentials", "why-us"],
  ["testimonials", "reviews", "social-proof"],
  ["contact", "contact-form"],
  ["cta", "final-cta"],
];

/** NÍVEL 2 — remove seções semanticamente equivalentes na mesma página. */
export function dedupeSemantics(plan: ArchitecturePlan): { plan: ArchitecturePlan; removed: string[] } {
  const removed: string[] = [];
  const pages = plan.pages.map((page) => {
    const seen = new Set<string>();
    const sections = page.sections.filter((sec) => {
      const group = REDUNDANT_GROUPS.find((g) => g.includes(sec.type));
      const key = group ? group[0]! : sec.type;
      if (seen.has(key)) {
        removed.push(sec.type);
        return false;
      }
      seen.add(key);
      return true;
    });
    return { ...page, sections };
  });
  return { plan: { ...plan, pages }, removed };
}

/** Tokens que representam a assinatura criativa completa do projeto. */
export function fingerprintTokens(arch: ArchitecturePlan, ds: DesignSystem, comp?: CompositionTree): string[] {
  const sectionSeq = arch.pages[0]?.sections.map((s) => s.type) ?? [];
  const variants = comp?.pages[0]?.sections.map((s) => `${s.type}:${s.variant}`) ?? [];
  return [
    `exp:${arch.experienceType}`,
    `seq:${sectionSeq.join(">")}`,
    ...sectionSeq.map((t, i) => `pos:${i}:${t}`),
    ...variants.map((v) => `var:${v}`),
    `mode:${ds.mode}`,
    `type:${ds.typography.display.split(",")[0]}`,
    `grid:${ds.grid.strategy}`,
    `dens:${ds.density}`,
    `hier:${ds.hierarchy}`,
    `card:${ds.card.style}`,
    `btn:${ds.button.style}`,
    `img:${ds.imageTreatment.ratio}`,
    `pal:${ds.color.primary}`,
  ];
}

export function fingerprintHash(tokens: string[]): string {
  return fnv1a(tokens.join("|")).toString(36);
}

export function maxSimilarity(tokens: string[], priors: PriorSignature[]): number {
  return priors.reduce((max, p) => Math.max(max, jaccard(tokens, p.tokens)), 0);
}

/** Semente de recomposição: muda as escolhas sem quebrar coerência nem pedido explícito. */
export function recomposeSeed(seed: string, attempt: number): string {
  return `${seed}|recompose:${attempt}`;
}

export const SIMILARITY_LIMIT = 0.72;

/** NÍVEL 1 — impede o mesmo componente duas vezes seguidas dentro da página. */
export function enforceVariantRhythm(variants: string[], candidatesFor: (i: number) => string[]): string[] {
  const out: string[] = [];
  variants.forEach((v, i) => {
    let chosen = v;
    if (i > 0 && out[i - 1] === chosen) {
      const alt = candidatesFor(i).find((c) => c !== out[i - 1]);
      if (alt) chosen = alt;
    }
    out.push(chosen);
  });
  return out;
}
