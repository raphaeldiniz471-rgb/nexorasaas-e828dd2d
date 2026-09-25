/** Quality Engine + Auto-Correction planner (puro, testável). */
import type { DocumentModel } from "./model";

export const MIN_CHAPTER_CHARS = 1800;

export type Issue = { area: "conteudo" | "visual" | "documento" | "arquivo"; code: string; message: string; target?: string; module: "content" | "exercise" | "planning" | "render" };
export type Audit = { ok: boolean; score: number; issues: Issue[]; metrics: Record<string, number> };

const chars = (m: DocumentModel["chapters"][number]) =>
  m.intro.length + m.summary.length + m.sections.reduce((n, s) => n + s.heading.length + s.body.length + (s.example?.length ?? 0), 0);

export function auditDocument(model: DocumentModel, file?: { base64: string; pageCount: number; brokenLinks: number; overfull?: number }): Audit {
  const issues: Issue[] = [];
  const total = model.chapters.reduce((n, c) => n + chars(c), 0);
  if (model.chapters.length < 5) issues.push({ area: "conteudo", code: "few_chapters", message: "Poucos capítulos para uma apostila completa.", module: "planning" });
  const seen = new Map<string, string>();
  for (const c of model.chapters) {
    if (c.status === "planned" || chars(c) < MIN_CHAPTER_CHARS || c.sections.length < 2)
      issues.push({ area: "conteudo", code: "short_chapter", message: `Capítulo "${c.title}" está incompleto.`, target: c.id, module: "content" });
    for (const s of c.sections) {
      const k = s.heading.toLowerCase().replace(/\W+/g, "");
      if (seen.has(k) && seen.get(k) !== c.id) issues.push({ area: "conteudo", code: "repetition", message: `Seção repetida: "${s.heading}".`, target: c.id, module: "content" });
      seen.set(k, c.id);
    }
  }
  if (model.spec.wantsExercises) {
    if (model.exercises.length < 8) issues.push({ area: "documento", code: "few_exercises", message: "Exercícios insuficientes.", module: "exercise" });
    if (model.exercises.some((e) => !e.answer)) issues.push({ area: "documento", code: "missing_answer", message: "Exercício sem gabarito.", module: "exercise" });
  }
  if (!model.references.length) issues.push({ area: "documento", code: "no_references", message: "Sem referências registradas (conteúdo baseado em conhecimento consolidado).", module: "planning" });
  if (file) {
    let head = "";
    try { head = atob(file.base64.slice(0, 16)); } catch { /* inválido */ }
    if (!head.startsWith("%PDF-")) issues.push({ area: "arquivo", code: "invalid_pdf", message: "Arquivo PDF inválido.", module: "render" });
    if (file.pageCount < 8) issues.push({ area: "arquivo", code: "few_pages", message: "PDF com poucas páginas.", module: "render" });
    if (file.brokenLinks > 0) issues.push({ area: "visual", code: "broken_links", message: `${file.brokenLinks} link(s) interno(s) sem destino.`, module: "render" });
  }
  const blocking = issues.filter((i) => i.code !== "no_references");
  return {
    ok: blocking.length === 0,
    score: Math.max(0, 100 - blocking.length * 12),
    issues,
    metrics: { chapters: model.chapters.length, characters: total, exercises: model.exercises.length, references: model.references.length, pages: file?.pageCount ?? 0 },
  };
}
