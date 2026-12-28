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

export type SheetTable = { title: string; columns: string[]; rows: string[][]; totals?: string[] | null; notes?: string | null };

/** Largura aproximada de texto em Helvetica (unidades de 1/1000 * tamanho). */
function textWidth(text: string, size: number): number {
  let w = 0;
  for (const ch of text) w += /[il.,:;'|!]/.test(ch) ? 280 : /[mwMW@]/.test(ch) ? 850 : /[A-Z0-9]/.test(ch) ? 640 : 540;
  return (w / 1000) * size;
}

function wrapCell(text: string, width: number, size: number): string[] {
  const words = winAnsi(text).split(/\s+/).filter(Boolean);
  if (!words.length) return [""];
  const out: string[] = [];
  let cur = "";
  for (let word of words) {
    while (textWidth(word, size) > width && word.length > 1) {
      let cut = word.length - 1;
      while (cut > 1 && textWidth(word.slice(0, cut), size) > width) cut--;
      if (cur) { out.push(cur); cur = ""; }
      out.push(word.slice(0, cut));
      word = word.slice(cut);
    }
    const next = cur ? `${cur} ${word}` : word;
    if (textWidth(next, size) > width && cur) { out.push(cur); cur = word; } else cur = next;
  }
  if (cur) out.push(cur);
  return out;
}

/** Planilha em PDF: tabela real, cabeçalho repetido por página, orientação automática e totais. */
export function createTablePdf(table: SheetTable): { base64: string; pageCount: number } {
  const cols = Math.max(1, table.columns.length);
  const landscape = cols > 5;
  const W = landscape ? 792 : 612, H = landscape ? 612 : 792, M = 40;
  const size = cols > 8 ? 7.5 : 9, lead = size + 3, pad = 5;
  const usable = W - M * 2;
  const all = [table.columns, ...table.rows, ...(table.totals ? [table.totals] : [])];
  const need = table.columns.map((_, c) => Math.min(220, Math.max(40, ...all.map((r) => textWidth(winAnsi(r[c] ?? ""), size) + pad * 2))));
  const sum = need.reduce((a, b) => a + b, 0);
  const widths = need.map((n) => (n / sum) * usable);
  const numeric = table.columns.map((_, c) => table.rows.length > 0 && table.rows.every((r) => !r[c] || /^[\s R$€%+\-.,\d]+$/.test(r[c])));
  const color = { head: "0.357 0.263 0.851", alt: "0.953 0.945 0.992", line: "0.82 0.8 0.9", total: "0.886 0.867 0.98" };

  type Row = { cells: string[][]; h: number; kind: "head" | "body" | "total"; i: number };
  const mk = (r: string[], kind: Row["kind"], i: number): Row => {
    const cells = widths.map((w, c) => wrapCell(r[c] ?? "", w - pad * 2, size));
    return { cells, h: Math.max(...cells.map((l) => l.length)) * lead + pad * 2 - 3, kind, i };
  };
  const head = mk(table.columns, "head", -1);
  const body = [...table.rows.map((r, i) => mk(r, "body", i)), ...(table.totals ? [mk(table.totals, "total", -1)] : [])];

  const pages: string[] = [];
  let ops: string[] = [];
  let y = 0;
  const drawRow = (row: Row) => {
    const fill = row.kind === "head" ? color.head : row.kind === "total" ? color.total : row.i % 2 ? color.alt : null;
    if (fill) ops.push(`${fill} rg ${M} ${(y - row.h).toFixed(1)} ${usable.toFixed(1)} ${row.h.toFixed(1)} re f`);
    ops.push(`${color.line} RG 0.5 w ${M} ${(y - row.h).toFixed(1)} m ${W - M} ${(y - row.h).toFixed(1)} l S`);
    let x = M;
    row.cells.forEach((lines, c) => {
      const txt = row.kind === "head" ? "1 1 1" : "0.1 0.1 0.15";
      const font = row.kind === "body" ? "F1" : "F2";
      lines.forEach((ln, li) => {
        const tx = numeric[c] && row.kind !== "head" ? x + widths[c] - pad - textWidth(ln, size) : x + pad;
        ops.push(`BT ${txt} rg /${font} ${size} Tf ${tx.toFixed(1)} ${(y - pad - size - li * lead + 2).toFixed(1)} Td (${escapePdf(ln)}) Tj ET`);
      });
      x += widths[c];
    });
    y -= row.h;
  };
  const newPage = (first: boolean) => {
    if (ops.length) pages.push(ops.join("\n"));
    ops = [];
    y = H - M;
    if (first) {
      ops.push(`BT 0.1 0.1 0.15 rg /F2 16 Tf ${M} ${y - 16} Td (${escapePdf(winAnsi(table.title).slice(0, 90))}) Tj ET`);
      y -= 30;
    }
    drawRow(head);
  };
  newPage(true);
  for (const row of body) {
    if (y - row.h < M + 20) newPage(false);
    drawRow(row);
  }
  if (table.notes) {
    for (const ln of wrapCell(table.notes, usable, 8)) {
      if (y - 14 < M) newPage(false);
      y -= 12;
      ops.push(`BT 0.35 0.35 0.4 rg /F1 8 Tf ${M} ${y.toFixed(1)} Td (${escapePdf(ln)}) Tj ET`);
    }
  }
  pages.push(ops.join("\n"));

  const n = pages.length;
  const objects: string[] = ["<< /Type /Catalog /Pages 2 0 R >>"];
  const pageIds = pages.map((_, i) => 3 + i * 2);
  const f1 = 3 + n * 2, f2 = f1 + 1;
  objects.push(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${n} >>`);
  pages.forEach((stream, i) => {
    const s = `${stream}\nBT 0.5 0.5 0.55 rg /F1 7 Tf ${W - M - 40} 20 Td (${i + 1} / ${n}) Tj ET`;
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${3 + i * 2 + 1} 0 R >>`);
    objects.push(`<< /Length ${s.length} >>\nstream\n${s}\nendstream`);
  });
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((o, i) => { offsets.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const o of offsets) pdf += `${String(o).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  let bin = "";
  for (const ch of pdf) bin += String.fromCharCode(ch.charCodeAt(0) & 0xff);
  return { base64: btoa(bin), pageCount: n };
}
