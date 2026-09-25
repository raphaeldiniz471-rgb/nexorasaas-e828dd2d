/**
 * Engines do Nexora Document Creation System:
 * Planning, Research, Content, Exercise, Image, Visual, Mind Map.
 * Conteúdo é produzido em blocos pequenos (um capítulo por vez).
 */
import { generateContent } from "@/lib/assistant/generative.server";
import { research } from "@/lib/assistant/research.server";
import { pedagogy } from "./brain";
import type { Chapter, DocSpec, DocumentModel, Exercise, ImageAsset, MindNode, Reference, Visual } from "./model";
import { chapterFingerprint } from "./model";

function parseJson<T>(raw: string | null): T | null {
  if (!raw) return null;
  const cands: string[] = [];
  const fence = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence?.[1]) cands.push(fence[1]);
  const a = raw.indexOf("{"), b = raw.lastIndexOf("}");
  if (a !== -1 && b > a) cands.push(raw.slice(a, b + 1));
  for (const c of cands) {
    try { return JSON.parse(c) as T; } catch { /* next */ }
  }
  return null;
}

const str = (v: unknown, max = 4000) => (typeof v === "string" ? v.trim().slice(0, max) : "");

async function ai(userId: string | null, prompt: string, instruction: string, material?: string) {
  return generateContent({
    kind: "workbook",
    level: "plus",
    userId,
    userMessage: prompt,
    material,
    extraInstruction: `${instruction}\nResponda SOMENTE com JSON válido, sem texto antes ou depois.`,
  });
}

export class EngineError extends Error {
  constructor(public stage: string, message: string) { super(message); }
}

/* ───────────── Research Engine ───────────── */
export async function researchTopic(spec: DocSpec): Promise<{ references: Reference[]; material: string; images: ImageAsset[] }> {
  const references: Reference[] = [];
  const images: ImageAsset[] = [];
  const parts: string[] = [];
  try {
    const res = await fetch(`https://pt.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(spec.topic.replace(/\s+/g, "_"))}`, {
      headers: { "user-agent": "NexoraDocuments/1.0" },
    });
    if (res.ok) {
      const j = (await res.json()) as { title?: string; extract?: string; content_urls?: { desktop?: { page?: string } }; originalimage?: { source?: string }; description?: string };
      if (j.extract) {
        const url = j.content_urls?.desktop?.page ?? "";
        references.push({ id: "r1", title: j.title ?? spec.topic, url, source: "Wikipédia (pt)" });
        parts.push(`[r1] ${j.title}: ${j.extract}`);
        if (j.originalimage?.source) {
          images.push({ id: "img1", url: j.originalimage.source, title: j.title ?? spec.topic, source: url, license: "Ver página de origem (Wikimedia Commons)", description: j.description });
        }
      }
    }
  } catch { /* segue com a busca web */ }
  const web = await research([`${spec.topic}`, `${spec.topic} resumo ${spec.level === "fundamental" ? "escola" : "história causas consequências"}`], 5);
  for (const h of web.hits.slice(0, 6)) {
    const id = `r${references.length + 1}`;
    references.push({ id, title: h.title, url: h.url, source: h.domain });
    parts.push(`[${id}] ${h.title}: ${h.snippet}`);
  }
  return { references, material: parts.join("\n"), images };
}

/* ───────────── Planning Engine ───────────── */
type PlanJson = { title?: string; subtitle?: string; objective?: string; chapters?: { title?: string; objective?: string; outline?: string[] }[] };

export async function planDocument(spec: DocSpec, userId: string | null, material: string): Promise<Pick<DocumentModel, "metadata" | "chapters">> {
  const raw = await ai(
    userId,
    `Planeje o esqueleto de uma ${spec.kind} sobre "${spec.topic}" para ${spec.audience}.`,
    `Pedagogia: ${pedagogy(spec.level)}
Crie ${spec.targetChapters} a ${spec.targetChapters + 3} capítulos em sequência de aprendizagem (contexto → conceitos → desenvolvimento → consequências → debates/aplicações → revisão), cada um com objetivo e 3 a 5 subtópicos.
Formato: {"title":"","subtitle":"","objective":"","chapters":[{"title":"","objective":"","outline":["",""]}]}`,
    material,
  );
  const plan = parseJson<PlanJson>(raw);
  const chapters = (plan?.chapters ?? [])
    .map((c, i): Chapter => ({
      id: `c${i + 1}`,
      title: str(c.title, 120).replace(/^\s*(?:cap[ií]tulo\s*)?\d+\s*[.)\-:–]\s*/i, ""),
      objective: str(c.objective, 400),
      outline: (c.outline ?? []).map((o) => str(o, 160)).filter(Boolean).slice(0, 6),
      intro: "", sections: [], summary: "", visuals: [], images: [], referenceIds: [], status: "planned",
    }))
    .filter((c) => c.title && c.outline.length >= 2);
  if (chapters.length < Math.min(5, spec.targetChapters)) {
    throw new EngineError("PLANNING", raw ? "O planejamento não gerou capítulos suficientes." : "A inteligência da Nexora não respondeu ao planejamento.");
  }
  return {
    metadata: {
      title: str(plan?.title, 140) || spec.title,
      subtitle: str(plan?.subtitle, 200) || `${spec.kind === "apostila" ? "Apostila" : "Material"} para ${spec.audience}`,
      objective: str(plan?.objective, 600),
      audience: spec.audience,
      level: spec.level,
      createdAt: new Date().toISOString(),
    },
    chapters: chapters.slice(0, 14),
  };
}

/* ───────────── Content Engine (um capítulo por vez) ───────────── */
type ChapterJson = {
  intro?: string;
  sections?: { heading?: string; body?: string; example?: string; curiosity?: string }[];
  summary?: string;
  timeline?: { label?: string; text?: string }[];
  table?: { title?: string; headers?: string[]; rows?: string[][] };
  highlight?: string;
  sources?: string[];
};



export function chapterChars(c: Chapter) {
  return c.intro.length + c.summary.length + c.sections.reduce((n, s) => n + s.heading.length + s.body.length + (s.example?.length ?? 0), 0);
}

export async function writeChapter(spec: DocSpec, model: DocumentModel, chapter: Chapter, userId: string | null, material: string, fix?: string): Promise<Chapter> {
  const pos = model.chapters.findIndex((c) => c.id === chapter.id) + 1;
  const raw = await ai(
    userId,
    `Escreva o capítulo ${pos} ("${chapter.title}") da apostila "${model.metadata.title}" (${spec.audience}). Objetivo: ${chapter.objective}. Subtópicos: ${chapter.outline.join("; ")}.`,
    `Pedagogia: ${pedagogy(spec.level)}
Escreva uma seção para cada subtópico, cada body com 2 a 3 parágrafos explicativos (mínimo 450 caracteres), com exemplo concreto quando útil.
Não repita conteúdo de outros capítulos: ${model.chapters.filter((c) => c.id !== chapter.id).map((c) => c.title).join("; ")}.
Nunca invente datas, números ou citações; use o material de pesquisa e conhecimento consolidado. Em "sources" liste os ids [rN] do material realmente usados.
Inclua "timeline" apenas se houver sequência cronológica real, "table" apenas se houver comparação útil.
${fix ? `CORREÇÃO OBRIGATÓRIA: ${fix}` : ""}
Formato: {"intro":"","sections":[{"heading":"","body":"","example":"","curiosity":""}],"summary":"","timeline":[{"label":"","text":""}],"table":{"title":"","headers":[""],"rows":[[""]]},"highlight":"","sources":["r1"]}`,
    material,
  );
  const j = parseJson<ChapterJson>(raw);
  if (!j) throw new EngineError("CREATING", raw ? `Capítulo "${chapter.title}" veio em formato inválido.` : "A inteligência da Nexora não respondeu.");
  const visuals: Visual[] = [];
  const tl = (j.timeline ?? []).map((t) => ({ label: str(t.label, 40), text: str(t.text, 220) })).filter((t) => t.label && t.text);
  if (tl.length >= 3) visuals.push({ kind: "timeline", title: `Linha do tempo — ${chapter.title}`, items: tl.slice(0, 10) });
  const headers = (j.table?.headers ?? []).map((h) => str(h, 40)).filter(Boolean).slice(0, 4);
  const rows = (j.table?.rows ?? []).map((r) => r.map((c) => str(c, 120)).slice(0, headers.length)).filter((r) => r.length === headers.length).slice(0, 8);
  if (headers.length >= 2 && rows.length >= 2) visuals.push({ kind: "table", title: str(j.table?.title, 100) || chapter.title, headers, rows });
  if (str(j.highlight)) visuals.push({ kind: "highlight", title: "Destaque", text: str(j.highlight, 500) });
  const next: Chapter = {
    ...chapter,
    intro: str(j.intro, 1500),
    sections: (j.sections ?? []).map((s) => ({ heading: str(s.heading, 140), body: str(s.body, 3500), example: str(s.example, 800) || undefined, curiosity: str(s.curiosity, 500) || undefined })).filter((s) => s.heading && s.body),
    summary: str(j.summary, 1200),
    visuals,
    referenceIds: (j.sources ?? []).filter((s) => model.references.some((r) => r.id === s)),
    status: "written",
  };
  next.fingerprint = chapterFingerprint(next);
  return next;
}

/* ───────────── Exercise Engine ───────────── */
type ExJson = { exercises?: { type?: string; prompt?: string; options?: string[]; answer?: string; chapter?: number }[] };

export async function createExercises(spec: DocSpec, model: DocumentModel, userId: string | null): Promise<Exercise[]> {
  const digest = model.chapters.map((c, i) => `${i + 1}. ${c.title}: ${c.summary}`).join("\n");
  const raw = await ai(
    userId,
    `Crie exercícios para a apostila "${model.metadata.title}" (${spec.audience}).`,
    `Pedagogia: ${pedagogy(spec.level)}
Crie de 12 a 16 exercícios progressivos baseados SOMENTE nos capítulos abaixo, misturando: objetiva (4 alternativas A-D), discursiva, vf, associacao, interpretacao. Cada um com resposta/gabarito comentado e o número do capítulo relacionado.
Capítulos:\n${digest}
Formato: {"exercises":[{"type":"objetiva","prompt":"","options":["A) ","B) ","C) ","D) "],"answer":"","chapter":1}]}`,
  );
  const j = parseJson<ExJson>(raw);
  const types = ["objetiva", "discursiva", "vf", "associacao", "interpretacao"] as const;
  return (j?.exercises ?? [])
    .map((e, i): Exercise => ({
      id: `e${i + 1}`,
      type: (types as readonly string[]).includes(e.type ?? "") ? (e.type as Exercise["type"]) : "discursiva",
      prompt: str(e.prompt, 900),
      options: Array.isArray(e.options) ? e.options.map((o) => str(o, 200)).filter(Boolean).slice(0, 5) : undefined,
      answer: str(e.answer, 900),
      chapterId: model.chapters[Math.max(0, Math.min(model.chapters.length - 1, (e.chapter ?? 1) - 1))]?.id ?? "c1",
    }))
    .filter((e) => e.prompt && e.answer);
}

/* ───────────── Mind Map Engine ───────────── */
export function buildMindMap(model: DocumentModel): MindNode {
  return {
    label: model.metadata.title,
    children: model.chapters.map((c) => ({
      label: c.title,
      children: (c.sections.length ? c.sections.map((s) => s.heading) : c.outline).slice(0, 4).map((l) => ({ label: l })),
    })),
  };
}

/* ───────────── Image Engine ───────────── */
export async function findChapterImage(spec: DocSpec, chapter: Chapter): Promise<ImageAsset | null> {
  try {
    const q = `${spec.topic} ${chapter.title}`.slice(0, 120);
    const res = await fetch(`https://pt.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch=${encodeURIComponent(q)}&gsrlimit=1&prop=pageimages|info&inprop=url&piprop=thumbnail&pithumbsize=900`, {
      headers: { "user-agent": "NexoraDocuments/1.0" },
    });
    if (!res.ok) return null;
    const j = (await res.json()) as { query?: { pages?: Record<string, { title?: string; fullurl?: string; thumbnail?: { source?: string } }> } };
    const page = Object.values(j.query?.pages ?? {})[0];
    const src = page?.thumbnail?.source;
    if (!src || !/\.(jpe?g)$/i.test(src)) return null; // PDF-1.4 embute JPEG (DCT)
    return { id: `img-${chapter.id}`, url: src, title: page?.title ?? chapter.title, source: page?.fullurl ?? "", license: "Wikimedia Commons — ver página de origem", description: `Ilustração para "${chapter.title}"` };
  } catch {
    return null;
  }
}
