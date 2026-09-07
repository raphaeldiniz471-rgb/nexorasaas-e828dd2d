/**
 * ETAPA 13 — QUALITY SCORE COMPOSTO.
 * Nove dimensões; nenhuma delas é cosmética.
 */
import type { Briefing, CompositionTree, CopyBrief, QAReport, QualityScore } from "./types";

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

export function scoreRun(args: {
  qa: QAReport;
  tree: CompositionTree;
  briefing: Briefing;
  copy: CopyBrief;
  similarity: number;
  copyIssues: string[];
}): QualityScore {
  const { qa, tree, briefing: b, copy: c } = args;
  const crit = qa.issues.filter((i) => i.severity === "critical").length;
  const warn = qa.issues.filter((i) => i.severity === "warning").length;
  const sections = tree.pages[0]?.sections ?? [];
  const roles = new Set(sections.map((s) => s.conversionRole));
  const variants = new Set(tree.variantsUsed);

  const visual = clamp(70 + variants.size * 3 - crit * 12 - warn * 3);
  const ux = clamp(88 - crit * 15 - warn * 4 + (qa.metrics.ctas ? 6 : -20));
  const copyScore = clamp(92 - args.copyIssues.length * 12 - (c.headline.length > 90 ? 8 : 0));
  const structural = clamp(60 + sections.length * 3 - crit * 12);
  const responsive = clamp(100 - qa.issues.filter((i) => i.viewport === "mobile").length * 18);
  const conversion = clamp(50 + roles.size * 7 + (qa.metrics.ctas ?? 0) * 3);
  const originality = clamp(100 - args.similarity * 100);
  const completeness = clamp(
    55 +
      (b.factsProvided.length * 4) +
      (sections.some((s) => s.type === "contact") ? 10 : 0) +
      (qa.metrics.words > 350 ? 12 : 0) -
      qa.issues.filter((i) => i.code === "EMPTY_SECTION").length * 20,
  );
  const technical = clamp(96 - crit * 18 - warn * 5);

  const total = clamp(
    visual * 0.14 +
      ux * 0.12 +
      copyScore * 0.13 +
      structural * 0.12 +
      responsive * 0.13 +
      conversion * 0.12 +
      originality * 0.09 +
      completeness * 0.1 +
      technical * 0.05,
  );

  return { visual, ux, copy: copyScore, structural, responsive, conversion, originality, completeness, technical, total };
}
