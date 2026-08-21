export type ParsedTx = {
  date: string;
  description: string;
  value: number; // negativo = gasto, positivo = receita
  method: string;
};

const MONTHS: Record<string, string> = {
  jan: "01", fev: "02", mar: "03", abr: "04", mai: "05", jun: "06",
  jul: "07", ago: "08", set: "09", out: "10", nov: "11", dez: "12",
};

function normDate(raw: string): string | null {
  const s = raw.trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{2})[/.-](\d{2})[/.-](\d{4})/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  m = s.match(/^(\d{2})[/.-](\d{2})[/.-](\d{2})$/);
  if (m) return `20${m[3]}-${m[2]}-${m[1]}`;
  m = s.match(/^(\d{8})$/); // OFX YYYYMMDD
  if (m) return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
  m = s.toLowerCase().match(/^(\d{1,2})\s*(?:de\s*)?([a-zç]{3})/);
  if (m && MONTHS[m[2]!]) return `${new Date().getFullYear()}-${MONTHS[m[2]!]}-${m[1]!.padStart(2, "0")}`;
  return null;
}

function normValue(raw: string): number | null {
  let s = raw.replace(/\s|R\$|BRL/gi, "").trim();
  if (!s) return null;
  const suffix = s.match(/([DC])$/i)?.[1]?.toUpperCase();
  const neg = /^-/.test(s) || /^\(.*\)$/.test(s) || suffix === "D";
  s = s.replace(/[DC]$/i, "").replace(/[()]/g, "").replace(/^-/, "");
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(?:\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  else s = s.replace(/,/g, "");
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  if (!isFinite(n)) return null;
  return neg ? -n : n;
}

function detectMethod(desc: string): string {
  const d = desc.toLowerCase();
  if (/\bpix\b/.test(d)) return "PIX";
  if (/boleto|pagamento de conta|darf|tributo/.test(d)) return "Boleto";
  if (/cr[eé]dito|cartao de credito|cart[ãa]o de cr[ée]dito|parcel/.test(d)) return "Cartão de Crédito";
  if (/d[eé]bito/.test(d)) return "Cartão de Débito";
  if (/ted|doc|transfer/.test(d)) return "Transferência";
  if (/saque|dinheiro/.test(d)) return "Dinheiro";
  return "Outros";
}

const CATEGORY_RULES: [RegExp, string][] = [
  [/ifood|rappi|restaurante|lanche|pizza|burger|padaria|mercado|supermerc|carrefour|assai|atacad|hortifruti|p[aã]o de a[cç]|bar\b|cafe|starbucks/i, "Alimentação"],
  [/aluguel|condom[ií]nio|energia|luz|cemig|enel|[aá]gua|sabesp|g[aá]s|internet|vivo|claro|tim\b|net\b|iptu/i, "Moradia"],
  [/uber|99app|99\s|taxi|combust|posto|shell|ipiranga|petrobr|estacion|pedagio|metro|bilhete|onibus|passagem/i, "Transporte"],
  [/farmacia|drogaria|hospital|clinica|medic|laborat|unimed|amil|plano de sa[uú]de|dentist/i, "Saúde"],
  [/netflix|spotify|disney|hbo|max\b|prime video|cinema|show|ingresso|steam|playstation|xbox|game/i, "Lazer"],
  [/escola|faculdade|curso|udemy|alura|livr|universidade|mensalidade escolar/i, "Educação"],
  [/academia|smartfit|gym|crossfit|pilates/i, "Saúde"],
  [/amazon|mercadolivre|shopee|aliexpress|magalu|americanas|shein|loja|store|apple|samsung/i, "Compras"],
  [/salario|sal[aá]rio|pagamento recebido|rendimento|dividendo|pix recebido|transferencia recebida|estorno|reembolso/i, "Receitas"],
  [/tarifa|juros|iof|anuidade|multa|encargo/i, "Taxas"],
];

function categorize(desc: string): string {
  for (const [re, cat] of CATEGORY_RULES) if (re.test(desc)) return cat;
  return "Outros";
}

function cleanDesc(raw: string): string {
  return raw
    .replace(/["']/g, "")
    .replace(/\s+/g, " ")
    .replace(/\b\d{4,}\b/g, "")
    .replace(/(compra|pagamento|debito|d[eé]bito|cart[ãa]o|pix|ted|doc)\s+(cartao|enviado|recebido|eletron\w*)?/gi, "")
    .trim()
    .replace(/^[-*•\s]+/, "")
    .slice(0, 48) || "Não identificado";
}

function merchantKey(desc: string): string {
  const c = cleanDesc(desc).toLowerCase();
  const w = c.split(/[\s/*-]+/).filter((x) => x.length > 2).slice(0, 2).join(" ");
  return (w || c).replace(/\b\w/g, (m) => m.toUpperCase());
}

/** OFX / QFX */
function parseOfx(text: string): ParsedTx[] {
  const out: ParsedTx[] = [];
  const blocks = text.match(/<STMTTRN>[\s\S]*?<\/STMTTRN>/gi) ?? [];
  for (const b of blocks) {
    const get = (tag: string) => {
      const m = b.match(new RegExp(`<${tag}>([^<\r\n]*)`, "i"));
      return m ? m[1]!.trim() : "";
    };
    const date = normDate(get("DTPOSTED").slice(0, 8));
    const value = normValue(get("TRNAMT"));
    const desc = get("MEMO") || get("NAME") || get("TRNTYPE");
    if (date && value !== null) out.push({ date, description: desc, value, method: detectMethod(desc) });
  }
  return out;
}

/** Data plausível: entre 2000 e 1 ano no futuro */
function isPlausibleDate(iso: string): boolean {
  const t = Date.parse(iso + "T00:00:00Z");
  if (!isFinite(t)) return false;
  const min = Date.UTC(2000, 0, 1);
  const max = Date.now() + 365 * 86400000;
  return t >= min && t <= max;
}

/** Descrição significativa: ao menos 3 letras e não só ruído/estrutura de PDF */
export function isMeaningfulDescription(desc: string): boolean {
  const d = (desc ?? "").trim();
  if (d.length < 3) return false;
  const letters = (d.match(/[A-Za-zÀ-ÿ]/g) ?? []).length;
  if (letters < 3) return false;
  if (letters / d.length < 0.3) return false;
  // estruturas internas de PDF nunca são transações
  if (/\b(obj|endobj|stream|endstream|xref|trailer|startxref|FlateDecode|MediaBox|Producer|CreationDate|ModDate|Font|Type0|Catalog|Metadata|Linearized)\b/i.test(d)) return false;
  if (/^[\d\s.,;:/\\|+_-]+$/.test(d)) return false;
  return true;
}

function isValidAmount(v: number): boolean {
  return isFinite(v) && v !== 0 && Math.abs(v) < 1_000_000_000 && Math.abs(v) >= 0.01;
}

/** Valor monetário explícito: exige separador decimal ou símbolo de moeda. */
const MONEY_RE = /(?:R\$\s?)?-?\(?\d{1,3}(?:\.\d{3})+,\d{2}\)?(?:\s*[DC](?![A-Za-zÀ-ÿ]))?|(?:R\$\s?)?-?\(?\d+,\d{2}\)?(?:\s*[DC](?![A-Za-zÀ-ÿ]))?|(?:R\$\s?)-?\(?\d+(?:\.\d{2})?\)?(?:\s*[DC](?![A-Za-zÀ-ÿ]))?|-?\d+\.\d{2}(?![\d.])(?:\s*[DC](?![A-Za-zÀ-ÿ]))?/g;

/** CSV / TSV / texto tabular livre — endurecido contra falsos positivos */
function parseDelimited(text: string): ParsedTx[] {
  const out: ParsedTx[] = [];
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  for (const line of lines) {
    if (line.length > 400) continue; // linhas gigantes = ruído binário
    const delimited = /[;\t]/.test(line) || (line.match(/,/g) ?? []).length >= 2;
    if (delimited) {
      const cols = line.includes(";") ? line.split(";") : line.includes("\t") ? line.split("\t") : line.split(",");
      if (cols.length >= 3) {
        const date = normDate(cols[0]!);
        if (date && isPlausibleDate(date)) {
          let value: number | null = null;
          let vi = -1;
          for (let i = cols.length - 1; i >= 1; i--) {
            const raw = cols[i]!.trim();
            if (!raw) continue;
            if (!MONEY_RE.test(raw)) { MONEY_RE.lastIndex = 0; continue; }
            MONEY_RE.lastIndex = 0;
            const v = normValue(raw);
            if (v !== null) { value = v; vi = i; break; }
          }
          const desc = (vi > 1 ? cols.slice(1, vi).join(" ") : cols.slice(1).join(" ")).trim();
          if (value !== null && isValidAmount(value) && isMeaningfulDescription(desc)) {
            out.push({ date, description: desc, value, method: detectMethod(desc) });
            continue;
          }
        }
      }
    }
    // linha livre: "12/08/2026 IFOOD *PEDIDO R$ -45,90"
    const dm = line.match(/(\d{2}[/.-]\d{2}[/.-]\d{2,4}|\d{4}-\d{2}-\d{2})/);
    MONEY_RE.lastIndex = 0;
    const vm = [...line.matchAll(MONEY_RE)].pop();
    if (dm && vm) {
      const date = normDate(dm[1]!);
      const value = normValue(vm[0]!);
      if (date && isPlausibleDate(date) && value !== null && isValidAmount(value)) {
        const desc = line.replace(dm[0]!, "").replace(vm[0]!, "").trim();
        if (isMeaningfulDescription(desc)) {
          out.push({ date, description: desc, value, method: detectMethod(desc) });
        }
      }
    }
  }
  return out;
}

export function parseStatement(text: string): ParsedTx[] {
  const txs = /<STMTTRN>/i.test(text) ? parseOfx(text) : parseDelimited(text);
  // Sem heurística "allPositive": a direção nunca é invertida silenciosamente.
  return txs.filter((t) => t.value !== 0).sort((a, b) => a.date.localeCompare(b.date));
}

export { normDate, normValue, categorize, cleanDesc, detectMethod, isPlausibleDate, isValidAmount };


export function analyzeTransactions(txs: ParsedTx[]) {
  const spends = txs.filter((t) => t.value < 0);
  const incomes = txs.filter((t) => t.value > 0);
  const totalSpent = Math.round(spends.reduce((s, t) => s + Math.abs(t.value), 0) * 100) / 100;
  const totalReceived = Math.round(incomes.reduce((s, t) => s + t.value, 0) * 100) / 100;
  const days = new Set(txs.map((t) => t.date)).size || 1;
  const first = txs[0]?.date ?? "";
  const last = txs[txs.length - 1]?.date ?? "";
  const spanDays = first && last ? Math.max(1, (new Date(last).getTime() - new Date(first).getTime()) / 86400000 + 1) : days;

  const byCat = new Map<string, number>();
  for (const t of spends) {
    const c = categorize(t.description);
    byCat.set(c, (byCat.get(c) ?? 0) + Math.abs(t.value));
  }
  const categories = [...byCat.entries()]
    .map(([name, value]) => ({ name, value: Math.round(value * 100) / 100, percentage: totalSpent ? Math.round((value / totalSpent) * 1000) / 10 : 0 }))
    .sort((a, b) => b.value - a.value);

  const byMerch = new Map<string, { total: number; count: number }>();
  for (const t of spends) {
    const k = merchantKey(t.description);
    const cur = byMerch.get(k) ?? { total: 0, count: 0 };
    cur.total += Math.abs(t.value);
    cur.count += 1;
    byMerch.set(k, cur);
  }
  const establishments = [...byMerch.entries()]
    .map(([name, v]) => ({ name, total: Math.round(v.total * 100) / 100, count: v.count, avg: Math.round((v.total / v.count) * 100) / 100 }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 8);

  const byMethod = new Map<string, number>();
  for (const t of spends) byMethod.set(t.method, (byMethod.get(t.method) ?? 0) + Math.abs(t.value));
  const paymentMethods = [...byMethod.entries()]
    .map(([name, value]) => ({ name, value: Math.round(value * 100) / 100, percentage: totalSpent ? Math.round((value / totalSpent) * 1000) / 10 : 0 }))
    .sort((a, b) => b.value - a.value);

  const byDate = new Map<string, number>();
  for (const t of spends) byDate.set(t.date, (byDate.get(t.date) ?? 0) + Math.abs(t.value));
  const timeline = [...byDate.entries()].map(([date, amount]) => ({ date, amount: Math.round(amount * 100) / 100 })).sort((a, b) => a.date.localeCompare(b.date));

  const maioresCompras = spends
    .map((t) => ({ date: t.date, establishment: cleanDesc(t.description), value: Math.round(Math.abs(t.value) * 100) / 100 }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 10);

  // recorrentes: mesmo merchant, >=2 ocorrências, valores similares
  const gastosRecorrentes: { name: string; value: number; frequency: string }[] = [];
  const groups = new Map<string, ParsedTx[]>();
  for (const t of spends) {
    const k = merchantKey(t.description);
    groups.set(k, [...(groups.get(k) ?? []), t]);
  }
  for (const [name, list] of groups) {
    if (list.length < 2) continue;
    const vals = list.map((t) => Math.abs(t.value));
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    const varied = vals.some((v) => Math.abs(v - avg) / avg > 0.15);
    if (varied) continue;
    const gaps: number[] = [];
    for (let i = 1; i < list.length; i++) gaps.push((new Date(list[i]!.date).getTime() - new Date(list[i - 1]!.date).getTime()) / 86400000);
    const gap = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : 30;
    gostoPush(gastosRecorrentes, name, avg, gap);
  }
  gastosRecorrentes.sort((a, b) => b.value - a.value);

  const insights = buildInsights({ totalSpent, totalReceived, categories, establishments, paymentMethods, gastosRecorrentes, txCount: txs.length });

  return {
    summary: {
      totalSpent,
      totalReceived,
      balance: Math.round((totalReceived - totalSpent) * 100) / 100,
      txCount: txs.length,
      dailyAvg: Math.round((totalSpent / spanDays) * 100) / 100,
      weeklyAvg: Math.round((totalSpent / spanDays) * 7 * 100) / 100,
      monthlyAvg: Math.round((totalSpent / spanDays) * 30 * 100) / 100,
    },
    categories,
    establishments,
    paymentMethods,
    timeline,
    maioresCompras,
    gastosRecorrentes: gastosRecorrentes.slice(0, 9),
    insights,
    period: first && last ? `${first} a ${last}` : "Período não identificado",
  };
}

function gostoPush(arr: { name: string; value: number; frequency: string }[], name: string, avg: number, gap: number) {
  const frequency = gap <= 10 ? "Semanal" : gap <= 45 ? "Mensal" : gap <= 120 ? "Trimestral" : "Esporádico";
  arr.push({ name, value: Math.round(avg * 100) / 100, frequency });
}

function brl(n: number) {
  return `R$ ${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function buildInsights(d: {
  totalSpent: number; totalReceived: number;
  categories: { name: string; value: number; percentage: number }[];
  establishments: { name: string; total: number; count: number; avg: number }[];
  paymentMethods: { name: string; value: number; percentage: number }[];
  gastosRecorrentes: { name: string; value: number; frequency: string }[];
  txCount: number;
}) {
  const positives: string[] = [];
  const negatives: string[] = [];
  const suggestions: string[] = [];
  const saldo = d.totalReceived - d.totalSpent;
  const taxa = d.totalReceived ? (saldo / d.totalReceived) * 100 : 0;

  if (saldo > 0) positives.push(`Saldo positivo de ${brl(saldo)} no período (${taxa.toFixed(1)}% da sua receita foi poupada).`);
  else negatives.push(`Você gastou ${brl(Math.abs(saldo))} a mais do que recebeu no período.`);

  const top = d.categories[0];
  if (top) {
    if (top.percentage > 40) negatives.push(`${top.name} concentra ${top.percentage}% dos seus gastos (${brl(top.value)}).`);
    else positives.push(`Seus gastos estão distribuídos: a maior categoria (${top.name}) representa ${top.percentage}%.`);
    suggestions.push(`Reduzir 15% em ${top.name} liberaria ${brl(top.value * 0.15)} por período.`);
  }
  const food = d.categories.find((c) => c.name === "Alimentação");
  if (food && food.percentage > 25) suggestions.push(`Alimentação está em ${food.percentage}%. Trocar parte do delivery por mercado costuma reduzir 30% desse valor.`);

  const cred = d.paymentMethods.find((p) => p.name === "Cartão de Crédito");
  if (cred && cred.percentage > 50) negatives.push(`${cred.percentage}% dos gastos estão no cartão de crédito — atenção ao acúmulo de faturas futuras.`);

  const recTotal = d.gastosRecorrentes.filter((g) => g.frequency === "Mensal").reduce((s, g) => s + g.value, 0);
  if (recTotal > 0) suggestions.push(`Assinaturas/recorrências mensais somam ${brl(recTotal)}. Cancelar as não usadas economiza ${brl(recTotal * 12)} por ano.`);

  const topMerch = d.establishments[0];
  if (topMerch && topMerch.count >= 3) negatives.push(`${topMerch.name}: ${topMerch.count} transações somando ${brl(topMerch.total)} (média ${brl(topMerch.avg)}).`);

  const taxas = d.categories.find((c) => c.name === "Taxas");
  if (taxas) suggestions.push(`Você pagou ${brl(taxas.value)} em tarifas/juros — considere migrar para uma conta sem tarifas.`);

  if (!positives.length) positives.push(`${d.txCount} transações analisadas com sucesso.`);
  if (!suggestions.length) suggestions.push("Mantenha o padrão atual de gastos e crie uma meta de reserva mensal.");
  return { positives, negatives, suggestions };
}
