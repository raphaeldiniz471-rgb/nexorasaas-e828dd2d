import Papa from "papaparse";
import type { CodeOutput } from "./route";

export function exportRows(output: CodeOutput): (string | number | null)[][] {
  return [
    ["Indicador", "Valor", "Unidade"],
    ...output.metrics.map(m => [m.label, m.format === "money_cents" ? m.value / 100 : m.value, m.format === "money_cents" ? "BRL" : m.format === "percent" ? "%" : "número"]),
    ...(output.table ? [[], output.table.columns, ...output.table.rows] : []),
    ...(output.notes.length ? [[], ["Premissas"], ...output.notes.map(n => [n])] : []),
  ];
}

/** CSV strings are escaped against spreadsheet formula injection; numbers retain their numeric type in XLSX. */
export function resultCsv(output: CodeOutput): string {
  return "\uFEFF" + Papa.unparse(exportRows(output), { delimiter: ";", newline: "\r\n", escapeFormulae: true });
}

export async function resultXlsx(output: CodeOutput): Promise<Blob> {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  return writeXlsxFile(exportRows(output).map(row => row.map(value => value === null ? null : { value, type: typeof value === "number" ? Number : String }))).toBlob();
}

export async function deliverResult(blob: Blob, filename: string) {
  const file = new File([blob], filename, { type: blob.type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: filename }); return; }
    catch (error) { if (error instanceof DOMException && error.name === "AbortError") return; }
  }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}