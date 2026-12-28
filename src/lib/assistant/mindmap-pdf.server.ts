/**
 * Apostila em PDF no formato de mapa mental interativo.
 * O conteúdo nunca é truncado: tópicos, perguntas e gabarito continuam em
 * quantas páginas forem necessárias, preservando links internos.
 */
export type MindMapTopic = { title: string; summary: string; points: string[] };
export type MindMapQuestion = { question: string; answer: string };
export type MindMapDoc = { title: string; topics: MindMapTopic[]; questions: MindMapQuestion[] };

const W = 612;
const H = 792;
const TOP = H - 94;
const BOTTOM = 58;
const MAP_TOPICS_PER_PAGE = 6;

function winAnsi(value: string): string {
  return String(value ?? "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[*#`_]/g, "")
    .replace(/[^\n\x20-\xFF]/g, "");
}

const esc = (text: string) => text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

function wrap(text: string, width: number, size: number): string[] {
  const max = Math.max(8, Math.floor(width / (size * 0.52)));
  const out: string[] = [];
  for (const paragraph of winAnsi(text).split(/\n/)) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (!words.length) {
      out.push("");
      continue;
    }
    let current = "";
    for (const original of words) {
      const chunks = original.match(new RegExp(`.{1,${max}}`, "g")) ?? [original];
      for (const word of chunks) {
        if (`${current} ${word}`.trim().length > max) {
          if (current) out.push(current);
          current = word;
        } else {
          current = `${current} ${word}`.trim();
        }
      }
    }
    if (current) out.push(current);
  }
  return out;
}

type Link = { rect: [number, number, number, number]; target: number };
type Page = { ops: string[]; links: Link[]; section: string };

function text(ops: string[], x: number, y: number, size: number, value: string, bold = false, rgb = "0.1 0.1 0.15") {
  ops.push(`BT ${rgb} rg /${bold ? "F2" : "F1"} ${size} Tf ${x.toFixed(1)} ${y.toFixed(1)} Td (${esc(winAnsi(value))}) Tj ET`);
}

function centered(ops: string[], cx: number, y: number, size: number, value: string, bold = false, rgb?: string) {
  const safe = winAnsi(value);
  text(ops, cx - safe.length * size * 0.26, y, size, safe, bold, rgb);
}

function newPage(section: string): Page {
  return { ops: [], links: [], section };
}

function addBackButton(page: Page) {
  page.ops.push(`0.25 0.16 0.68 rg 48 ${H - 62} 150 24 re f`);
  text(page.ops, 60, H - 54, 10, "< Voltar ao mapa", true, "1 1 1");
  page.links.push({ rect: [48, H - 62, 198, H - 38], target: 0 });
}

function buildTopicPages(topic: MindMapTopic, number: number): Page[] {
  const pages: Page[] = [];
  let page = newPage(`Tópico ${number}`);
  let y = TOP;

  const nextPage = (continued: boolean) => {
    if (page.ops.length) pages.push(page);
    page = newPage(`Tópico ${number}`);
    addBackButton(page);
    y = TOP;
    if (continued) {
      for (const line of wrap(`${number}. ${topic.title} (continuação)`, W - 96, 14)) {
        text(page.ops, 48, y, 14, line, true, "0.2 0.12 0.5");
        y -= 19;
      }
      y -= 7;
    }
  };

  nextPage(false);
  for (const line of wrap(`${number}. ${topic.title}`, W - 96, 18)) {
    text(page.ops, 48, y, 18, line, true, "0.2 0.12 0.5");
    y -= 24;
  }
  y -= 7;

  const writeLines = (lines: string[], indent: number, bullet: boolean) => {
    lines.forEach((line, index) => {
      if (y < BOTTOM + 18) nextPage(true);
      text(page.ops, indent, y, 11, bullet && index === 0 ? `- ${line}` : line);
      y -= 15;
    });
  };

  writeLines(wrap(topic.summary, W - 96, 11), 48, false);
  y -= 10;
  for (const point of topic.points) {
    writeLines(wrap(point, W - 118, 11), 54, true);
    y -= 6;
  }
  pages.push(page);
  return pages;
}

function buildListPages(title: string, items: string[], section: string): Page[] {
  const pages: Page[] = [];
  let page = newPage(section);
  let y = TOP;

  const start = (continued: boolean) => {
    if (page.ops.length) pages.push(page);
    page = newPage(section);
    addBackButton(page);
    y = TOP;
    text(page.ops, 48, y, 18, continued ? `${title} (continuação)` : title, true, "0.2 0.12 0.5");
    y -= 32;
  };

  start(false);
  items.forEach((item, index) => {
    const lines = wrap(`${index + 1}. ${item}`, W - 96, 11);
    const needed = lines.length * 15 + 12;
    if (y - needed < BOTTOM) start(true);
    for (const line of lines) {
      text(page.ops, 48, y, 11, line);
      y -= 15;
    }
    y -= 9;
  });
  pages.push(page);
  return pages;
}

function buildMapPages(doc: MindMapDoc, topicStarts: number[], questionsStart: number): Page[] {
  const pageCount = Math.ceil(doc.topics.length / MAP_TOPICS_PER_PAGE);
  return Array.from({ length: pageCount }, (_, mapIndex) => {
    const page = newPage("Mapa mental");
    const subset = doc.topics.slice(mapIndex * MAP_TOPICS_PER_PAGE, (mapIndex + 1) * MAP_TOPICS_PER_PAGE);
    centered(page.ops, W / 2, H - 43, 11, `MAPA MENTAL INTERATIVO ${mapIndex + 1}/${pageCount} - toque em um topico`, false, "0.4 0.4 0.5");

    const cx = W / 2;
    const cy = H / 2 + 35;
    const boxW = 166;
    const boxH = 66;
    const positions = [
      { x: 130, y: 630 }, { x: 482, y: 630 },
      { x: 112, y: 405 }, { x: 500, y: 405 },
      { x: 130, y: 180 }, { x: 482, y: 180 },
    ];
    page.ops.push("0.55 0.45 0.95 RG 1.5 w");
    subset.forEach((_, index) => {
      const pos = positions[index];
      page.ops.push(`${cx} ${cy} m ${pos.x} ${pos.y} l S`);
    });
    page.ops.push(`0.25 0.16 0.68 rg ${cx - 98} ${cy - 43} 196 86 re f`);
    const titleLines = wrap(doc.title, 176, 13).slice(0, 4);
    titleLines.forEach((line, index) => centered(page.ops, cx, cy + 16 - index * 16, 13, line, true, "1 1 1"));

    subset.forEach((topic, localIndex) => {
      const index = mapIndex * MAP_TOPICS_PER_PAGE + localIndex;
      const pos = positions[localIndex];
      const x = pos.x - boxW / 2;
      const y = pos.y - boxH / 2;
      page.ops.push(`0.93 0.91 1 rg 0.55 0.45 0.95 RG 1 w ${x} ${y} ${boxW} ${boxH} re B`);
      const lines = wrap(`${index + 1}. ${topic.title}`, boxW - 14, 10).slice(0, 4);
      lines.forEach((line, lineIndex) => centered(page.ops, pos.x, pos.y + 13 - lineIndex * 12, 10, line, true, "0.2 0.12 0.5"));
      page.links.push({ rect: [x, y, x + boxW, y + boxH], target: topicStarts[index] });
    });

    const button: [number, number, number, number] = [cx - 110, 28, cx + 110, 58];
    page.ops.push(`0.25 0.16 0.68 rg ${button[0]} ${button[1]} 220 30 re f`);
    centered(page.ops, cx, 39, 11, "Perguntas e revisão", true, "1 1 1");
    page.links.push({ rect: button, target: questionsStart });
    return page;
  });
}

export type MindMapPdfResult = { base64: string; pageCount: number };

export function createMindMapPdfDocument(doc: MindMapDoc): MindMapPdfResult {
  const topicGroups = doc.topics.map((topic, index) => buildTopicPages(topic, index + 1));
  const questionPages = buildListPages("Perguntas sobre o mapa mental", doc.questions.map((q) => q.question), "Perguntas");
  const answerPages = buildListPages("Gabarito comentado", doc.questions.map((q) => q.answer), "Gabarito");
  const mapCount = Math.ceil(doc.topics.length / MAP_TOPICS_PER_PAGE);
  const topicStarts: number[] = [];
  let cursor = mapCount;
  for (const group of topicGroups) {
    topicStarts.push(cursor);
    cursor += group.length;
  }
  const questionsStart = cursor;
  const maps = buildMapPages(doc, topicStarts, questionsStart);
  const pages = [...maps, ...topicGroups.flat(), ...questionPages, ...answerPages];

  pages.forEach((page, index) => {
    text(page.ops, 48, 25, 8, page.section, false, "0.45 0.45 0.5");
    text(page.ops, W - 92, 25, 8, `${index + 1} / ${pages.length}`, false, "0.45 0.45 0.5");
  });

  const objects: string[] = [];
  const add = (value: string) => { objects.push(value); return objects.length; };
  const catalogId = add("");
  const pagesId = add("");
  const regularFontId = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const boldFontId = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const pageIds = pages.map(() => add(""));

  pages.forEach((page, index) => {
    const stream = page.ops.join("\n");
    const contentId = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    const annotationIds = page.links.map((link) => add(
      `<< /Type /Annot /Subtype /Link /Rect [${link.rect.map((value) => value.toFixed(1)).join(" ")}] /Border [0 0 0] /Dest [${pageIds[link.target]} 0 R /Fit] >>`,
    ));
    objects[pageIds[index] - 1] = `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${regularFontId} 0 R /F2 ${boldFontId} 0 R >> >> /Contents ${contentId} 0 R /Annots [${annotationIds.map((id) => `${id} 0 R`).join(" ")}] >>`;
  });
  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R /PageMode /UseNone >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xref}\n%%EOF`;
  let binary = "";
  for (const char of pdf) binary += String.fromCharCode(char.charCodeAt(0) & 0xff);
  return { base64: btoa(binary), pageCount: pages.length };
}

export function createMindMapPdf(doc: MindMapDoc): string {
  return createMindMapPdfDocument(doc).base64;
}

export function mindMapToMarkdown(doc: MindMapDoc): string {
  return [
    `# ${doc.title}`,
    "## Mapa mental",
    ...doc.topics.map((topic, index) => `### ${index + 1}. ${topic.title}\n${topic.summary}\n${topic.points.map((point) => `- ${point}`).join("\n")}`),
    "## Perguntas sobre o mapa",
    ...doc.questions.map((question, index) => `${index + 1}. ${question.question}`),
    "## Gabarito comentado",
    ...doc.questions.map((question, index) => `${index + 1}. ${question.answer}`),
  ].join("\n\n");
}

export type MindMapValidation = { ok: boolean; failures: string[]; characterCount: number };

export function validateMindMapDoc(doc: MindMapDoc): MindMapValidation {
  const failures: string[] = [];
  const characterCount = doc.topics.reduce(
    (total, topic) => total + topic.title.length + topic.summary.length + topic.points.join(" ").length,
    0,
  );
  if (doc.topics.length < 8) failures.push("menos de 8 capítulos");
  if (doc.questions.length < 8) failures.push("menos de 8 perguntas");
  if (characterCount < 6500) failures.push("conteúdo total insuficiente");
  doc.topics.forEach((topic, index) => {
    if (topic.summary.length < 260) failures.push(`capítulo ${index + 1} com explicação curta`);
    if (topic.points.length < 5) failures.push(`capítulo ${index + 1} com poucos pontos-chave`);
    if (topic.points.some((point) => point.length < 45)) failures.push(`capítulo ${index + 1} contém ponto-chave superficial`);
  });
  return { ok: failures.length === 0, failures, characterCount };
}

export function parseMindMap(raw: string, fallbackTitle: string): MindMapDoc | null {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]);
    const topics: MindMapTopic[] = (Array.isArray(parsed.topics) ? parsed.topics : [])
      .map((topic: unknown) => {
        const value = topic as { title?: unknown; summary?: unknown; points?: unknown };
        return {
          title: String(value?.title ?? "").trim(),
          summary: String(value?.summary ?? "").trim(),
          points: (Array.isArray(value?.points) ? value.points : []).map((point) => String(point).trim()).filter(Boolean),
        };
      })
      .filter((topic: MindMapTopic) => topic.title && topic.summary);
    const questions: MindMapQuestion[] = (Array.isArray(parsed.questions) ? parsed.questions : [])
      .map((question: unknown) => {
        const value = question as { question?: unknown; answer?: unknown };
        return { question: String(value?.question ?? "").trim(), answer: String(value?.answer ?? "").trim() };
      })
      .filter((question: MindMapQuestion) => question.question && question.answer);
    const doc = { title: String(parsed.title ?? fallbackTitle).trim() || fallbackTitle, topics, questions };
    return validateMindMapDoc(doc).ok ? doc : null;
  } catch {
    return null;
  }
}