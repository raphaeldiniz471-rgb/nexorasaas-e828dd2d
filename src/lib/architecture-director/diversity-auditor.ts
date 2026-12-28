/**
 * NEXORA — STRUCTURAL DIVERSITY AUDITOR.
 *
 * Detecta convergência artificial entre projetos: mesma estrutura nascendo de
 * intenções diferentes. Não corrige com aleatoriedade — apenas reporta, para que
 * a correção seja semântica (mais sinal, mais derivação).
 */
import type { UniqueArchitecture } from "./types";

export type ArchitectureSample = { label: string; architecture: UniqueArchitecture };

export type DiversityReport = {
  ok: boolean;
  averageSimilarity: number;
  maxSimilarity: number;
  convergences: Array<{ a: string; b: string; similarity: number; reason: string }>;
  perSample: Array<{ label: string; pages: number; sections: number; kinds: number; signature: string }>;
};

function signature(a: UniqueArchitecture): string {
  return a.pages.map((p) => `${p.slug}[${p.sections.map((s) => s.kind).join(",")}]`).join("|");
}

function jaccard(a: Set<string>, b: Set<string>): number {
  const inter = [...a].filter((x) => b.has(x)).length;
  const union = new Set([...a, ...b]).size;
  return union === 0 ? 0 : inter / union;
}

function structuralSimilarity(a: UniqueArchitecture, b: UniqueArchitecture): number {
  const pagesA = new Set(a.pages.map((p) => p.slug));
  const pagesB = new Set(b.pages.map((p) => p.slug));
  const kindsA = new Set(a.pages.flatMap((p) => p.sections.map((s) => s.kind)));
  const kindsB = new Set(b.pages.flatMap((p) => p.sections.map((s) => s.kind)));
  const orderA = a.pages[0]?.sections.map((s) => s.kind).join(">") ?? "";
  const orderB = b.pages[0]?.sections.map((s) => s.kind).join(">") ?? "";
  const orderScore = orderA && orderA === orderB ? 1 : 0;
  const openingScore = a.opening === b.opening ? 1 : 0;
  const heroScore = a.heroStrategy === b.heroStrategy ? 1 : 0;
  return (
    jaccard(pagesA, pagesB) * 0.3 +
    jaccard(kindsA, kindsB) * 0.3 +
    orderScore * 0.2 +
    openingScore * 0.1 +
    heroScore * 0.1
  );
}

export function auditStructuralDiversity(samples: ArchitectureSample[], limit = 0.82): DiversityReport {
  const convergences: DiversityReport["convergences"] = [];
  let sum = 0;
  let count = 0;
  let max = 0;
  for (let i = 0; i < samples.length; i++) {
    for (let j = i + 1; j < samples.length; j++) {
      const sim = structuralSimilarity(samples[i].architecture, samples[j].architecture);
      sum += sim;
      count += 1;
      if (sim > max) max = sim;
      if (sim > limit) {
        convergences.push({
          a: samples[i].label,
          b: samples[j].label,
          similarity: Number(sim.toFixed(3)),
          reason: "estruturas quase idênticas para intenções distintas",
        });
      }
    }
  }
  return {
    ok: convergences.length === 0,
    averageSimilarity: count ? Number((sum / count).toFixed(3)) : 0,
    maxSimilarity: Number(max.toFixed(3)),
    convergences,
    perSample: samples.map((s) => ({
      label: s.label,
      pages: s.architecture.pages.length,
      sections: s.architecture.pages.reduce((n, p) => n + p.sections.length, 0),
      kinds: new Set(s.architecture.pages.flatMap((p) => p.sections.map((x) => x.kind))).size,
      signature: signature(s.architecture),
    })),
  };
}
