/**
 * NEXORA — XLSX STRUCTURED PARSER
 *
 * Lê a planilha real (zip + sheetXML + sharedStrings), detecta cabeçalhos
 * (data, descrição, valor, tipo, saldo, forma de pagamento) e converte para o
 * Canonical Financial Model. Sem heurística de PDF, sem valor inventado.
 */
import { unzipSync, strFromU8 } from "fflate";
import { normDate, normValue } from "./finance-parser.server";
import { emptyExtraction, type CanonicalExtraction, type CanonicalTransaction } from "./financial-canonical-model";

type Grid = string[][];

const COL = {
  date: /^(data|date|dt|data do lan|data lan|competencia|compet[êe]ncia)/i,
  description: /^(descri|hist[oó]rico|lan[cç]amento|detalhe|memo|estabelecimento)/i,
  amount: /^(valor|amount|montante|quantia|total)/i,
  type: /^(tipo|type|natureza|d[eé]bito\/cr[eé]dito|dc)/i,
  balance: /^(saldo|balance)/i,
  method: /^(forma|meio|m[eé]todo|pagamento|payment)/i,
};

function cellRefColumn(ref: string): number {
  const letters = ref.replace(/\d+/g, "");
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.toUpperCase().charCodeAt(0) - 64);
  return n - 1;
}

function unescapeXml(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/** Extrai a primeira planilha como grade de strings. */
export function readXlsxGrid(bytes: Uint8Array): Grid {
  const files = unzipSync(bytes);
  const sharedRaw = files["xl/sharedStrings.xml"];
  const shared: string[] = [];
  if (sharedRaw) {
    for (const si of strFromU8(sharedRaw).matchAll(/<si>([\s\S]*?)<\/si>/g)) {
      const text = [...(si[1] ?? "").matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((m) => m[1] ?? "").join("");
      shared.push(unescapeXml(text));
    }
  }
  const sheetKey = Object.keys(files).find((k) => /^xl\/worksheets\/sheet\d*\.xml$/.test(k));
  if (!sheetKey) return [];
  const xml = strFromU8(files[sheetKey]!);

  const grid: Grid = [];
  for (const rowMatch of xml.matchAll(/<row[^>]*r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g)) {
    const rowIndex = Number(rowMatch[1]) - 1;
    const cells: string[] = [];
    for (const c of (rowMatch[2] ?? "").matchAll(/<c([^>]*)>([\s\S]*?)<\/c>/g)) {
      const attrs = c[1] ?? "";
      const inner = c[2] ?? "";
      const ref = attrs.match(/r="([A-Z]+\d+)"/)?.[1] ?? "";
      const colIndex = ref ? cellRefColumn(ref) : cells.length;
      const type = attrs.match(/t="(\w+)"/)?.[1];
      let value = "";
      if (type === "inlineStr") value = unescapeXml([...inner.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((m) => m[1] ?? "").join(""));
      else if (type === "s") value = shared[Number(inner.match(/<v>(\d+)<\/v>/)?.[1] ?? -1)] ?? "";
      else if (type === "str") value = unescapeXml(inner.match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? "");
      else value = inner.match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? "";
      cells[colIndex] = value.trim();
    }
    grid[rowIndex] = Array.from({ length: cells.length }, (_, i) => cells[i] ?? "");
  }
  return grid.filter(Boolean).filter((r) => r.some((c) => c));
}

export function parseXlsx(bytes: Uint8Array, opts: { documentId?: string | null } = {}): CanonicalExtraction {
  const out = emptyExtraction("XLSX");
  let grid: Grid;
  try {
    grid = readXlsxGrid(bytes);
  } catch {
    out.unparsed_rows.push({ page: 1, text: "XLSX_UNREADABLE", reason: "XLSX_UNZIP_FAILED" });
    return out;
  }
  if (!grid.length) return out;

  // 1. Localizar linha de cabeçalho
  let headerRow = -1;
  let map: Record<keyof typeof COL, number> = { date: -1, description: -1, amount: -1, type: -1, balance: -1, method: -1 };
  for (let r = 0; r < Math.min(grid.length, 15); r++) {
    const row = grid[r]!;
    const candidate: typeof map = { date: -1, description: -1, amount: -1, type: -1, balance: -1, method: -1 };
    row.forEach((cell, i) => {
      for (const key of Object.keys(COL) as (keyof typeof COL)[]) {
        if (candidate[key] === -1 && COL[key].test(cell.trim())) candidate[key] = i;
      }
    });
    if (candidate.date >= 0 && candidate.amount >= 0) {
      headerRow = r;
      map = candidate;
      break;
    }
  }
  if (headerRow === -1) {
    out.unparsed_rows.push({ page: 1, text: (grid[0] ?? []).join(" | ").slice(0, 200), reason: "XLSX_HEADER_NOT_FOUND" });
    return out;
  }

  // 2. Converter linhas
  for (let r = headerRow + 1; r < grid.length; r++) {
    const row = grid[r]!;
    const rawText = row.join(" | ").slice(0, 240);
    if (!row.some((c) => c)) continue;
    const rawDate = row[map.date] ?? "";
    const rawAmount = row[map.amount] ?? "";
    const description = (map.description >= 0 ? row[map.description] : "") ?? "";
    const date = normDate(rawDate.includes("T") ? rawDate.slice(0, 10) : rawDate);
    const numeric = rawAmount === "" ? null : /^-?\d+(\.\d+)?$/.test(rawAmount) ? Number(rawAmount) : normValue(rawAmount);

    if (!date || numeric === null || numeric === 0 || !description) {
      if (/\d/.test(rawText)) out.unparsed_rows.push({ page: 1, text: rawText, reason: "XLSX_ROW_INCOMPLETE" });
      continue;
    }

    const typeCell = (map.type >= 0 ? row[map.type] : "") ?? "";
    const direction = /d[eé]bito|debit|sa[ií]da|despesa/i.test(typeCell)
      ? "debit"
      : /cr[eé]dito|credit|entrada|receita/i.test(typeCell)
        ? "credit"
        : numeric < 0 ? "debit" : "credit";

    const tx: CanonicalTransaction = {
      date,
      description: description.slice(0, 120),
      amount_cents: Math.abs(Math.round(numeric * 100)),
      direction,
      transaction_type: typeCell || null,
      category: null,
      merchant: null,
      payment_method: (map.method >= 0 ? row[map.method] : null) || null,
      recurrence: null,
      classification: null,
      provenance: {
        document_id: opts.documentId ?? null,
        page_number: 1,
        source_text: rawText,
        source_line: r + 1,
        source_position: `row:${r + 1}`,
        extracted_value: rawAmount,
        normalized_value: numeric,
      },
      confidence: 0.98,
    };
    out.transactions.push(tx);
  }

  out.layout_confidence = out.unparsed_rows.length ? 0.85 : 1;
  return out;
}
