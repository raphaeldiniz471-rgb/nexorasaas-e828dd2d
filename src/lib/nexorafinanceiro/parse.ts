// Leitura determinística de extratos/faturas: só o que está escrito no PDF vira lançamento.
export type ParsedTx = { occurred_on: string; description: string; amount: number; kind: "income" | "expense"; category: string };

const RULES: Array<[RegExp, string]> = [
  [/mercado|supermerc|padaria|a[cç]ougue|hortifr|atacad/i, "Mercado"],
  [/ifood|restaur|lanch|pizza|burger|bar\b|cafe|caf[eé]/i, "Alimentação"],
  [/uber|99|posto|combust|gasolina|estacion|ped[aá]gio|metr[oô]|onibus|ônibus/i, "Transporte"],
  [/aluguel|condom|energia|luz|[aá]gua|g[aá]s|internet|telefon|vivo|claro|tim\b|oi\b/i, "Casa e contas"],
  [/farm[aá]cia|drogaria|m[eé]dic|hospital|cl[ií]nica|plano de sa[uú]de|odonto/i, "Saúde"],
  [/netflix|spotify|prime|disney|hbo|youtube|assinatura/i, "Assinaturas"],
  [/escola|faculdade|curso|livraria|udemy/i, "Educação"],
  [/loja|shopping|magalu|amazon|mercado ?livre|shopee|renner|riachuelo/i, "Compras"],
  [/sal[aá]rio|folha|pro-?labore|pagamento recebido/i, "Salário"],
  [/pix recebido|transf.*recebida|ted recebida|dep[oó]sito|cr[eé]dito em conta/i, "Recebimentos"],
  [/tarifa|juros|iof|anuidade|multa/i, "Tarifas e juros"],
];

export function categorize(desc: string, kind: "income" | "expense"): string {
  for (const [re, cat] of RULES) if (re.test(desc)) return cat;
  return kind === "income" ? "Recebimentos" : "Outros";
}

const toNumber = (s: string) => Number(s.replace(/\./g, "").replace(",", "."));

/** Linha precisa ter data (dd/mm ou dd/mm/aaaa) e valor (1.234,56). Sem os dois, é ignorada. */
export function parseStatement(text: string, refYear = new Date().getFullYear()): ParsedTx[] {
  const out: ParsedTx[] = [];
  for (const raw of text.split(/\n/)) {
    const line = raw.replace(/\s+/g, " ").trim();
    const d = line.match(/\b(\d{2})\/(\d{2})(?:\/(\d{2,4}))?\b/);
    const values = [...line.matchAll(/(-|−)?\s?(?:R\$\s?)?(\d{1,3}(?:\.\d{3})*,\d{2})(\s?[DC-])?/g)];
    if (!d || !values.length) continue;
    const v = values[0];
    const amount = toNumber(v[2]);
    if (!amount || amount <= 0) continue;
    const day = +d[1], month = +d[2];
    if (day < 1 || day > 31 || month < 1 || month > 12) continue;
    let year = d[3] ? +d[3] : refYear;
    if (year < 100) year += 2000;
    const desc = line.replace(d[0], "").replace(v[0], "").replace(/R\$/g, "").replace(/\s+/g, " ").trim().slice(0, 140) || "Lançamento do PDF";
    const negative = !!v[1] || /\bD\b|-\s*$/.test(v[3] ?? "");
    const credit = /\bC\b/.test(v[3] ?? "") || /recebid|cr[eé]dito|dep[oó]sito|sal[aá]rio|estorno/i.test(desc);
    const kind: "income" | "expense" = negative ? "expense" : credit ? "income" : "expense";
    out.push({ occurred_on: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`, description: desc, amount, kind, category: categorize(desc, kind) });
  }
  return out;
}

export async function extractPdfText(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const lines: string[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const rows = new Map<number, Array<{ x: number; s: string }>>();
    for (const it of content.items as Array<{ str: string; transform: number[] }>) {
      if (!it.str?.trim()) continue;
      const y = Math.round(it.transform[5]);
      const key = [...rows.keys()].find((k) => Math.abs(k - y) <= 2) ?? y;
      (rows.get(key) ?? rows.set(key, []).get(key)!).push({ x: it.transform[4], s: it.str });
    }
    [...rows.entries()].sort((a, b) => b[0] - a[0]).forEach(([, r]) => lines.push(r.sort((a, b) => a.x - b.x).map((c) => c.s).join(" ")));
  }
  return lines.join("\n");
}

export const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
