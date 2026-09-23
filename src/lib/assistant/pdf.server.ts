/**
 * Gerador de PDF real do Assistente — sem dependências externas.
 * Suporta acentuação (WinAnsi), paginação automática e documentos longos
 * (apostilas, e-books, planos de estudo, relatórios).
 */
const MAX_PAGES = 120;
const LINES_PER_PAGE = 48;
const MAX_COLS = 92;

/** Mantém acentos (WinAnsi cobre Latin-1) e troca o que não é representável. */
function winAnsi(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[^\n\x20-\xFF]/g, "?");
}

function escapePdf(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function wrap(line: string): string[] {
  if (!line.trim()) return [""];
  const words = line.split(/\s+/);
  const out: string[] = [];
  let current = "";
  for (const word of words) {
    if (`${current} ${word}`.trim().length > MAX_COLS) {
      if (current) out.push(current);
      current = word.length > MAX_COLS ? word.slice(0, MAX_COLS) : word;
    } else current = `${current} ${word}`.trim();
  }
  if (current) out.push(current);
  return out;
}

type Line = { text: string; heading: boolean };

export function createAssistantPdf(title: string, content: string): string {
  const raw = winAnsi(content).split(/\r?\n/);
  const lines: Line[] = [{ text: winAnsi(title), heading: true }, { text: "", heading: false }];
  for (const line of raw) {
    const heading = /^\s*(#{1,6}\s|\*\*[^*]+\*\*\s*$)/.test(line);
    const clean = line
      .replace(/^\s*#{1,6}\s*/, "")
      .replace(/\*\*/g, "")
      .replace(/^\s*[-*]\s/, "- ");
    for (const part of wrap(clean)) lines.push({ text: part, heading });
  }

  const pages: Line[][] = [];
  for (let i = 0; i < lines.length && pages.length < MAX_PAGES; i += LINES_PER_PAGE) {
    pages.push(lines.slice(i, i + LINES_PER_PAGE));
  }
  if (!pages.length) pages.push([{ text: winAnsi(title), heading: true }]);

  const fontObj = 3 + pages.length * 2;
  const objects: string[] = [];
  const pageIds = pages.map((_, index) => 3 + index * 2);

  objects.push("<< /Type /Catalog /Pages 2 0 R >>");
  objects.push(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`);

  pages.forEach((pageLines, index) => {
    const contentId = 3 + index * 2 + 1;
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontObj} 0 R >> >> /Contents ${contentId} 0 R >>`,
    );
    const body = pageLines
      .map((line, i) => {
        const first = index === 0 && i === 0;
        const size = line.heading ? (first ? 18 : 13) : 10;
        const lead = line.heading ? (first ? 26 : 18) : 14;
        return `/F1 ${size} Tf\n(${escapePdf(line.text)}) Tj\n0 -${lead} Td`;
      })
      .join("\n");
    const stream = `BT\n48 744 Td\n${body}\nET`;
    objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  });

  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;

  let binary = "";
  for (const ch of pdf) binary += String.fromCharCode(ch.charCodeAt(0) & 0xff);
  return btoa(binary);
}
