import { SANDBOX_LIMITS } from "../sandbox/contract";

export const FILE_LIMITS = { bytes: 2 * 1024 * 1024, expandedBytes: 16 * 1024 * 1024, rows: 10_000, columns: 40, sheets: 4, cellChars: 2000, timeoutMs: 15_000 } as const;
export type DataCell = string | number | boolean | null;
export type DataTable = { name: string; rows: Record<string, DataCell>[] };
export const isSpreadsheet = (name: string) => /\.(csv|xlsx)$/i.test(name);

/** Reject ambiguous headers/oversized data rather than silently truncating the user's file. */
export function normalizeTable(name: string, grid: unknown[][]): DataTable {
  const nonempty = grid.filter(row => row.some(v => v !== null && v !== undefined && v !== ""));
  const [header, ...body] = nonempty;
  if (!header || !body.length) throw new Error("A planilha precisa de cabeçalho e pelo menos uma linha de dados.");
  if (header.length > FILE_LIMITS.columns || body.length > FILE_LIMITS.rows) throw new Error("Limite: 40 colunas e 10.000 linhas por envio.");
  const columns = header.map(v => String(v ?? "").trim());
  if (columns.some(c => !c || c.length > 60) || new Set(columns).size !== columns.length) throw new Error("Use títulos de coluna únicos, preenchidos e com até 60 caracteres.");
  const rows = body.map(row => {
    if (row.length > columns.length) throw new Error("Há dados sem título de coluna. Corrija o cabeçalho.");
    return Object.fromEntries(columns.map((key, i) => {
      const value = row[i];
      const cell = value instanceof Date ? value.toISOString() : value ?? null;
      if (typeof cell === "string" && cell.length > FILE_LIMITS.cellChars) throw new Error("Uma célula excede 2.000 caracteres.");
      if (cell !== null && typeof cell !== "string" && typeof cell !== "boolean" && !(typeof cell === "number" && Number.isFinite(cell))) throw new Error("A planilha contém um valor não suportado.");
      return [key, cell];
    })) as Record<string, DataCell>;
  });
  return { name, rows };
}

export function combineTables(tables: DataTable[]): Record<string, DataTable["rows"]> {
  if (tables.length > FILE_LIMITS.sheets || tables.reduce((n, t) => n + t.rows.length, 0) > FILE_LIMITS.rows) throw new Error("Limite por envio: 4 tabelas e 10.000 linhas no total.");
  const input = Object.fromEntries(tables.map((t, i) => [`tabela_${i + 1}: ${t.name}`, t.rows]));
  if (new TextEncoder().encode(JSON.stringify(input)).length > SANDBOX_LIMITS.inputBytes) throw new Error("Os dados completos excedem 1 MB. Divida a planilha; nenhuma linha foi cortada.");
  return input;
}

/** Check ZIP declared sizes before Excel decompression; execution also has a disposable-worker watchdog. */
export function validateXlsxZip(bytes: ArrayBuffer) {
  const view = new DataView(bytes);
  let end = -1;
  for (let i = view.byteLength - 22; i >= Math.max(0, view.byteLength - 65_557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { end = i; break; }
  }
  if (end < 0) throw new Error("Arquivo XLSX inválido.");
  const count = view.getUint16(end + 10, true);
  let pos = view.getUint32(end + 16, true), total = 0;
  if (!count || count > 256) throw new Error("XLSX grande ou complexo demais.");
  for (let i = 0; i < count; i++) {
    if (pos + 46 > view.byteLength || view.getUint32(pos, true) !== 0x02014b50) throw new Error("Arquivo XLSX inválido.");
    total += view.getUint32(pos + 24, true);
    const length = view.getUint16(pos + 28, true);
    const name = new TextDecoder().decode(bytes.slice(pos + 46, pos + 46 + length));
    if ((view.getUint16(pos + 8, true) & 1) || /vbaProject|\.bin$/i.test(name) || total > FILE_LIMITS.expandedBytes) throw new Error("XLSX cifrado, com macros ou acima de 16 MB descompactados não é aceito.");
    pos += 46 + length + view.getUint16(pos + 30, true) + view.getUint16(pos + 32, true);
  }
}

export function readSpreadsheet(file: File): Promise<DataTable[]> {
  if (!isSpreadsheet(file.name) || file.size > FILE_LIMITS.bytes) return Promise.reject(new Error("Envie CSV ou XLSX de até 2 MB."));
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./files.worker.ts", import.meta.url), { type: "module" });
    const stop = () => { clearTimeout(timer); worker.terminate(); };
    const timer = setTimeout(() => { stop(); reject(new Error("A leitura excedeu 15 segundos. Divida a planilha.")); }, FILE_LIMITS.timeoutMs);
    worker.onmessage = (event: MessageEvent<{ tables?: DataTable[]; error?: string }>) => {
      stop();
      if (event.data.tables) resolve(event.data.tables);
      else reject(new Error(event.data.error || "Não foi possível ler a planilha."));
    };
    worker.onerror = () => { stop(); reject(new Error("Não foi possível ler a planilha.")); };
    worker.postMessage(file);
  });
}