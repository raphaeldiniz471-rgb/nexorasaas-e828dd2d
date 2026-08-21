/**
 * NEXORA FINANCIAL INGESTION
 * Documento real -> validação -> detecção de formato -> extração estruturada.
 * Nenhum dado é inventado. PDF sem camada de texto => OCR_REQUIRED.
 */

export type FinancialFormat = "PDF" | "OFX" | "XLSX" | "CSV" | "TSV" | "TXT" | "UNKNOWN";

export type ProcessingStatus =
  | "EXTRACTED"
  | "DOCUMENT_INCOMPLETE"
  | "OCR_REQUIRED"
  | "NO_VERIFIABLE_DATA"
  | "UNSUPPORTED_FORMAT"
  | "INVALID_FILE"
  | "FAILED";

export type ExtractedPage = { pageNumber: number; text: string };

export type IngestionResult = {
  format: FinancialFormat;
  status: ProcessingStatus;
  pages: ExtractedPage[];
  fullText: string;
  pageCount: number;
  ocrUsed: boolean;
  checksum: string;
  fileSize: number;
  mimeType: string;
  warnings: string[];
  pagesWithoutText: number[];
  error?: string;
};

const MAX_BYTES = 20 * 1024 * 1024;

export function decodeBase64(b64: string): Uint8Array {
  const clean = b64.includes(",") ? b64.slice(b64.indexOf(",") + 1) : b64;
  const bin = atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", bytes as unknown as ArrayBuffer);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function validateFinancialFile(bytes: Uint8Array, fileName: string): { ok: boolean; error?: string } {
  if (!bytes || bytes.length === 0) return { ok: false, error: "EMPTY_FILE" };
  if (bytes.length > MAX_BYTES) return { ok: false, error: "FILE_TOO_LARGE" };
  if (!fileName || fileName.length > 300) return { ok: false, error: "INVALID_FILE_NAME" };
  return { ok: true };
}

function asciiHead(bytes: Uint8Array, n = 2048): string {
  let s = "";
  const len = Math.min(n, bytes.length);
  for (let i = 0; i < len; i++) s += String.fromCharCode(bytes[i]!);
  return s;
}

function isProbablyBinary(bytes: Uint8Array): boolean {
  const len = Math.min(4096, bytes.length);
  let ctrl = 0;
  for (let i = 0; i < len; i++) {
    const b = bytes[i]!;
    if (b === 0) return true;
    if (b < 9 || (b > 13 && b < 32)) ctrl++;
  }
  return ctrl / Math.max(1, len) > 0.05;
}

/** Detecta o formato pela assinatura/conteúdo real — nunca só pela extensão. */
export function detectFinancialFormat(bytes: Uint8Array, fileName = ""): FinancialFormat {
  const head = asciiHead(bytes);
  if (head.startsWith("%PDF-") || head.slice(0, 1024).includes("%PDF-")) return "PDF";
  if (/<OFX>|OFXHEADER|<STMTTRN>/i.test(head)) return "OFX";
  // ZIP (PK\x03\x04) + marcador de planilha = XLSX real (formato binário suportado).
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && /xl\/|\[Content_Types\]/.test(asciiHead(bytes, 6000))) return "XLSX";
  if (isProbablyBinary(bytes)) return "UNKNOWN";

  const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes.slice(0, 8192));
  const lines = text.split(/\r?\n/).filter((l) => l.trim()).slice(0, 20);
  const tabs = lines.filter((l) => l.includes("\t")).length;
  const semis = lines.filter((l) => (l.match(/;/g) ?? []).length >= 1).length;
  const commas = lines.filter((l) => (l.match(/,/g) ?? []).length >= 2).length;
  if (tabs >= Math.max(2, lines.length * 0.5)) return "TSV";
  if (semis >= Math.max(2, lines.length * 0.5) || commas >= Math.max(2, lines.length * 0.5)) return "CSV";
  if (lines.length > 0) return "TXT";
  const ext = fileName.toLowerCase().split(".").pop() ?? "";
  if (ext === "csv") return "CSV";
  if (ext === "tsv") return "TSV";
  if (ext === "txt") return "TXT";
  return "UNKNOWN";
}

/** Extração real de texto de PDF por página (unpdf). */
export async function extractPdfText(bytes: Uint8Array): Promise<{ pages: ExtractedPage[]; fullText: string; pageCount: number }> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(bytes));
  const { totalPages, text } = await extractText(pdf, { mergePages: false });
  const arr: string[] = Array.isArray(text) ? text : [String(text ?? "")];
  const pageCount = totalPages ?? arr.length;
  const pages = Array.from({ length: pageCount }, (_, i) => ({
    pageNumber: i + 1,
    text: (arr[i] ?? "").replace(/\u0000/g, "").replace(/\r\n?/g, "\n").trim(),
  }));
  const fullText = pages.map((p) => `--- PÁGINA ${p.pageNumber} ---\n${p.text}`).join("\n\n");
  return { pages, fullText, pageCount };
}

function hasTextLayer(fullText: string): boolean {
  const letters = (fullText.match(/[A-Za-zÀ-ÿ]/g) ?? []).length;
  return fullText.trim().length >= 40 && letters >= 20;
}

export async function ingestFinancialDocument(input: {
  bytes: Uint8Array;
  fileName: string;
  mimeType?: string;
}): Promise<IngestionResult> {
  const { bytes, fileName } = input;
  const warnings: string[] = [];
  const base = {
    pages: [] as ExtractedPage[],
    fullText: "",
    pageCount: 0,
    ocrUsed: false,
    fileSize: bytes?.length ?? 0,
    mimeType: input.mimeType || "application/octet-stream",
    warnings,
    pagesWithoutText: [] as number[],
  };

  const valid = validateFinancialFile(bytes, fileName);
  if (!valid.ok) {
    return { ...base, format: "UNKNOWN", status: "INVALID_FILE", checksum: "", error: valid.error };
  }

  const checksum = await sha256Hex(bytes);
  const format = detectFinancialFormat(bytes, fileName);

  if (format === "UNKNOWN") {
    return { ...base, format, status: "UNSUPPORTED_FORMAT", checksum, error: "UNSUPPORTED_FORMAT" };
  }

  if (format === "PDF") {
    try {
      const { pages, fullText, pageCount } = await extractPdfText(bytes);
      const pagesWithoutText = pages.filter((page) => !hasTextLayer(page.text)).map((page) => page.pageNumber);
      const pagesWithText = pages.filter((page) => !pagesWithoutText.includes(page.pageNumber));
      if (!pagesWithText.length) {
        warnings.push("PDF sem camada de texto extraível. OCR necessário.");
        return { ...base, format, status: "OCR_REQUIRED", checksum, pageCount, pages, pagesWithoutText };
      }
      if (pagesWithoutText.length) {
        // INVARIANTE: leitura parcial NUNCA vira "EXTRACTED" — a análise é bloqueada a jusante.
        warnings.push(`PAGES_WITHOUT_TEXT_LAYER: ${pagesWithoutText.join(", ")}. Leitura incompleta; análise bloqueada.`);
        return { ...base, format, status: "DOCUMENT_INCOMPLETE", checksum, pages, fullText, pageCount, pagesWithoutText };
      }
      return { ...base, format, status: "EXTRACTED", checksum, pages, fullText, pageCount, pagesWithoutText };
    } catch (e: unknown) {
      return {
        ...base,
        format,
        status: "FAILED",
        checksum,
        error: `PDF_EXTRACTION_FAILED: ${(e as Error)?.message ?? "unknown"}`,
      };
    }
  }

  if (format === "XLSX") {
    // XLSX é lido como planilha estruturada (parser dedicado), não como texto.
    return { ...base, format, status: "EXTRACTED", checksum, pages: [], fullText: "", pageCount: 1 };
  }

  const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes).replace(/\u0000/g, "");
  if (!text.trim()) return { ...base, format, status: "NO_VERIFIABLE_DATA", checksum };
  return {
    ...base,
    format,
    status: "EXTRACTED",
    checksum,
    pages: [{ pageNumber: 1, text }],
    fullText: text,
    pageCount: 1,
  };
}
