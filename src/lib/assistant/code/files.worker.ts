import Papa from "papaparse";
import readXlsxFile from "read-excel-file/web-worker";
import { combineTables, normalizeTable, validateXlsxZip } from "./files";

self.onmessage = async (event: MessageEvent<File>) => {
  try {
    const file = event.data;
    let tables;
    if (/\.csv$/i.test(file.name)) {
      const parsed = Papa.parse<string[]>(await file.text(), { skipEmptyLines: "greedy" });
      if (parsed.errors.length) throw new Error("CSV malformado. Confira separadores e aspas.");
      tables = [normalizeTable(file.name, parsed.data)];
    } else {
      const bytes = await file.arrayBuffer();
      validateXlsxZip(bytes);
      const sheets = await readXlsxFile(bytes);
      tables = sheets.filter(s => s.data.some(r => r.some(v => v !== null))).map(s => normalizeTable(`${file.name} / ${s.sheet}`, s.data));
    }
    if (!tables.length) throw new Error("A planilha está vazia.");
    combineTables(tables);
    self.postMessage({ tables });
  } catch (error) { self.postMessage({ error: error instanceof Error ? error.message : "Arquivo inválido." }); }
};