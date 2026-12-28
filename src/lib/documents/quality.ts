/** Quality Engine + Auto-Correction planner (puro, testável). */
import type { DocumentModel } from "./model";

export const MIN_CHAPTER_CHARS = 500;

export type Issue = { area: "conteudo" | "visual" | "documento" | "arquivo"; code: string; message: string; target?: string; module: "content" | "exercise" | "planning" | "render" };
export type Audit = { ok: boolean; score: number; issues: Issue[]; metrics: Record<string, number> };

const chars = (m: DocumentModel["chapters"][number]) =>
  m.intro.length + m.summary.length + m.sections.reduce((n, s) => n + s.heading.length + s.body.length + (s.example?.length ?? 0), 0);

export function auditDocument(model: DocumentModel, file?: { base64: string; pageCount: number; brokenLinks: number; overfull?: number; layout?: { sparsePages: number; overflowOps: number } }): Audit {
  const issues: Issue[] = [];
  const total = model.chapters.reduce((n, c) => n + chars(c), 0);
  const compact = ["resumo", "lista", "prova", "simulado", "revisao"].includes(model.spec.kind);
  if (model.chapters.length < (compact ? 1 : 3)) issues.push({ area: "conteudo", code: "few_chapters", message: "Poucos capítulos para o tipo de documento solicitado.", module: "planning" });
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
    if (model.exercises.length < 6) issues.push({ area: "documento", code: "few_exercises", message: "Exercícios insuficientes.", module: "exercise" });
    if (model.exercises.some((e) => !e.answer)) issues.push({ area: "documento", code: "missing_answer", message: "Exercício sem gabarito.", module: "exercise" });
  }
  if (!model.references.length) issues.push({ area: "documento", code: "no_references", message: "Sem referências registradas (conteúdo baseado em conhecimento consolidado).", module: "planning" });
  if (file) {
    let head = "";
    try { head = atob(file.base64.slice(0, 16)); } catch { /* inválido */ }
    if (!head.startsWith("%PDF-")) issues.push({ area: "arquivo", code: "invalid_pdf", message: "Arquivo PDF inválido.", module: "render" });
    if (file.pageCount < (compact ? 2 : 5)) issues.push({ area: "arquivo", code: "few_pages", message: "PDF com poucas páginas para este tipo de documento.", module: "render" });
    if (file.brokenLinks > 0) issues.push({ area: "visual", code: "broken_links", message: `${file.brokenLinks} link(s) interno(s) sem destino.`, module: "render" });
  }
  // Imagens: toda imagem precisa de legenda e fonte/licença; nenhuma repetida.
  const urls = new Set<string>();
  for (const c of model.chapters) for (const im of c.images) {
    if (!im.license || !(im.source || im.url)) issues.push({ area: "visual", code: "image_no_credit", message: `Imagem sem fonte/licença em "${c.title}".`, target: c.id, module: "render" });
    if (urls.has(im.url)) issues.push({ area: "visual", code: "image_repeated", message: `Imagem repetida em "${c.title}".`, target: c.id, module: "render" });
    urls.add(im.url);
  }
  if (model.spec.wantsExercises && model.exercises.length) {
    const ids = new Set(model.chapters.map((c) => c.id));
    if (model.exercises.some((e) => !ids.has(e.chapterId))) issues.push({ area: "documento", code: "orphan_exercise", message: "Exercício ligado a capítulo inexistente.", module: "exercise" });
  }
  if (file?.layout) {
    if (file.layout.overflowOps > 0) issues.push({ area: "visual", code: "out_of_page", message: `${file.layout.overflowOps} elemento(s) fora da página.`, module: "render" });
    if (file.layout.sparsePages > 2) issues.push({ area: "visual", code: "sparse_pages", message: `${file.layout.sparsePages} página(s) quase vazia(s).`, module: "render" });
  }
  const ADVISORY = new Set(["no_references", "sparse_pages"]);
  const blocking = issues.filter((i) => !ADVISORY.has(i.code));
  return {
    ok: blocking.length === 0,
    score: Math.max(0, 100 - blocking.length * 12),
    issues,
    metrics: { sparsePages: file?.layout?.sparsePages ?? 0, images: urls.size, chapters: model.chapters.length, characters: total, exercises: model.exercises.length, references: model.references.length, pages: file?.pageCount ?? 0 },
  };
}
