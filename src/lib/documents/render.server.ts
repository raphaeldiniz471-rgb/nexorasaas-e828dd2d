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
export type EmbeddedImage = { key: string; width: number; height: number; data: string /* binary string */ };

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
    this.ensure(size * 3);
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
  const pages: PlannedPage[] = [{ type: "capa", label: "Capa" }, { type: "sumario", label: "Sumário" }, { type: "apresentacao", label: "Apresentação" }];
  if (model.mindMap) pages.push({ type: "mapa", label: "Mapa mental" });
  for (const c of model.chapters) {
    pages.push({ type: c.images.length ? "texto_imagem" : "aula", label: c.title, chapterId: c.id });
    for (const v of c.visuals) if (v.kind !== "highlight") pages.push({ type: v.kind === "timeline" ? "timeline" : "tabela", label: v.title, chapterId: c.id });
    pages.push({ type: "resumo", label: `Resumo — ${c.title}`, chapterId: c.id });
  }
  if (model.exercises.length) pages.push({ type: "exercicios", label: "Exercícios" }, { type: "gabarito", label: "Gabarito" });
  if (model.conclusion) pages.push({ type: "conclusao", label: "Conclusão" });
  if (model.references.length) pages.push({ type: "referencias", label: "Referências" });
  return pages;
}

/* ───────────── Render Engine (por página/capítulo) ───────────── */
export function renderChapter(model: DocumentModel, c: Chapter, index: number, imgs: Map<string, EmbeddedImage>): RenderedPage[] {
  const f = new Flow(`Capítulo ${index + 1}`, c.images.length ? "texto_imagem" : "aula");
  f.anchor(`ch:${c.id}`);
  f.page.ops.push(`${DS.color.primary} rg 0 ${DS.H - 40} ${DS.W} 40 re f`);
  f.text(DS.M, DS.H - 26, DS.size.small, `CAPÍTULO ${index + 1}`, true, DS.color.white);
  f.page.links.push({ rect: [DS.W - 170, DS.H - 38, DS.W - DS.M, DS.H - 12], anchor: "map" });
  f.text(DS.W - 160, DS.H - 26, DS.size.small, "< voltar ao mapa mental", true, DS.color.white);
  f.y = DS.TOP - 10;
  f.para(c.title, { size: DS.size.h1 - 4, bold: true, rgb: DS.color.primary, gap: 4 });
  if (c.objective) f.para(`Objetivo: ${c.objective}`, { size: DS.size.body, rgb: DS.color.muted, gap: 12 });
  if (c.intro) f.para(c.intro, { gap: 10 });
  const img = c.images[0] ? imgs.get(c.images[0].url) : undefined;
  if (img) {
    const maxW = DS.W - 2 * DS.M, maxH = 230;
    const s = Math.min(maxW / img.width, maxH / img.height);
    const w = img.width * s, h = img.height * s;
    f.ensure(h + 30);
    f.page.ops.push(`q ${w.toFixed(1)} 0 0 ${h.toFixed(1)} ${(DS.M + (maxW - w) / 2).toFixed(1)} ${(f.y - h).toFixed(1)} cm /${img.key} Do Q`);
    f.page.images.push(img.key);
    f.y -= h + 12;
    f.para(`Imagem: ${c.images[0].title} - Fonte: ${c.images[0].source || "Wikimedia"} (${c.images[0].license ?? "ver origem"})`, { size: DS.size.small, rgb: DS.color.muted, gap: 12 });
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

export function renderDocumentPages(model: DocumentModel, imgs: Map<string, EmbeddedImage>, chapterCache: Record<string, RenderedPage[]> = {}): { pages: RenderedPage[]; chapterPages: Record<string, RenderedPage[]> } {
  const out: RenderedPage[] = [];
  // Capa
  const cover = new Flow("Capa", "capa");
  cover.page.ops.push(`${DS.color.primary} rg 0 0 ${DS.W} ${DS.H} re f`, `${DS.color.accent} rg ${DS.M} 520 80 5 re f`);
  cover.y = 480;
  cover.para(model.metadata.title, { size: 32, bold: true, rgb: DS.color.white, gap: 12 });
  cover.para(model.metadata.subtitle, { size: 14, rgb: "0.85 0.88 0.96", gap: 30 });
  cover.para(`Público: ${model.metadata.audience}`, { size: 11, rgb: "0.85 0.88 0.96" });
  cover.text(DS.M, 60, 10, "Nexora - Document Creation System", true, DS.color.white);
  out.push(...cover.pages);
  // Sumário
  const toc = new Flow("Sumário", "sumario");
  toc.heading("Sumário", DS.size.h1);
  model.chapters.forEach((c, i) => {
    toc.ensure(20);
    toc.text(DS.M, toc.y, 12, `${i + 1}. ${c.title}`.slice(0, 80), false, DS.color.ink);
    toc.page.links.push({ rect: [DS.M, toc.y - 4, DS.W - DS.M, toc.y + 12], anchor: `ch:${c.id}` });
    toc.y -= 22;
  });
  if (model.exercises.length) { toc.text(DS.M, toc.y, 12, "Exercícios e gabarito", true, DS.color.primary); toc.page.links.push({ rect: [DS.M, toc.y - 4, DS.W - DS.M, toc.y + 12], anchor: "ex" }); toc.y -= 22; }
  out.push(...toc.pages);
  // Apresentação
  const intro = new Flow("Apresentação", "apresentacao");
  intro.heading("Apresentação", DS.size.h1);
  if (model.metadata.objective) intro.para(model.metadata.objective, { gap: 12 });
  intro.box(model.chapters.map((c, i) => `${i + 1}. ${c.title} - ${c.objective}`), "O que você vai aprender");
  out.push(...intro.pages);
  if (model.mindMap) out.push(...renderMindMap(model.mindMap, model.chapters));
  const chapterPages: Record<string, RenderedPage[]> = {};
  model.chapters.forEach((c, i) => {
    const key = `${c.fingerprint ?? ""}:${i}`;
    const cached = chapterCache[c.id];
    const pages = cached && (cached as unknown as { key?: string }).key === key ? cached : renderChapter(model, c, i, imgs);
    (pages as unknown as { key?: string }).key = key;
    chapterPages[c.id] = pages;
    out.push(...pages);
  });
  if (model.exercises.length) {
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
    ans.heading("Gabarito comentado", DS.size.h1);
    model.exercises.forEach((e, i) => {
      const ch = model.chapters.findIndex((c) => c.id === e.chapterId);
      ans.para(`${i + 1}. ${e.answer}${ch >= 0 ? ` (Capítulo ${ch + 1})` : ""}`, { gap: 8 });
    });
    out.push(...ans.pages);
  }
  if (model.conclusion) { const c = new Flow("Conclusão", "conclusao"); c.heading("Conclusão", DS.size.h1); c.para(model.conclusion); out.push(...c.pages); }
  if (model.references.length) {
    const r = new Flow("Referências", "referencias");
    r.heading("Referências", DS.size.h1);
    model.references.forEach((x, i) => r.para(`[${i + 1}] ${x.title}. ${x.source}. ${x.url}`, { size: DS.size.small + 0.5, gap: 5 }));
    out.push(...r.pages);
  }
  return { pages: out, chapterPages };
}

/* ───────────── JPEG (para embutir) ───────────── */
export function readJpeg(bytes: Uint8Array, key: string): EmbeddedImage | null {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let i = 2;
  while (i < bytes.length) {
    if (bytes[i] !== 0xff) return null;
    const m = bytes[i + 1];
    const len = (bytes[i + 2] << 8) | bytes[i + 3];
    if (m >= 0xc0 && m <= 0xc2) {
      const height = (bytes[i + 5] << 8) | bytes[i + 6];
      const width = (bytes[i + 7] << 8) | bytes[i + 8];
      if (bytes[i + 9] !== 3) return null; // só RGB
      let data = "";
      for (let k = 0; k < bytes.length; k++) data += String.fromCharCode(bytes[k]);
      return { key, width, height, data };
    }
    i += 2 + len;
  }
  return null;
}

/* ───────────── PDF Engine ───────────── */
export function buildPdf(pages: RenderedPage[], meta: { title: string }, imgs: EmbeddedImage[]): { base64: string; pageCount: number; brokenLinks: number } {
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
  for (const im of imgs) imgIds.set(im.key, add(`<< /Type /XObject /Subtype /Image /Width ${im.width} /Height ${im.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.data.length} >>\nstream\n${im.data}\nendstream`));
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
  objs[catalog - 1] = `<< /Type /Catalog /Pages ${root} 0 R >>`;
  objs[root - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;
  let pdf = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
  const offs: number[] = [];
  objs.forEach((o, i) => { offs.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${x}\n%%EOF`;
  let bin = "";
  for (let i = 0; i < pdf.length; i++) bin += String.fromCharCode(pdf.charCodeAt(i) & 0xff);
  return { base64: btoa(bin), pageCount: pages.length, brokenLinks: broken };
}
