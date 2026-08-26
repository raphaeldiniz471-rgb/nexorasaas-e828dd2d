/**
 * NEXORA — STRUCTURAL FINGERPRINT + ANTI-REPETITION.
 *
 * Cada projeto gera uma assinatura estrutural. Se a assinatura for muito
 * parecida com projetos recentes do mesmo usuário/nicho, a composição é
 * RECOMPOSTA (mudando variantes/ordem/composição) sem violar nenhum pedido
 * explícito do usuário.
 */
import { candidatesFor, chooseVariant } from "./component-variants";
import type { CreativeDirection, ExperienceArchitecture, PromptInterpretation, StructuralFingerprint } from "./types";

function fnv(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export function computeFingerprint(
  direction: CreativeDirection,
  architecture: ExperienceArchitecture,
): StructuralFingerprint {
  const tokens = [
    `open:${architecture.opening}`,
    `nav:${architecture.navigation}`,
    `comp:${direction.composition}`,
    `rhythm:${direction.rhythm}`,
    `hier:${direction.hierarchy}`,
    `cards:${architecture.cardsAllowed}`,
    `mode:${direction.colors.mode}`,
    `count:${architecture.sectionCount}`,
    ...architecture.sections.map((s) => `${s.kind}:${s.variant}`),
  ];
  const signature = tokens.join("|");
  return { hash: fnv(signature), signature, tokens };
}

/** Similaridade Jaccard entre assinaturas (0..1). */
export function similarity(a: StructuralFingerprint, b: { tokens: string[] }): number {
  const A = new Set(a.tokens);
  const B = new Set(b.tokens ?? []);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return inter / (A.size + B.size - inter);
}

export type PriorFingerprint = { tokens: string[]; hash?: string };

export function maxSimilarity(fp: StructuralFingerprint, priors: PriorFingerprint[]): number {
  return priors.reduce((m, p) => Math.max(m, similarity(fp, p)), 0);
}

/**
 * Recompõe estrutura quando ficou parecida demais com projetos anteriores.
 * Nunca altera decisões travadas por pedido explícito (cards, cor, motion).
 */
export function recompose(
  intent: PromptInterpretation,
  direction: CreativeDirection,
  architecture: ExperienceArchitecture,
  attempt: number,
  seed: string,
): ExperienceArchitecture {
  const salt = `${seed}#recompose${attempt}`;
  const sections = architecture.sections.map((s, i) => {
    const family = (
      s.kind === "gallery"
        ? "gallery"
        : s.kind === "proof"
          ? "testimonials"
          : s.kind === "pricing"
            ? "pricing"
            : s.kind === "faq"
              ? "faq"
              : s.kind === "conversion" || s.kind === "scheduling" || s.kind === "contact"
                ? "cta"
                : s.kind === "offer" || s.kind === "catalog"
                  ? "features"
                  : "content"
    ) as Parameters<typeof candidatesFor>[0];
    const pool = candidatesFor(family, intent, direction).filter((v) => v !== s.variant);
    return {
      ...s,
      variant: pool.length ? chooseVariant(family, pool, `${salt}:${s.kind}:${i}`) : s.variant,
      asymmetric: !s.asymmetric,
    };
  });

  // Rotação de ordem preservando o fechamento no fim e blocos de alta ênfase no topo.
  const body = sections.filter((s) => s.kind !== "conversion");
  const rotate = (attempt % Math.max(1, body.length - 1)) + 1;
  const rotated = [...body.slice(rotate), ...body.slice(0, rotate)].sort((a, b) =>
    a.emphasis === "high" ? -1 : b.emphasis === "high" ? 1 : 0,
  );
  const conversion = sections.filter((s) => s.kind === "conversion");

  return { ...architecture, sections: [...rotated, ...conversion], sectionCount: sections.length };
}
