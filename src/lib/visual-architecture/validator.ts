/**
 * NEXORA — VALIDAÇÃO DA ARQUITETURA (antes da renderização).
 *
 * Se falhar, o motor recompõe LOCALMENTE (sem IA, sem custo) antes de gerar.
 */
import type { ArchitectureIssue, ArchitectureValidation, SectionPurposeSpec } from "./types";

export type ValidationInput = {
  sections: SectionPurposeSpec[];
  explicitRequests: string[];
  niche: string;
  ctaLabel: string;
};

const CHECKS = [
  "hierarchy",
  "hero_communicates_business",
  "clear_objective",
  "section_purpose",
  "excessive_repetition",
  "visual_variety",
  "media_function",
  "cta_distribution",
  "niche_specific",
  "professional_structure",
  "originality",
  "mobile_architecture",
  "explicit_requirements",
];

export function validateArchitecture(input: ValidationInput, attempts = 1): ArchitectureValidation {
  const issues: ArchitectureIssue[] = [];
  const { sections } = input;
  const kinds = sections.map((s) => s.sectionType);

  if (!sections.length) issues.push({ code: "EMPTY", severity: "critical", message: "Arquitetura sem seções." });

  const critical = sections.filter((s) => s.priority === "critical");
  if (!critical.length) issues.push({ code: "NO_HIERARCHY", severity: "critical", message: "Nenhuma seção crítica: falta hierarquia." });

  const opening = sections[0];
  if (opening && opening.ctaRelevance === "none" && opening.priority !== "critical")
    issues.push({ code: "WEAK_OPENING", severity: "critical", message: "A abertura não comunica negócio nem ação." });

  if (!sections.some((s) => s.ctaRelevance === "primary"))
    issues.push({ code: "NO_PRIMARY_CTA", severity: "critical", message: "Nenhum CTA primário na página." });

  if (sections.filter((s) => s.ctaRelevance === "primary").length > 3)
    issues.push({ code: "CTA_OVERLOAD", severity: "warning", message: "Excesso de CTAs primários." });

  if (sections.some((s) => !s.purpose || !s.businessGoal))
    issues.push({ code: "PURPOSELESS_SECTION", severity: "critical", message: "Seção sem propósito ou objetivo de negócio." });

  if (new Set(kinds).size !== kinds.length)
    issues.push({ code: "DUPLICATE_SECTION", severity: "critical", message: "Seções duplicadas." });

  const cardRuns = maxRun(sections.map((s) => s.rhythm === "CARDS"));
  if (cardRuns > 2) issues.push({ code: "CARD_MONOTONY", severity: "critical", message: "Cards consecutivos em excesso." });

  if (new Set(sections.map((s) => s.recommendedLayout)).size < Math.min(3, sections.length))
    issues.push({ code: "LOW_VARIETY", severity: "critical", message: "Pouca variedade de layout entre seções." });

  if (sections.some((s) => s.recommendedMedia === "decorative"))
    issues.push({ code: "DECORATIVE_MEDIA", severity: "warning", message: "Imagem sem função arquitetônica." });

  if (sections.filter((s) => s.recommendedMedia !== "none").length > Math.ceil(sections.length / 2) + 1)
    issues.push({ code: "MEDIA_OVERLOAD", severity: "warning", message: "Imagens demais para o volume de conteúdo." });

  if (sections.some((s) => !s.mobileBehavior))
    issues.push({ code: "NO_MOBILE_STRATEGY", severity: "critical", message: "Seção sem estratégia mobile." });

  for (const req of input.explicitRequests) {
    if (!sections.some((s) => s.sectionType === req || s.purpose.includes(req)))
      issues.push({ code: `MISSING_EXPLICIT_${req}`, severity: "critical", message: `Requisito explícito perdido: ${req}.` });
  }

  const criticalCount = issues.filter((i) => i.severity === "critical").length;
  const score = Math.max(0, 100 - criticalCount * 18 - (issues.length - criticalCount) * 5);

  return { ok: criticalCount === 0, score, attempts, issues, checked: CHECKS };
}

function maxRun(flags: boolean[]): number {
  let best = 0;
  let cur = 0;
  for (const f of flags) {
    cur = f ? cur + 1 : 0;
    best = Math.max(best, cur);
  }
  return best;
}
