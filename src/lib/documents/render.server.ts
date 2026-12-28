/**
 * Design System + Page Planner + Layout Engine + Render Engine + PDF Engine.
 * Gera PDF-1.4 compatível com Worker (sem binários nativos), com imagens JPEG
 * embutidas (DCT), links internos, cabeçalho/rodapé e numeração.
 */
import type { Chapter, DocumentModel, MindNode, Visual } from "./model";

/* ───────────── Design System ───────────── */
export const DS = {
  W: 595, H: 842, M: 56, TOP: 842 - 78, BOTTOM: 64,
  color: { ink: "0.11 0.11 0.16", muted: "0.42 0.43 0.5", primary: "0.13 0.23 0.52", accent: "0.87 0.55 0.13", soft: "0.93 0.95 0.99", line: "0.78 0.82 0.9", white: "1 1 1" },
  size: { h1: 26, h2: 18, h3: 13, body: 10.5, small: 8.5 },
  lead: 1.45,
};

export type PageType =
  | "capa" | "sumario" | "apresentacao" | "mapa" | "aula" | "texto_imagem" | "timeline" | "tabela"
  | "resumo" | "exercicios" | "gabarito" | "referencias" | "conclusao";

export type PlannedPage = { type: PageType; label: string; chapterId?: string };
export type RenderedPage = { type: PageType; label: string; ops: string[]; links: { rect: number[]; anchor: string }[]; anchors: string[]; images: string[]; fill: number };
export type EmbeddedImage = { key: string; width: number; height: number; data: string /* binary string */; gray?: boolean };

/* ───────────── Texto ───────────── */
function winAnsi(v: string) {
  return String(v ?? "").replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, "-").replace(/\u2026/g, "...").replace(/[*#`_]/g, "").replace(/[^\n\x20-\xFF]/g, "");
}
const esc = (t: string) => t.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
export function wrap(text: string, width: number, size: number, bold = false): string[] {
  const max = Math.max(6, Math.floor(width / (size * (bold ? 0.56 : 0.5))));
  const out: string[] = [];
  for (const para of winAnsi(text).split(/\n/)) {
    let cur = "";
    for (const w0 of para.split(/\s+/).filter(Boolean)) {
      for (const w of w0.match(new RegExp(`.{1,${max}}`, "g")) ?? [w0]) {
        if (`${cur} ${w}`.trim().length > max) { if (cur) out.push(cur); cur = w; } else cur = `${cur} ${w}`.trim();
      }
    }
    out.push(cur);
  }
  return out.filter((l, i, a) => l || (i > 0 && a[i - 1]));
}

/* ───────────── Layout Engine (fluxo com quebra automática) ───────────── */
class Flow {
  pages: RenderedPage[] = [];
  page!: RenderedPage;
  y = DS.TOP;
  constructor(private label: string, private type: PageType) { this.newPage(); }
  newPage(type = this.type) {
    this.page = { type, label: this.label, ops: [], links: [], anchors: [], images: [], fill: 0 };
    this.pages.push(this.page);
    this.y = DS.TOP;
  }
  ensure(h: number) { if (this.y - h < DS.BOTTOM) this.newPage(); }
  text(x: number, y: number, size: number, value: string, bold = false, rgb = DS.color.ink) {
    this.page.ops.push(`BT ${rgb} rg /${bold ? "F2" : "F1"} ${size} Tf ${x.toFixed(1)} ${y.toFixed(1)} Td (${esc(winAnsi(value))}) Tj ET`);
  }
  para(value: string, opts: { size?: number; bold?: boolean; rgb?: string; indent?: number; gap?: number } = {}) {
    const size = opts.size ?? DS.size.body;
    const x = DS.M + (opts.indent ?? 0);
    const lh = size * DS.lead;
    for (const line of wrap(value, DS.W - DS.M - x, size, opts.bold)) {
      this.ensure(lh);
      this.text(x, this.y, size, line, opts.bold, opts.rgb);
      this.y -= lh;
      this.page.fill += lh;
    }
    this.y -= opts.gap ?? 6;
  }
  heading(value: string, size = DS.size.h2) {
    // Evita título órfão no fim da página: exige espaço para o título + ~4 linhas.
    this.ensure(size * 3 + DS.size.body * DS.lead * 4);
    this.para(value, { size, bold: true, rgb: DS.color.primary, gap: 4 });
    this.page.ops.push(`${DS.color.accent} rg ${DS.M} ${this.y + 2} 42 2.5 re f`);
    this.y -= 10;
  }
  box(lines: string[], title: string, fill = DS.color.soft) {
    const size = DS.size.body, lh = size * DS.lead;
    const wrapped = lines.flatMap((l) => wrap(l, DS.W - 2 * DS.M - 24, size));
    const h = 26 + wrapped.length * lh + 10;
    if (h > DS.TOP - DS.BOTTOM) { this.heading(title, DS.size.h3); wrapped.forEach((l) => this.para(l, { gap: 0 })); return; }
    this.ensure(h);
    this.page.ops.push(`${fill} rg ${DS.M} ${this.y - h + 12} ${DS.W - 2 * DS.M} ${h} re f`, `${DS.color.primary} rg ${DS.M} ${this.y - h + 12} 3 ${h} re f`);
    this.text(DS.M + 12, this.y - 4, DS.size.h3, title, true, DS.color.primary);
    let y = this.y - 22;
    for (const l of wrapped) { this.text(DS.M + 12, y, size, l); y -= lh; }
    this.y -= h + 8;
    this.page.fill += h;
  }
  anchor(id: string) { this.page.anchors.push(id); }
}

/* ───────────── Visual Engine (render) ───────────── */
function renderVisual(f: Flow, v: Visual) {
  if (v.kind === "flow") {
    f.heading(v.title, DS.size.h3);
    v.steps.forEach((step, i) => {
      const lines = wrap(step, DS.W - 2 * DS.M - 60, DS.size.body);
      const h = lines.length * 14 + 16;
      f.ensure(h + 14);
      const top = f.y + 10;
      f.page.ops.push(`${DS.color.soft} rg ${DS.color.primary} RG 0.8 w ${DS.M + 30} ${top - h} ${DS.W - 2 * DS.M - 30} ${h} re B`);
      f.page.ops.push(`${DS.color.primary} rg ${DS.M} ${top - h / 2 - 10} 20 20 re f`);
      f.text(DS.M + (i + 1 > 9 ? 3 : 7), top - h / 2 - 4, 10, String(i + 1), true, DS.color.white);
      lines.forEach((l, j) => f.text(DS.M + 40, top - 16 - j * 14, DS.size.body, l));
      f.y = top - h - 4;
      if (i < v.steps.length - 1) { f.page.ops.push(`${DS.color.accent} RG 1.5 w ${DS.M + 10} ${f.y + 4} m ${DS.M + 10} ${f.y - 6} l S`); f.y -= 10; }
      f.page.fill += h + 14;
    });
    f.y -= 10;
    return;
  }
  if (v.kind === "highlight") return f.box([v.text], v.title, "0.99 0.95 0.88");
  if (v.kind === "timeline") {
    f.ensure(120);
    f.heading(v.title, DS.size.h3);
    for (const it of v.items) {
      const lines = wrap(it.text, DS.W - DS.M * 2 - 110, DS.size.body);
      const h = Math.max(22, lines.length * 15 + 8);
      f.ensure(h);
      const x = DS.M + 70;
      f.page.ops.push(`${DS.color.line} RG 1.5 w ${x} ${f.y + 8} m ${x} ${f.y - h + 8} l S`, `${DS.color.accent} rg ${x - 4} ${f.y - 1} 8 8 re f`);
      f.text(DS.M, f.y, DS.size.body, it.label.slice(0, 12), true, DS.color.primary);
      let y = f.y;
      for (const l of lines) { f.text(x + 14, y, DS.size.body, l); y -= 15; }
      f.y -= h;
    }
    f.y -= 8;
    return;
  }
  f.ensure(110);
  f.heading(v.title, DS.size.h3);
  const cols = v.headers.length, cw = (DS.W - 2 * DS.M) / cols;
  const row = (cells: string[], head: boolean) => {
    const wrapped = cells.map((c) => wrap(c, cw - 10, DS.size.small + 0.5, head));
    const h = Math.max(...wrapped.map((w) => w.length)) * 12 + 10;
    f.ensure(h);
    f.page.ops.push(`${head ? DS.color.primary : DS.color.soft} rg ${DS.M} ${f.y - h + 10} ${DS.W - 2 * DS.M} ${h} re f`, `${DS.color.line} RG 0.5 w ${DS.M} ${f.y - h + 10} ${DS.W - 2 * DS.M} ${h} re S`);
    wrapped.forEach((w, i) => w.forEach((l, j) => f.text(DS.M + i * cw + 5, f.y - j * 12, DS.size.small + 0.5, l, head, head ? DS.color.white : DS.color.ink)));
    f.y -= h;
  };
  row(v.headers, true);
  v.rows.forEach((r) => row(r, false));
  f.y -= 12;
}

/* ───────────── Mind Map (visual) ───────────── */
function renderMindMap(root: MindNode, chapters: Chapter[]): RenderedPage[] {
  const per = 6;
  const kids = root.children ?? [];
  const n = Math.max(1, Math.ceil(kids.length / per));
  return Array.from({ length: n }, (_, pi) => {
    const f = new Flow("Mapa mental", "mapa");
    const p = f.page;
    f.text(DS.M, DS.H - 50, DS.size.small, `MAPA MENTAL ${pi + 1}/${n} - toque em um ramo para abrir o capítulo`, false, DS.color.muted);
    const cx = DS.W / 2, cy = DS.H / 2;
    const sub = kids.slice(pi * per, pi * per + per);
    const pos = [[150, 690], [445, 690], [108, 421], [487, 421], [150, 150], [445, 150]];
    p.ops.push(`${DS.color.line} RG 1.4 w`);
    sub.forEach((_, i) => p.ops.push(`${cx} ${cy} m ${pos[i][0]} ${pos[i][1]} l S`));
    p.ops.push(`${DS.color.primary} rg ${cx - 95} ${cy - 40} 190 80 re f`);
    wrap(root.label, 170, 12, true).slice(0, 4).forEach((l, i) => f.text(cx - l.length * 3.2, cy + 14 - i * 15, 12, l, true, DS.color.white));
    sub.forEach((k, i) => {
      const [x, y] = pos[i];
      const idx = pi * per + i;
      const lines = [...wrap(`${idx + 1}. ${k.label}`, 150, 9.5, true).slice(0, 3), ...(k.children ?? []).slice(0, 4).flatMap((c) => wrap(`- ${c.label}`, 150, 8).slice(0, 1))];
      const h = 16 + lines.length * 11.5;
      p.ops.push(`${DS.color.soft} rg ${DS.color.primary} RG 0.8 w ${x - 85} ${y - h / 2} 170 ${h} re B`);
      lines.forEach((l, j) => f.text(x - 78, y + h / 2 - 14 - j * 11.5, j < 3 && !l.startsWith("-") ? 9.5 : 8, l, !l.startsWith("-"), l.startsWith("-") ? DS.color.muted : DS.color.primary));
      if (chapters[idx]) p.links.push({ rect: [x - 85, y - h / 2, x + 85, y + h / 2], anchor: `ch:${chapters[idx].id}` });
    });
    if (pi === 0) f.anchor("map");
    return p;
  });
}

/* ───────────── Page Planner ───────────── */
export function planPages(model: DocumentModel): PlannedPage[] {
  const compact = model.spec.composition === "avaliacao" || model.spec.kind === "resumo";
  const pages: PlannedPage[] = [{ type: "capa", label: "Capa" }];
  if (!compact) pages.push({ type: "sumario", label: "Sumário" });
  pages.push({ type: "apresentacao", label: compact ? "Orientações" : model.spec.composition === "analitico" ? "Síntese executiva" : "Apresentação" });
  if (model.mindMap) pages.push({ type: "mapa", label: "Mapa mental" });
  for (const c of model.chapters) {
    pages.push({ type: c.images.length ? "texto_imagem" : "aula", label: c.title, chapterId: c.id });
    for (const v of c.visuals) if (v.kind !== "highlight") pages.push({ type: v.kind === "timeline" ? "timeline" : "tabela", label: v.title, chapterId: c.id });
    if (model.spec.composition === "didatico" || model.spec.kind === "revisao") pages.push({ type: "resumo", label: `Resumo — ${c.title}`, chapterId: c.id });
  }
  if (model.exercises.length) pages.push({ type: "exercicios", label: "Exercícios" }, { type: "gabarito", label: "Gabarito" });
  if (model.conclusion) pages.push({ type: "conclusao", label: "Conclusão" });
  if (model.references.length) pages.push({ type: "referencias", label: "Referências" });
  return pages;
}

/* ───────────── Render Engine (por página/capítulo) ───────────── */
export function renderChapter(model: DocumentModel, c: Chapter, index: number, imgs: Map<string, EmbeddedImage>, figNo = index + 1): RenderedPage[] {
  const f = new Flow(`Capítulo ${index + 1}`, c.images.length ? "texto_imagem" : "aula");
  f.anchor(`ch:${c.id}`);
  f.page.ops.push(`${DS.color.primary} rg 0 ${DS.H - 40} ${DS.W} 40 re f`);
  f.text(DS.M, DS.H - 26, DS.size.small, `CAPÍTULO ${index + 1}`, true, DS.color.white);
  const compact = model.spec.composition === "avaliacao" || model.spec.kind === "resumo";
  const returnAnchor = model.mindMap ? "map" : compact ? "cover" : "toc";
  f.page.links.push({ rect: [DS.W - 170, DS.H - 38, DS.W - DS.M, DS.H - 12], anchor: returnAnchor });
  f.text(DS.W - 160, DS.H - 26, DS.size.small, model.mindMap ? "< voltar ao mapa mental" : compact ? "< voltar ao início" : "< voltar ao sumário", true, DS.color.white);
  f.y = DS.TOP - 10;
  f.para(c.title, { size: DS.size.h1 - 4, bold: true, rgb: DS.color.primary, gap: 4 });
  if (c.objective) f.para(`Objetivo: ${c.objective}`, { size: DS.size.body, rgb: DS.color.muted, gap: 12 });
  if (c.intro) f.para(c.intro, { gap: 10 });
  const img = c.images[0] ? imgs.get(c.images[0].url) : undefined;
  if (img) {
    // Posicionamento: paisagem = largura total; retrato = centralizada e mais estreita; sempre em moldura com legenda.
    const a = c.images[0];
    const portrait = img.height > img.width * 1.05;
    const maxW = portrait ? 230 : DS.W - 2 * DS.M - 16, maxH = portrait ? 280 : 240;
    const s = Math.min(maxW / img.width, maxH / img.height, 1.6); // não amplia além de 160% (evita pixelização)
    const w = img.width * s, h = img.height * s; // escala uniforme: sem deformação
    const caption = wrap(`Figura ${figNo} - ${a.caption ?? a.title}`, DS.W - 2 * DS.M - 24, DS.size.small + 0.5, true).slice(0, 2);
    const credit = wrap(`Fonte: ${a.author ? `${a.author}, ` : ""}${a.origin === "wikimedia_commons" ? "Wikimedia Commons" : a.origin === "nexora" ? "Ilustração Nexora" : "Wikipédia"} (${a.license ?? "ver origem"})`, DS.W - 2 * DS.M - 24, DS.size.small).slice(0, 1);
    const boxH = h + 16 + caption.length * 11 + 14;
    f.ensure(boxH + 12);
    const x = DS.M + (DS.W - 2 * DS.M - w) / 2;
    f.page.ops.push(`${DS.color.soft} rg ${DS.M} ${(f.y - boxH).toFixed(1)} ${DS.W - 2 * DS.M} ${boxH.toFixed(1)} re f`);
    f.page.ops.push(`q ${w.toFixed(1)} 0 0 ${h.toFixed(1)} ${x.toFixed(1)} ${(f.y - 8 - h).toFixed(1)} cm /${img.key} Do Q`);
    f.page.images.push(img.key);
    let cy = f.y - 8 - h - 12;
    caption.forEach((l) => { f.text(DS.M + 12, cy, DS.size.small + 0.5, l, true, DS.color.primary); cy -= 11; });
    credit.forEach((l) => f.text(DS.M + 12, cy, DS.size.small, l, false, DS.color.muted));
    f.y -= boxH + 12;
    f.page.fill += boxH;
  }
  c.sections.forEach((s, i) => {
    f.heading(`${index + 1}.${i + 1} ${s.heading}`, DS.size.h3 + 1);
    f.para(s.body);
    if (s.example) f.box([s.example], "Exemplo");
    if (s.curiosity) f.box([s.curiosity], "Curiosidade", "0.99 0.95 0.88");
  });
  c.visuals.forEach((v) => renderVisual(f, v));
  if (c.summary) f.box([c.summary], "Resumo do capítulo");
  const refs = model.references.filter((r) => c.referenceIds.includes(r.id));
  if (refs.length) f.para(`Fontes: ${refs.map((r) => `${r.title} (${r.source})`).join("; ")}`, { size: DS.size.small, rgb: DS.color.muted });
  return f.pages;
}

/** Paleta de capa por disciplina (fundo, faixa). */
const COVER: Record<string, [string, string]> = {
  historia: ["0.36 0.16 0.12", "0.89 0.66 0.29"], biologia: ["0.07 0.33 0.24", "0.62 0.85 0.38"], geografia: ["0.05 0.30 0.42", "0.95 0.75 0.30"],
  fisica: ["0.10 0.14 0.38", "0.35 0.75 0.95"], quimica: ["0.28 0.10 0.36", "0.40 0.90 0.75"], matematica: ["0.12 0.20 0.45", "0.98 0.55 0.20"],
  portugues: ["0.42 0.10 0.20", "0.98 0.80 0.45"], filosofia: ["0.18 0.18 0.22", "0.85 0.72 0.45"], sociologia: ["0.30 0.20 0.10", "0.95 0.60 0.35"],
};
const SUBJECT_NAME: Record<string, string> = { historia: "HISTÓRIA", biologia: "BIOLOGIA", geografia: "GEOGRAFIA", fisica: "FÍSICA", quimica: "QUÍMICA", matematica: "MATEMÁTICA", portugues: "LÍNGUA PORTUGUESA", filosofia: "FILOSOFIA", sociologia: "SOCIOLOGIA" };
const LEVEL_NAME: Record<string, string> = { fundamental: "Nível fundamental", medio: "Nível médio", avancado: "Nível avançado" };

export type OutlineItem = { title: string; anchor: string };

export function renderDocumentPages(model: DocumentModel, imgs: Map<string, EmbeddedImage>, chapterCache: Record<string, RenderedPage[]> = {}): { pages: RenderedPage[]; chapterPages: Record<string, RenderedPage[]>; outline: OutlineItem[] } {
  // Passo 1 sem números no sumário; passo 2 com o número real de cada capítulo (o sumário tem o mesmo tamanho nos dois).
  const first = renderPass(model, imgs, chapterCache, null);
  const at = new Map<string, number>();
  first.pages.forEach((p, i) => p.anchors.forEach((a) => { if (!at.has(a)) at.set(a, i + 1); }));
  return renderPass(model, imgs, chapterCache, at);
}

function renderPass(model: DocumentModel, imgs: Map<string, EmbeddedImage>, chapterCache: Record<string, RenderedPage[]>, pageOf: Map<string, number> | null) {
  const out: RenderedPage[] = [];
  const outline: OutlineItem[] = [];
  const subject = model.spec.subject ?? "geral";
  const [bg, band] = COVER[subject] ?? [DS.color.primary, DS.color.accent];
  const profile = model.spec.composition ?? "didatico";
  // Capa
  const cover = new Flow("Capa", "capa");
  cover.anchor("cover");
  cover.page.ops.push(`${bg} rg 0 0 ${DS.W} ${DS.H} re f`);
  if (profile === "editorial") cover.page.ops.push(`${band} rg 0 0 18 ${DS.H} re f`, `${band} rg ${DS.M} 518 150 5 re f`);
  else if (profile === "referencia") cover.page.ops.push(`${band} rg 0 ${DS.H - 96} ${DS.W} 96 re f`, `${band} rg ${DS.W - 92} 0 92 ${DS.H - 96} re f`);
  else if (profile === "analitico") cover.page.ops.push(`${band} rg 0 ${DS.H - 14} ${DS.W} 14 re f`, `${band} RG 1 w ${DS.M} 110 m ${DS.W - DS.M} 110 l S`, `${band} rg ${DS.M} 520 80 5 re f`);
  else if (profile === "avaliacao") cover.page.ops.push(`${band} rg 0 ${DS.H - 180} ${DS.W} 10 re f`, `${band} RG 1 w ${DS.M} 500 m ${DS.W - DS.M} 500 l S`);
  else cover.page.ops.push(`${band} rg 0 ${DS.H - 14} ${DS.W} 14 re f`, `${band} rg ${DS.M} 520 80 5 re f`, `${band} RG 0.6 w`, ...[0, 1, 2, 3].map((k) => `${DS.W - 60 - k * 28} ${DS.H - 60} m ${DS.W - 60 - k * 28} ${DS.H - 230 + k * 20} l S`));
  const coverImg = model.chapters.find((c) => c.images[0] && imgs.get(c.images[0].url))?.images[0];
  const ci = coverImg ? imgs.get(coverImg.url) : undefined;
  if (ci && ci.width >= ci.height) {
    const w = DS.W - 2 * DS.M, h = Math.min(200, (ci.height * w) / ci.width);
    cover.page.ops.push(`q ${w.toFixed(1)} 0 0 ${h.toFixed(1)} ${DS.M} 570 cm /${ci.key} Do Q`, `${band} rg ${DS.M} 566 ${w} 3 re f`);
    cover.page.images.push(ci.key);
  }
  cover.y = profile === "avaliacao" ? 470 : 500;
  if (SUBJECT_NAME[subject]) cover.text(DS.M, 540, 10, SUBJECT_NAME[subject], true, band);
  cover.para(model.metadata.title, { size: 32, bold: true, rgb: DS.color.white, gap: 12 });
  cover.para(model.metadata.subtitle, { size: 14, rgb: "0.88 0.9 0.96", gap: 30 });
  cover.para(`Público: ${model.metadata.audience}`, { size: 11, rgb: "0.88 0.9 0.96", gap: 2 });
  cover.para(LEVEL_NAME[model.metadata.level] ?? "", { size: 11, rgb: "0.88 0.9 0.96" });
  cover.page.ops.push(`${band} rg ${DS.M} 74 24 3 re f`);
  cover.text(DS.M, 58, 11, "NEXORA", true, DS.color.white);
  cover.text(DS.M + 62, 58, 9, "Material editorial", false, "0.88 0.9 0.96");
  out.push(...cover.pages);
  outline.push({ title: "Capa", anchor: "cover" });
  // Sumário nos formatos longos; avaliações e resumos vão direto ao conteúdo.
  const compact = profile === "avaliacao" || model.spec.kind === "resumo";
  if (!compact) {
    const toc = new Flow("Sumário", "sumario");
    toc.anchor("toc");
    outline.push({ title: "Sumário", anchor: "toc" });
    toc.heading(profile === "referencia" ? "Navegação rápida" : "Sumário", DS.size.h1);
    model.chapters.forEach((c, i) => {
      toc.ensure(20);
      toc.text(DS.M, toc.y, 12, `${i + 1}. ${c.title}`.slice(0, 70), false, DS.color.ink);
      const pg = pageOf?.get(`ch:${c.id}`);
      toc.page.ops.push(`${DS.color.line} RG 0.4 w [1 2] 0 d ${DS.M + Math.min(380, (`${i + 1}. ${c.title}`.slice(0, 70).length) * 6) + 6} ${toc.y} m ${DS.W - DS.M - 26} ${toc.y} l S [] 0 d`);
      toc.text(DS.W - DS.M - 20, toc.y, 12, pg ? String(pg) : "  ", true, DS.color.primary);
      toc.page.links.push({ rect: [DS.M, toc.y - 4, DS.W - DS.M, toc.y + 12], anchor: `ch:${c.id}` });
      toc.y -= 22;
    });
    if (model.exercises.length) { toc.text(DS.M, toc.y, 12, "Exercícios e gabarito", true, DS.color.primary); toc.page.links.push({ rect: [DS.M, toc.y - 4, DS.W - DS.M, toc.y + 12], anchor: "ex" }); toc.y -= 22; }
    out.push(...toc.pages);
  }
  // Apresentação
  const intro = new Flow("Apresentação", "apresentacao");
  intro.heading(compact ? "Orientações" : profile === "analitico" ? "Síntese executiva" : profile === "referencia" ? "Como consultar este material" : "Apresentação", DS.size.h1);
  if (model.metadata.objective) intro.para(model.metadata.objective, { gap: 12 });
  intro.box(model.chapters.map((c, i) => `${i + 1}. ${c.title} - ${c.objective}`), "O que você vai aprender");
  out.push(...intro.pages);
  if (model.mindMap) out.push(...renderMindMap(model.mindMap, model.chapters));
  const chapterPages: Record<string, RenderedPage[]> = {};
  let fig = 0;
  model.chapters.forEach((c, i) => {
    if (c.images[0] && imgs.get(c.images[0].url)) fig++;
    outline.push({ title: `${i + 1}. ${c.title}`.slice(0, 90), anchor: `ch:${c.id}` });
    const key = `${c.fingerprint ?? ""}:${i}:${fig}`;
    const cached = chapterCache[c.id];
    const pages = cached && (cached as unknown as { key?: string }).key === key ? cached : renderChapter(model, c, i, imgs, fig);
    (pages as unknown as { key?: string }).key = key;
    chapterPages[c.id] = pages;
    out.push(...pages);
  });
  if (model.exercises.length) {
    outline.push({ title: "Exercícios", anchor: "ex" }, { title: "Gabarito", anchor: "ans" });
    const ex = new Flow("Exercícios", "exercicios");
    ex.anchor("ex");
    ex.heading("Exercícios", DS.size.h1);
    model.exercises.forEach((e, i) => {
      ex.ensure(50);
      ex.para(`${i + 1}. [${e.type}] ${e.prompt}`, { bold: false, gap: 3 });
      (e.options ?? []).forEach((o) => ex.para(o, { indent: 16, gap: 1 }));
      ex.y -= 8;
    });
    out.push(...ex.pages);
    const ans = new Flow("Gabarito", "gabarito");
    ans.anchor("ans");
    ans.heading("Gabarito comentado", DS.size.h1);
    model.exercises.forEach((e, i) => {
      const ch = model.chapters.findIndex((c) => c.id === e.chapterId);
      ans.para(`${i + 1}. ${e.answer}${ch >= 0 ? ` (Capítulo ${ch + 1})` : ""}`, { gap: 8 });
    });
    out.push(...ans.pages);
  }
  if (model.conclusion) { outline.push({ title: "Conclusão", anchor: "end" }); const c = new Flow("Conclusão", "conclusao"); c.anchor("end"); c.heading("Conclusão", DS.size.h1); c.para(model.conclusion); out.push(...c.pages); }
  if (model.references.length) {
    const r = new Flow("Referências", "referencias");
    r.anchor("refs");
    outline.push({ title: "Referências", anchor: "refs" });
    r.heading("Referências", DS.size.h1);
    model.references.forEach((x, i) => r.para(`[${i + 1}] ${x.title}. ${x.source}. ${x.url}`, { size: DS.size.small + 0.5, gap: 5 }));
    out.push(...r.pages);
  }
  // Fontes das imagens: URL, título, autor, licença, fonte, data de acesso e página.
  const used = model.chapters.flatMap((c, i) => (c.images[0] && imgs.get(c.images[0].url) ? [{ a: c.images[0], ch: c, i }] : []));
  if (used.length) {
    const fs = new Flow("Fontes das imagens", "referencias");
    fs.anchor("imgs");
    outline.push({ title: "Fontes das imagens", anchor: "imgs" });
    fs.heading("Fontes das imagens", DS.size.h1);
    used.forEach(({ a, ch, i }, k) => {
      const pg = pageOf?.get(`ch:${ch.id}`);
      fs.para(`Figura ${k + 1} - ${a.title}`, { bold: true, size: DS.size.body, gap: 1 });
      fs.para(`Autor: ${a.author || "não informado pela fonte"} | Licença: ${a.license ?? "ver página de origem"} | Fonte: ${a.origin === "wikimedia_commons" ? "Wikimedia Commons" : a.origin === "nexora" ? "Ilustração Nexora" : "Wikipédia"}`, { size: DS.size.small + 0.5, rgb: DS.color.muted, gap: 1 });
      fs.para(`${a.source || a.url} | Acesso em ${a.accessedAt ?? "-"} | Capítulo ${i + 1}${pg ? `, página ${pg}` : ""}`, { size: DS.size.small, rgb: DS.color.muted, gap: 8 });
    });
    out.push(...fs.pages);
  }
  return { pages: out, chapterPages, outline };
}

/* ───────────── JPEG (para embutir) ───────────── */
export function readJpeg(bytes: Uint8Array, key: string): EmbeddedImage | null {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let i = 2;
  while (i < bytes.length) {
    if (bytes[i] !== 0xff) return null;
    if (bytes[i + 1] === 0xff) { i++; continue; } // bytes de preenchimento
    const m = bytes[i + 1];
    if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
    const len = (bytes[i + 2] << 8) | bytes[i + 3];
    if (m >= 0xc0 && m <= 0xc2) {
      const height = (bytes[i + 5] << 8) | bytes[i + 6];
      const width = (bytes[i + 7] << 8) | bytes[i + 8];
      const comps = bytes[i + 9];
      if (comps !== 3 && comps !== 1) return null; // RGB ou tons de cinza (CMYK descartado)
      let data = "";
      for (let k = 0; k < bytes.length; k++) data += String.fromCharCode(bytes[k]);
      return { key, width, height, data, gray: comps === 1 };
    }
    i += 2 + len;
  }
  return null;
}

/* ───────────── PDF Engine ───────────── */
export type LayoutMetrics = { sparsePages: number; overflowOps: number; missingCredit: number };
export function layoutMetrics(pages: RenderedPage[]): LayoutMetrics {
  let sparse = 0, overflow = 0;
  pages.forEach((p, i) => {
    const next = pages[i + 1];
    // Página de conteúdo quase vazia no meio de um bloco (não conta a última página de um capítulo).
    if (["aula", "texto_imagem", "exercicios", "gabarito"].includes(p.type) && p.fill < 90 && next && next.label === p.label) sparse++;
    for (const op of p.ops) {
      const m = op.match(/Td \(/) ? op.match(/Tf (-?[\d.]+) (-?[\d.]+) Td/) : null;
      if (m && (Number(m[1]) < 0 || Number(m[1]) > DS.W || Number(m[2]) < 0 || Number(m[2]) > DS.H)) overflow++;
    }
  });
  return { sparsePages: sparse, overflowOps: overflow, missingCredit: 0 };
}

export function buildPdf(pages: RenderedPage[], meta: { title: string }, imgs: EmbeddedImage[], outline: OutlineItem[] = []): { base64: string; pageCount: number; brokenLinks: number; layout: LayoutMetrics } {
  const layout = layoutMetrics(pages);
  pages.forEach((p, i) => {
    if (p.type === "capa") return;
    p.ops.push(`${DS.color.line} RG 0.5 w ${DS.M} 44 m ${DS.W - DS.M} 44 l S`);
    p.ops.push(`BT ${DS.color.muted} rg /F1 ${DS.size.small} Tf ${DS.M} 30 Td (${esc(winAnsi(`${meta.title} - ${p.label}`.slice(0, 80)))}) Tj ET`);
    p.ops.push(`BT ${DS.color.muted} rg /F2 ${DS.size.small} Tf ${DS.W - DS.M - 40} 30 Td (${i + 1} / ${pages.length}) Tj ET`);
  });
  const anchorPage = new Map<string, number>();
  pages.forEach((p, i) => p.anchors.forEach((a) => { if (!anchorPage.has(a)) anchorPage.set(a, i); }));
  const objs: string[] = [];
  const add = (v: string) => { objs.push(v); return objs.length; };
  const catalog = add(""), root = add("");
  const f1 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const f2 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const imgIds = new Map<string, number>();
  for (const im of imgs) imgIds.set(im.key, add(`<< /Type /XObject /Subtype /Image /Width ${im.width} /Height ${im.height} /ColorSpace /${im.gray ? "DeviceGray" : "DeviceRGB"} /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.data.length} >>\nstream\n${im.data}\nendstream`));
  const info = add(`<< /Title (${esc(winAnsi(meta.title))}) /Producer (Nexora Document Creation System) /Creator (Nexora) >>`);
  const pageIds = pages.map(() => add(""));
  let broken = 0;
  pages.forEach((p, i) => {
    const s = p.ops.join("\n");
    const content = add(`<< /Length ${s.length} >>\nstream\n${s}\nendstream`);
    const annots = p.links.flatMap((l) => {
      const t = anchorPage.get(l.anchor);
      if (t === undefined) { broken++; return []; }
      return [add(`<< /Type /Annot /Subtype /Link /Rect [${l.rect.map((v) => v.toFixed(1)).join(" ")}] /Border [0 0 0] /Dest [${pageIds[t]} 0 R /Fit] >>`)];
    });
    const xo = [...new Set(p.images)].map((k) => `/${k} ${imgIds.get(k)} 0 R`).join(" ");
    objs[pageIds[i] - 1] = `<< /Type /Page /Parent ${root} 0 R /MediaBox [0 0 ${DS.W} ${DS.H}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >>${xo ? ` /XObject << ${xo} >>` : ""} >> /Contents ${content} 0 R /Annots [${annots.map((a) => `${a} 0 R`).join(" ")}] >>`;
  });
  // Marcadores do PDF (índice lateral).
  const items = outline.filter((o) => anchorPage.has(o.anchor));
  let outlinesRef = "";
  if (items.length) {
    const outRoot = add("");
    const ids = items.map(() => add(""));
    items.forEach((o, i) => {
      objs[ids[i] - 1] = `<< /Title (${esc(winAnsi(o.title))}) /Parent ${outRoot} 0 R${i > 0 ? ` /Prev ${ids[i - 1]} 0 R` : ""}${i < ids.length - 1 ? ` /Next ${ids[i + 1]} 0 R` : ""} /Dest [${pageIds[anchorPage.get(o.anchor)!]} 0 R /Fit] >>`;
    });
    objs[outRoot - 1] = `<< /Type /Outlines /First ${ids[0]} 0 R /Last ${ids[ids.length - 1]} 0 R /Count ${ids.length} >>`;
    outlinesRef = ` /Outlines ${outRoot} 0 R /PageMode /UseOutlines`;
  }
  objs[catalog - 1] = `<< /Type /Catalog /Pages ${root} 0 R${outlinesRef} >>`;
  objs[root - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;
  let pdf = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
  const offs: number[] = [];
  objs.forEach((o, i) => { offs.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${x}\n%%EOF`;
  let bin = "";
  for (let i = 0; i < pdf.length; i++) bin += String.fromCharCode(pdf.charCodeAt(i) & 0xff);
  return { base64: btoa(bin), pageCount: pages.length, brokenLinks: broken, layout };
}
