/**
 * NEXORA V6 — SEMANTIC DEFAULT INTELLIGENCE.
 *
 * Quando o prompt é genérico ("crie um site para minha barbearia"), a Nexora
 * NÃO pode cair num default universal. Este módulo deriva, de forma
 * DETERMINÍSTICA (sem aleatoriedade), sementes semânticas independentes por
 * dimensão visual a partir do briefing real: negócio, nicho, objetivo,
 * público, posicionamento, volume de conteúdo e estratégia de conversão.
 *
 * Facetas diferentes alimentam dimensões diferentes → dois nichos genéricos
 * divergem em várias dimensões ao mesmo tempo, sem template fixo.
 */
import type { PromptInterpretation } from "./types";

export type SemanticFacet =
  | "language"
  | "rhythm"
  | "composition"
  | "typography"
  | "density"
  | "imagery"
  | "shape"
  | "motion"
  | "scale";

const norm = (v: string | null | undefined) =>
  (v ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Fontes semânticas usadas por cada faceta (combinação distinta por dimensão). */
const FACET_SOURCES: Record<SemanticFacet, (i: PromptInterpretation) => string[]> = {
  language: (i) => [i.business, i.niche, i.positioning],
  rhythm: (i) => [i.niche, i.goal, i.contentVolume],
  composition: (i) => [i.business, i.audience, i.cta.strategy],
  typography: (i) => [i.positioning, i.niche, i.typography.feel],
  density: (i) => [i.contentVolume, i.goal, i.audience],
  imagery: (i) => [i.niche, i.positioning, String(i.imagery.requested)],
  shape: (i) => [i.positioning, i.business, i.cta.strategy],
  motion: (i) => [i.goal, i.cta.strategy, i.niche],
  scale: (i) => [i.business, i.contentVolume, i.positioning],
};

function hash(input: string): number {
  let h = 2166136261;
  for (let n = 0; n < input.length; n++) {
    h ^= input.charCodeAt(n);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

/** Assinatura semântica estável do briefing (não é o seed do projeto). */
export function semanticSignature(i: PromptInterpretation): string {
  return [i.business, i.niche, i.goal, i.audience, i.positioning, i.contentVolume, i.cta.strategy]
    .map(norm)
    .join("|");
}

/**
 * Seed determinística por faceta: o seed do projeto continua valendo, mas cada
 * dimensão recebe entropia semântica própria (nicho ≠ público ≠ objetivo).
 */
export function facetSeed(i: PromptInterpretation, seed: string, facet: SemanticFacet): string {
  const src = FACET_SOURCES[facet](i).map(norm).join("|");
  return `${seed}::${facet}::${src}::${hash(src + facet)}`;
}

/** Índice determinístico dentro de um pool, com base na faceta semântica. */
export function facetIndex(i: PromptInterpretation, seed: string, facet: SemanticFacet, size: number): number {
  if (size <= 0) return 0;
  return hash(facetSeed(i, seed, facet)) % size;
}

/** Escolha determinística orientada por semântica (substitui default universal). */
export function pickByFacet<T>(pool: readonly T[], i: PromptInterpretation, seed: string, facet: SemanticFacet): T {
  return pool[facetIndex(i, seed, facet, pool.length)] as T;
}
