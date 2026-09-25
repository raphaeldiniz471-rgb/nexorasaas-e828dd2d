/**
 * Engines do Nexora Document Creation System — 100% nativos (sem IA externa).
 * Research → Planning → Content → Exercise → Mind Map → Image.
 * Todo texto é extraído de fontes públicas pesquisadas (Wikipédia pt),
 * organizado por regras determinísticas. Nada é inventado.
 */
import { pedagogy } from "./brain";
import type { Chapter, DocSpec, DocumentModel, Exercise, ImageAsset, MindNode, Reference, Visual } from "./model";
import { chapterFingerprint } from "./model";

export class EngineError extends Error {
  constructor(public stage: string, message: string) { super(message); }
}

const UA = { "user-agent": "NexoraDocuments/1.0 (https://mynexora.org)" };
const WIKI = "https://pt.wikipedia.org/w/api.php";
const SKIP = /^(refer[eê]ncias|notas|bibliografia|ver tamb[eé]m|liga[cç][oõ]es externas|leitura adicional|fontes|galeria|notas e refer[eê]ncias|citações)$/i;

/** Seção de material pesquisado. */
export type SourceSection = { key: string; title: string; ref: string; parts: { heading: string; text: string }[] };
type Material = { sections: SourceSection[] };

const clean = (s: string) => s.replace(/\s+/g, " ").replace(/\s([,.;:])/g, "$1").trim();

function parseExtract(title: string, ref: string, extract: string): SourceSection[] {
  const out: SourceSection[] = [];
  let cur: SourceSection = { key: `${ref}:intro`, title: "Introdução", ref, parts: [{ heading: title, text: "" }] };
  const flush = () => {
    cur.parts = cur.parts.map((p) => ({ heading: p.heading, text: p.text.trim() })).filter((p) => p.text.length > 120);
    if (cur.parts.length && !SKIP.test(cur.title)) out.push(cur);
  };
  for (const line of extract.split(/\n/)) {
    const h2 = line.match(/^==\s*([^=].*?)\s*==$/);
    const h3 = line.match(/^={3,}\s*(.+?)\s*={3,}$/);
    if (h2) { flush(); cur = { key: `${ref}:${h2[1]}`, title: h2[1], ref, parts: [{ heading: h2[1], text: "" }] }; continue; }
    if (h3) { cur.parts.push({ heading: h3[1], text: "" }); continue; }
    if (line.trim()) cur.parts[cur.parts.length - 1].text += `${line.trim()}\n`;
  }
  flush();
  return out;
}

async function wikiJson<T>(params: Record<string, string>): Promise<T | null> {
  try {
    const q = new URLSearchParams({ format: "json", origin: "*", ...params });
    const res = await fetch(`${WIKI}?${q}`, { headers: UA });
    return res.ok ? ((await res.json()) as T) : null;
  } catch { return null; }
}

/* ───────────── Research Engine ───────────── */
export async function researchTopic(spec: DocSpec): Promise<{ references: Reference[]; material: string; images: ImageAsset[] }> {
  const search = await wikiJson<{ query?: { search?: { title: string }[] } }>({ action: "query", list: "search", srsearch: spec.topic, srlimit: "5" });
  const titles = [...new Set([spec.topic, ...(search?.query?.search ?? []).map((s) => s.title)])].slice(0, 5);
  const references: Reference[] = [];
  const images: ImageAsset[] = [];
  const sections: SourceSection[] = [];
  const seen = new Set<string>();
  for (const t of titles) {
    if (references.length >= 4) break;
    const j = await wikiJson<{ query?: { pages?: Record<string, { title?: string; extract?: string; fullurl?: string; missing?: string; original?: { source?: string } }> } }>({
      action: "query", prop: "extracts|info|pageimages", explaintext: "1", exsectionformat: "wiki", inprop: "url", piprop: "original", redirects: "1", titles: t,
    });
    const page = Object.values(j?.query?.pages ?? {})[0];
    if (!page || page.missing !== undefined || !page.extract || page.extract.length < 800 || seen.has(page.title ?? "")) continue;
    if (/pode referir-se|desambigua/i.test(page.extract.slice(0, 300))) continue;
    // relacionados: só conteúdo de estudo (fora obras, discos, filmes, clubes etc.)
    if (references.length > 0 && /\((?:(á|a)lbum|filme|can(ç|c)[aã]o|banda|telenovela|s[eé]rie|jogo|livro|clube|revista|pe(ç|c)a|single|programa)/i.test(page.title ?? "")) continue;
    if (references.length > 0) {
      const tn = norm(page.title ?? "");
      const words = norm(spec.topic).split(" ").filter((w) => w.length > 3);
      if (!words.every((w) => tn.includes(w))) continue;
    }
    seen.add(page.title ?? "");
    const id = `r${references.length + 1}`;
    references.push({ id, title: page.title ?? t, url: page.fullurl ?? "", source: "Wikipédia (pt)" });
    const parsed = parseExtract(page.title ?? t, id, page.extract);
    // artigos relacionados entram como capítulo único (sua introdução + seções curtas)
    if (references.length > 1) {
      const intro = parsed[0];
      if (intro) sections.push({ ...intro, key: `${id}:main`, title: page.title ?? t });
    } else sections.push(...parsed);
    const img = page.original?.source;
    if (img && /\.jpe?g$/i.test(img)) images.push({ id: `img${images.length + 1}`, url: img, title: page.title ?? t, source: page.fullurl ?? "", license: "Wikimedia Commons — ver página de origem" });
  }
  if (!sections.length) throw new EngineError("RESEARCHING", `Não encontrei material confiável sobre "${spec.topic}". Tente escrever o tema de outra forma.`);
  return { references, material: JSON.stringify({ sections } satisfies Material), images };
}

function readMaterial(material: string): SourceSection[] {
  try { return (JSON.parse(material) as Material).sections ?? []; } catch { return []; }
}
const sectionText = (s: SourceSection) => s.parts.map((p) => p.text).join("\n");

/* ───────────── Planning Engine ───────────── */
export async function planDocument(spec: DocSpec, _userId: string | null, material: string): Promise<Pick<DocumentModel, "metadata" | "chapters">> {
  const src = readMaterial(material).filter((s) => sectionText(s).length >= 500);
  if (src.length < 2) throw new EngineError("PLANNING", `O material encontrado sobre "${spec.topic}" é pequeno demais para uma apostila.`);
  const chapters: Chapter[] = src.slice(0, 12).map((s, i) => ({
    id: `c${i + 1}`,
    title: i === 0 && s.title === "Introdução" ? `Introdução: ${spec.topic}` : s.title,
    objective: `Compreender ${i === 0 ? "o tema" : s.title.toLowerCase()} a partir das fontes pesquisadas.`,
    outline: [s.key, ...s.parts.map((p) => p.heading)].slice(0, 7),
    intro: "", sections: [], summary: "", visuals: [], images: [], referenceIds: [s.ref], status: "planned",
  }));
  return {
    metadata: {
      title: spec.title,
      subtitle: `${spec.kind === "apostila" ? "Apostila" : "Material"} para ${spec.audience}`,
      objective: `Estudar ${spec.topic} de forma organizada. ${pedagogy(spec.level).split(".")[0]}.`,
      audience: spec.audience,
      level: spec.level,
      createdAt: new Date().toISOString(),
    },
    chapters,
  };
}

/* ───────────── Content Engine (extrativo, um capítulo por vez) ───────────── */
export function chapterChars(c: Chapter) {
  return c.intro.length + c.summary.length + c.sections.reduce((n, s) => n + s.heading.length + s.body.length + (s.example?.length ?? 0), 0);
}

export function sentences(text: string): string[] {
  return clean(text)
    .split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9"(])/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 40 && s.length <= 420);
}

const YEAR = /\b(1[0-9]{3}|20[0-2][0-9])\b/;
function score(s: string, topicWords: string[]): number {
  const l = s.toLowerCase();
  let v = 0;
  if (YEAR.test(s)) v += 3;
  v += (s.match(/\s[A-ZÁÉÍÓÚÂÊÔ][a-záéíóúâêôãõç]+/g) ?? []).length * 0.6;
  for (const w of topicWords) if (l.includes(w)) v += 2;
  if (/\b(porque|devido|causa|consequ|resultou|levou|permitiu|portanto)\w*/i.test(s)) v += 2;
  if (/\b(é|são|foi|foram) (um|uma|o|a|os|as)\b/.test(l)) v += 1.5;
  return v - Math.abs(s.length - 180) / 200;
}

function norm(s: string) { return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, ""); }

export async function writeChapter(spec: DocSpec, model: DocumentModel, chapter: Chapter, _userId: string | null, material: string, _fix?: string): Promise<Chapter> {
  const src = readMaterial(material).find((s) => s.key === chapter.outline[0]);
  if (!src) throw new EngineError("CREATING", `Material do capítulo "${chapter.title}" não encontrado.`);
  const topicWords = norm(`${spec.topic} ${chapter.title}`).split(" ").filter((w) => w.length > 3);
  const used = new Set<string>();
  const uniq = (list: string[]) => list.filter((s) => { const k = norm(s).slice(0, 80); if (used.has(k)) return false; used.add(k); return true; });

  const sections = src.parts.flatMap((p) => {
    const paras = p.text.split(/\n+/).map(clean).filter((x) => x.length > 60);
    const chunks: string[][] = [[]];
    for (const para of paras) {
      const last = chunks[chunks.length - 1];
      if (last.join(" ").length > 1400) chunks.push([para]); else last.push(para);
    }
    return chunks.filter((c) => c.length).map((c, i) => {
      const body = uniq(c.flatMap((para) => [para])).join("\n\n");
      const base = p.heading === src.title || p.heading === "Introdução" ? `Panorama de ${chapter.title.replace(/^Introdução:\s*/, "")}` : p.heading;
      return { heading: i === 0 ? base : `${base} — parte ${i + 1}`, body };
    }).filter((s) => s.body.length > 80);
  }).slice(0, 8);

  const all = sentences(sectionText(src));
  const ranked = [...all].sort((a, b) => score(b, topicWords) - score(a, topicWords));
  const intro = all.slice(0, 2).join(" ");
  const summaryPts = ranked.slice(0, 4);
  const visuals: Visual[] = [];
  const dated = all
    .map((s) => ({ s, y: Number(s.match(YEAR)?.[1]) }))
    .filter((x) => x.y)
    .sort((a, b) => a.y - b.y)
    .filter((x, i, arr) => i === 0 || arr[i - 1].y !== x.y);
  if (dated.length >= 3) visuals.push({ kind: "timeline", title: `Linha do tempo — ${chapter.title}`, items: dated.slice(0, 8).map((x) => ({ label: String(x.y), text: x.s.slice(0, 220) })) });
  if (ranked[0]) visuals.push({ kind: "highlight", title: "Ponto-chave", text: ranked[0].slice(0, 500) });

  const next: Chapter = {
    ...chapter,
    intro,
    sections: sections.length >= 2 ? sections : [...sections, { heading: `Pontos-chave: ${chapter.title}`, body: summaryPts.map((s) => `- ${s}`).join("\n") }],
    summary: summaryPts.map((s) => `- ${s}`).join("\n"),
    visuals,
    referenceIds: [src.ref],
    status: "written",
  };
  next.fingerprint = chapterFingerprint(next);
  return next;
}

/* ───────────── Exercise Engine (por regras, a partir do texto) ───────────── */
function pickTerm(s: string): string | null {
  const y = s.match(YEAR)?.[1];
  if (y) return y;
  const names = s.slice(1).match(/\b[A-ZÁÉÍÓÚÂÊÔ][a-záéíóúâêôãõç]{3,}(?:\s(?:de|da|do|dos|das)?\s?[A-ZÁÉÍÓÚÂÊÔ][a-záéíóúâêôãõç]+)*/g);
  return names?.sort((a, b) => b.length - a.length)[0] ?? null;
}

export async function createExercises(_spec: DocSpec, model: DocumentModel, _userId: string | null): Promise<Exercise[]> {
  const out: Exercise[] = [];
  const add = (e: Omit<Exercise, "id">) => out.push({ ...e, id: `e${out.length + 1}` });
  for (const c of model.chapters) {
    const pool = sentences(c.sections.map((s) => s.body).join(" "));
    const withTerm = pool.map((s) => ({ s, t: pickTerm(s) })).filter((x): x is { s: string; t: string } => !!x.t && x.s.length < 300);
    const a = withTerm[0];
    if (a) add({ type: "interpretacao", prompt: `Complete a lacuna (capítulo "${c.title}"): ${a.s.replace(a.t, "________")}`, answer: `${a.t}. Trecho original: "${a.s}"`, chapterId: c.id });
    const yearSent = withTerm.find((x) => /^\d{4}$/.test(x.t) && x !== a);
    if (yearSent) {
      const falseYear = String(Number(yearSent.t) + (out.length % 2 ? 50 : -30));
      add({ type: "vf", prompt: `Verdadeiro ou falso? ${yearSent.s.replace(yearSent.t, falseYear)}`, answer: `Falso. O ano correto é ${yearSent.t}: "${yearSent.s}"`, chapterId: c.id });
    } else if (withTerm[1]) {
      add({ type: "vf", prompt: `Verdadeiro ou falso? ${withTerm[1].s}`, answer: `Verdadeiro, conforme o capítulo "${c.title}".`, chapterId: c.id });
    }
    add({ type: "discursiva", prompt: `Explique com suas palavras as ideias principais do capítulo "${c.title}".`, answer: `Resposta esperada deve mencionar: ${c.summary.replace(/^- /gm, "").split("\n").slice(0, 2).join(" ")}`, chapterId: c.id });
  }
  const events = model.chapters.flatMap((c) => c.visuals.flatMap((v) => (v.kind === "timeline" ? v.items.map((it) => ({ ...it, c: c.id })) : [])));
  for (let i = 0; i + 1 < events.length && i < 8; i += 3) {
    const [x, y] = [events[i], events[i + 1]];
    if (x.label === y.label) continue;
    const first = Number(x.label) < Number(y.label) ? x : y;
    add({ type: "objetiva", prompt: "Qual destes acontecimentos ocorreu primeiro?", options: [`A) ${x.text.slice(0, 160)}`, `B) ${y.text.slice(0, 160)}`], answer: `${first === x ? "A" : "B"} — ocorreu em ${first.label}.`, chapterId: x.c });
  }
  return out.slice(0, 24);
}

/* ───────────── Mind Map Engine ───────────── */
export function buildMindMap(model: DocumentModel): MindNode {
  return {
    label: model.metadata.title,
    children: model.chapters.map((c) => ({
      label: c.title,
      children: c.sections.filter((s) => !/ — parte \d+$/.test(s.heading)).map((s) => s.heading).slice(0, 4).map((l) => ({ label: l })),
    })),
  };
}

/* ───────────── Image Engine ───────────── */
export async function findChapterImage(spec: DocSpec, chapter: Chapter): Promise<ImageAsset | null> {
  const q = `${spec.topic} ${chapter.title.replace(/^Introdução:\s*/, "")}`.slice(0, 120);
  const j = await wikiJson<{ query?: { pages?: Record<string, { title?: string; fullurl?: string; thumbnail?: { source?: string } }> } }>({
    action: "query", generator: "search", gsrsearch: q, gsrlimit: "1", prop: "pageimages|info", inprop: "url", piprop: "thumbnail", pithumbsize: "900",
  });
  const page = Object.values(j?.query?.pages ?? {})[0];
  const src = page?.thumbnail?.source;
  if (!src || !/\.(jpe?g)$/i.test(src)) return null; // PDF-1.4 embute JPEG (DCT)
  return { id: `img-${chapter.id}`, url: src, title: page?.title ?? chapter.title, source: page?.fullurl ?? "", license: "Wikimedia Commons — ver página de origem", description: `Ilustração para "${chapter.title}"` };
}
