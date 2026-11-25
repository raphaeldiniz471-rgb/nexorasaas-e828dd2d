import { z } from "zod";
import type { Chapter, DocumentModel, DocSpec } from "./model";

const text = z.string().trim().min(3).max(2000);
export const editorialPlanSchema = z.object({
  definition: text,
  qualityCriteria: z.array(text).min(3).max(12),
  organization: text,
  subtitle: text,
  objective: text,
  chapters: z.array(z.object({ title: text.max(160), objective: text, sourceKeys: z.array(z.string()).min(1).max(8), outline: z.array(text.max(200)).min(2).max(6) })).min(1).max(16),
});
export type EditorialPlan = z.infer<typeof editorialPlanSchema>;
export const editorialReviewSchema = z.object({ approved: z.boolean(), issues: z.array(text).max(12) });
export type EditorialReview = z.infer<typeof editorialReviewSchema>;
export const chapterDraftSchema = z.object({
  intro: text,
  sections: z.array(z.object({
    heading: text.max(160), body: z.string().trim().min(350).max(6500),
    example: z.string().max(2000).optional(),
    evidence: z.array(z.object({ ref: z.string(), quote: z.string().trim().min(60).max(2500) })).min(1).max(6),
  })).min(2).max(6),
  summary: text,
});
export type ChapterDraft = z.infer<typeof chapterDraftSchema>;
const sourceSchema = z.object({ sections: z.array(z.object({ key: z.string(), title: z.string(), ref: z.string(), parts: z.array(z.object({ heading: z.string(), text: z.string() })) })) });
export function documentSources(material: string) {
  return sourceSchema.parse(JSON.parse(material)).sections;
}
const normalize = (value: string) => value.replace(/\s+/g, " ").trim();

export function validateEditorialPlan(raw: unknown, material: string, spec: DocSpec): EditorialPlan {
  const plan = editorialPlanSchema.parse(raw);
  const sources = new Set(documentSources(material).map((source) => source.key));
  if (plan.chapters.some((chapter) => chapter.sourceKeys.some((key) => !sources.has(key)))) throw new Error("O planejamento citou material inexistente.");
  if (new Set(plan.chapters.map((chapter) => normalize(chapter.title).toLowerCase())).size !== plan.chapters.length) throw new Error("Capítulos duplicados.");
  const minimum = ["resumo", "lista", "prova", "simulado", "revisao"].includes(spec.kind) ? 1 : 3;
  if (plan.chapters.length < minimum) throw new Error("O planejamento não cobre o volume solicitado.");
  return plan;
}

export function applyEditorialPlan(model: DocumentModel, plan: EditorialPlan, material: string): void {
  const sources = documentSources(material);
  model.editorial = { definition: plan.definition, qualityCriteria: plan.qualityCriteria, organization: plan.organization, provider: "gemini" };
  model.metadata.subtitle = plan.subtitle;
  model.metadata.objective = plan.objective;
  model.chapters = plan.chapters.map((chapter, index) => ({
    id: `c${index + 1}`, title: chapter.title, objective: chapter.objective,
    outline: [chapter.sourceKeys[0] ?? "", ...chapter.outline], sourceKeys: chapter.sourceKeys,
    intro: "", sections: [], summary: "", visuals: [], images: [],
    referenceIds: [...new Set(sources.filter((source) => chapter.sourceKeys.includes(source.key)).map((source) => source.ref))], status: "planned",
  }));
}

/** Attribution checks are not a proof of factual entailment; AI review remains separate. */
export function validateChapterDraft(raw: unknown, chapter: Chapter, material: string): ChapterDraft {
  const draft = chapterDraftSchema.parse(raw);
  const sources = documentSources(material).filter((source) => (chapter.sourceKeys ?? [chapter.outline[0]]).includes(source.key));
  for (const section of draft.sections) {
    for (const evidence of section.evidence) {
      if (!sources.some((source) => source.ref === evidence.ref && source.parts.some((part) => normalize(part.text).includes(normalize(evidence.quote))))) throw new Error("Citação não encontrada no material do capítulo.");
    }
    const cited = section.evidence.map((evidence) => evidence.quote).join(" ");
    const values = section.body.match(/\b\d{2,}(?:[.,]\d+)?\b/g) ?? [];
    if (values.some((value) => !cited.includes(value))) throw new Error("Valor numérico sem respaldo no trecho citado.");
    if (section.example && !/^Exemplo hipotético:/i.test(section.example)) throw new Error("Exemplo deve ser identificado como hipotético.");
  }
  return draft;
}

export type EditorialCheckpoint = {
  disabled?: boolean;
  /** Transient provider failures tolerated before switching to the native writer. */
  failures?: number;
  plan?: EditorialPlan;
  planReviewed?: boolean;
  chapter?: { id: string; phase: "review" | "revise" | "repair"; draft?: ChapterDraft; review?: EditorialReview; rejected?: unknown; errors?: string[]; repairs?: number };
};