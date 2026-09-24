/**
 * Apostila em PDF no formato de MAPA MENTAL INTERATIVO — sem dependências.
 * Página 1: mapa mental (tema central + tópicos). Cada tópico é clicável e
 * leva à página do tópico; cada página tem "Voltar ao mapa". No final:
 * perguntas sobre o que o mapa respondeu (clicáveis até o gabarito).
 */
export type MindMapTopic = { title: string; summary: string; points: string[] };
export type MindMapQuestion = { question: string; answer: string };
export type MindMapDoc = { title: string; topics: MindMapTopic[]; questions: MindMapQuestion[] };

const W = 612;
const H = 792;

function winAnsi(t: string): string {
  return String(t ?? "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[*#`_]/g, "")
    .replace(/[^\n\x20-\xFF]/g, "");
}
const esc = (t: string) => t.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

/** Quebra por largura aproximada (Helvetica ≈ 0.52 × tamanho por caractere). */
function wrap(text: string, width: number, size: number): string[] {
  const max = Math.max(8, Math.floor(width / (size * 0.52)));
  const out: string[] = [];
  for (const para of winAnsi(text).split(/\n/)) {
    let cur = "";
    for (const w of para.split(/\s+/).filter(Boolean)) {
      const word = w.length > max ? w.slice(0, max) : w;
      if (`${cur} ${word}`.trim().length > max) {
        if (cur) out.push(cur);
        cur = word;
      } else cur = `${cur} ${word}`.trim();
    }
    out.push(cur);
  }
  return out;
}

type Link = { rect: [number, number, number, number]; target: number };
type Page = { ops: string[]; links: Link[] };

function text(ops: string[], x: number, y: number, size: number, s: string, bold = false, rgb = "0.1 0.1 0.15") {
  ops.push(`BT ${rgb} rg /${bold ? "F2" : "F1"} ${size} Tf ${x.toFixed(1)} ${y.toFixed(1)} Td (${esc(s)}) Tj ET`);
}
function centered(ops: string[], cx: number, y: number, size: number, s: string, bold = false, rgb?: string) {
  text(ops, cx - s.length * size * 0.26, y, size, s, bold, rgb);
}

export function createMindMapPdf(doc: MindMapDoc): string {
  const topics = doc.topics.slice(0, 8);
  const questions = doc.questions.slice(0, 15);
  // índices de página: 0 mapa, 1..n tópicos, depois perguntas, depois gabarito
  const topicPage = (i: number) => 1 + i;
  const questionsPage = 1 + topics.length;
  const answersPage = questionsPage + 1;
  const pages: Page[] = [];

  // ---------------- mapa mental
  const map: Page = { ops: [], links: [] };
  centered(map.ops, W / 2, H - 50, 11, "MAPA MENTAL INTERATIVO - toque em um topico para abrir", false, "0.4 0.4 0.5");
  const cx = W / 2;
  const cy = H / 2 + 10;
  const n = topics.length;
  const rx = 200;
  const ry = 250;
  const boxW = 150;
  const boxH = 58;
  const positions = topics.map((_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / Math.max(n, 1);
    return { x: cx + rx * Math.cos(a), y: cy - ry * Math.sin(a) * -1 };
  });
  map.ops.push("0.55 0.45 0.95 RG 1.5 w");
  for (const p of positions) map.ops.push(`${cx} ${cy} m ${p.x.toFixed(1)} ${p.y.toFixed(1)} l S`);
  // centro
  map.ops.push(`0.36 0.23 0.85 rg ${cx - 95} ${cy - 40} 190 80 re f`);
  const centerLines = wrap(doc.title, 170, 13).slice(0, 3);
  centerLines.forEach((l, i) => centered(map.ops, cx, cy + 8 - i * 16 + (centerLines.length - 1) * 4, 13, l, true, "1 1 1"));
  // tópicos
  topics.forEach((t, i) => {
    const p = positions[i];
    const x = p.x - boxW / 2;
    const y = p.y - boxH / 2;
    map.ops.push(`0.93 0.91 1 rg 0.55 0.45 0.95 RG 1 w ${x.toFixed(1)} ${y.toFixed(1)} ${boxW} ${boxH} re B`);
    const lines = wrap(`${i + 1}. ${t.title}`, boxW - 14, 10).slice(0, 3);
    lines.forEach((l, j) => centered(map.ops, p.x, p.y + 4 - j * 12 + (lines.length - 1) * 5, 10, l, true, "0.2 0.12 0.5"));
    map.links.push({ rect: [x, y, x + boxW, y + boxH], target: topicPage(i) });
  });
  map.ops.push(`0.2 0.12 0.5 rg`);
  const qBtn: [number, number, number, number] = [cx - 110, 40, cx + 110, 70];
  map.ops.push(`0.36 0.23 0.85 rg ${qBtn[0]} ${qBtn[1]} 220 30 re f`);
  centered(map.ops, cx, 51, 11, "Perguntas sobre o mapa", true, "1 1 1");
  map.links.push({ rect: qBtn, target: questionsPage });
  pages.push(map);

  const backButton = (pg: Page) => {
    pg.ops.push(`0.36 0.23 0.85 rg 48 ${H - 62} 150 24 re f`);
    text(pg.ops, 60, H - 54, 10, "< Voltar ao mapa", true, "1 1 1");
    pg.links.push({ rect: [48, H - 62, 198, H - 38], target: 0 });
  };

  // ---------------- tópicos
  topics.forEach((t, i) => {
    const pg: Page = { ops: [], links: [] };
    backButton(pg);
    let y = H - 100;
    for (const l of wrap(`${i + 1}. ${t.title}`, W - 96, 18)) { text(pg.ops, 48, y, 18, l, true, "0.2 0.12 0.5"); y -= 24; }
    y -= 6;
    for (const l of wrap(t.summary, W - 96, 11)) { if (y < 60) break; text(pg.ops, 48, y, 11, l); y -= 16; }
    y -= 10;
    for (const pt of t.points) {
      const lines = wrap(pt, W - 116, 11);
      lines.forEach((l, j) => { if (y < 60) return; text(pg.ops, j === 0 ? 52 : 66, y, 11, j === 0 ? `- ${l}` : l); y -= 15; });
      y -= 5;
    }
    pages.push(pg);
  });

  // ---------------- perguntas e gabarito
  const listPage = (title: string, items: string[], linkTo: number | null) => {
    const pg: Page = { ops: [], links: [] };
    backButton(pg);
    let y = H - 100;
    text(pg.ops, 48, y, 18, title, true, "0.2 0.12 0.5");
    y -= 30;
    items.forEach((it, i) => {
      const top = y;
      for (const l of wrap(`${i + 1}. ${it}`, W - 96, 11)) { if (y < 50) break; text(pg.ops, 48, y, 11, l); y -= 15; }
      if (linkTo !== null) pg.links.push({ rect: [44, y + 10, W - 44, top + 12], target: linkTo });
      y -= 8;
    });
    if (linkTo !== null) text(pg.ops, 48, 36, 9, "Toque em uma pergunta para ver a resposta no gabarito.", false, "0.4 0.4 0.5");
    pages.push(pg);
  };
  listPage("Perguntas sobre o mapa mental", questions.map((q) => q.question), answersPage);
  listPage("Gabarito", questions.map((q) => q.answer), null);

  // ---------------- serialização
  const objs: string[] = [];
  const add = (s: string) => { objs.push(s); return objs.length; };
  const catalogId = add("");
  const pagesId = add("");
  const f1 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const f2 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const pageIds = pages.map(() => add(""));
  pages.forEach((pg, i) => {
    const stream = pg.ops.join("\n");
    const contentId = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    const annots = pg.links.map((l) =>
      add(`<< /Type /Annot /Subtype /Link /Rect [${l.rect.map((v) => v.toFixed(1)).join(" ")}] /Border [0 0 0] /Dest [${pageIds[l.target]} 0 R /Fit] >>`),
    );
    objs[pageIds[i] - 1] =
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${contentId} 0 R /Annots [${annots.map((a) => `${a} 0 R`).join(" ")}] >>`;
  });
  objs[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R /PageMode /UseNone >>`;
  objs[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objs.forEach((o, i) => { offsets.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const o of offsets) pdf += `${String(o).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xref}\n%%EOF`;
  let bin = "";
  for (const ch of pdf) bin += String.fromCharCode(ch.charCodeAt(0) & 0xff);
  return btoa(bin);
}

/** Converte o mapa em texto legível (resposta do chat e content_text). */
export function mindMapToMarkdown(doc: MindMapDoc): string {
  return [
    `# ${doc.title}`,
    "## Mapa mental",
    ...doc.topics.map((t, i) => `### ${i + 1}. ${t.title}\n${t.summary}\n${t.points.map((p) => `- ${p}`).join("\n")}`),
    "## Perguntas sobre o mapa",
    ...doc.questions.map((q, i) => `${i + 1}. ${q.question}`),
  ].join("\n\n");
}

/** Lê o JSON gerado pelo modelo e valida a estrutura mínima. */
export function parseMindMap(raw: string, fallbackTitle: string): MindMapDoc | null {
  const m = raw.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]);
    const topics: MindMapTopic[] = (Array.isArray(j.topics) ? j.topics : [])
      .map((t: any) => ({
        title: String(t?.title ?? "").trim(),
        summary: String(t?.summary ?? "").trim(),
        points: (Array.isArray(t?.points) ? t.points : []).map((p: any) => String(p).trim()).filter(Boolean).slice(0, 6),
      }))
      .filter((t: MindMapTopic) => t.title && t.summary);
    const questions: MindMapQuestion[] = (Array.isArray(j.questions) ? j.questions : [])
      .map((q: any) => ({ question: String(q?.question ?? "").trim(), answer: String(q?.answer ?? "").trim() }))
      .filter((q: MindMapQuestion) => q.question && q.answer);
    if (topics.length < 4 || questions.length < 3) return null;
    return { title: String(j.title ?? fallbackTitle).trim() || fallbackTitle, topics, questions };
  } catch {
    return null;
  }
}
