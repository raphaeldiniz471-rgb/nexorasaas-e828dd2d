/**
 * NEXORA — Motor financeiro pessoal (puro, sem rede, sem IA).
 * Saldo estimado = saldo inicial + entradas − saídas ocorridas (transferências
 * entre contas próprias saem de uma e entram na outra; nunca duplicam).
 * Rendimento é sempre uma ESTIMATIVA e nunca vira transação.
 */

export type LedgerTx = {
  id: string;
  account_id: string | null;
  transfer_account_id?: string | null;
  direction: "inflow" | "outflow" | string;
  kind: string;
  amount: number;
  transaction_date: string; // YYYY-MM-DD
  status: string; // posted | scheduled | ...
};

export type LedgerAccount = {
  id: string;
  initial_balance: number | null;
  initial_balance_date: string | null;
  yield_enabled: boolean;
  yield_type: string | null;
  cdi_percentage: number | null;
  fixed_rate: number | null; // % ao ano
};

export type RatePoint = { reference_date: string; daily_rate: number }; // daily_rate em % ao dia

export const today = (d = new Date()) => {
  const s = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return s.toISOString().slice(0, 10);
};

export function isEffective(t: LedgerTx, onDate: string): boolean {
  return t.status === "posted" && t.transaction_date <= onDate;
}

/** Efeito assinado de uma transação sobre uma conta. */
export function signedEffect(t: LedgerTx, accountId: string): number {
  const amt = Math.abs(Number(t.amount) || 0);
  if (t.kind === "transfer") {
    if (t.account_id === accountId) return -amt;
    if (t.transfer_account_id === accountId) return amt;
    return 0;
  }
  if (t.account_id !== accountId) return 0;
  return t.direction === "inflow" ? amt : -amt;
}

export function balanceOn(acc: LedgerAccount, txs: LedgerTx[], onDate: string): number {
  let b = Number(acc.initial_balance) || 0;
  for (const t of txs) if (isEffective(t, onDate)) b += signedEffect(t, acc.id);
  return round2(b);
}

export const round2 = (n: number) => Math.round(n * 100) / 100;

function addDays(iso: string, n: number) {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const isBusinessDay = (iso: string) => {
  const w = new Date(iso + "T12:00:00Z").getUTCDay();
  return w !== 0 && w !== 6;
};

export type YieldResult =
  | { available: false; reason: string }
  | {
      available: true;
      today: number;
      month: number;
      year: number;
      total: number;
      rateDate: string | null;
      series: { date: string; balance: number }[];
    };

/**
 * Rendimento estimado por dia útil (sáb/dom excluídos; feriados não são
 * considerados — aproximação declarada na interface).
 */
export function computeYield(
  acc: LedgerAccount,
  txs: LedgerTx[],
  rates: RatePoint[],
  asOf = today(),
): YieldResult {
  if (!acc.yield_enabled) return { available: false, reason: "Esta conta não rende." };
  const start = acc.initial_balance_date ?? asOf;
  let dailyFor: (d: string) => number | null;
  let rateDate: string | null = null;
  if (acc.yield_type === "cdi") {
    const pct = Number(acc.cdi_percentage) || 0;
    const sorted = [...rates].sort((a, b) => a.reference_date.localeCompare(b.reference_date));
    if (!sorted.length) return { available: false, reason: "Taxa CDI de referência indisponível no momento." };
    rateDate = sorted[sorted.length - 1]!.reference_date;
    dailyFor = (d) => {
      let r: number | null = null;
      for (const p of sorted) {
        if (p.reference_date <= d) r = p.daily_rate;
        else break;
      }
      r ??= sorted[0]!.daily_rate;
      return (r / 100) * (pct / 100);
    };
  } else if (acc.yield_type === "fixed") {
    const annual = Number(acc.fixed_rate) || 0;
    if (annual <= 0) return { available: false, reason: "Taxa fixa não informada." };
    const daily = Math.pow(1 + annual / 100, 1 / 252) - 1;
    dailyFor = () => daily;
  } else {
    return { available: false, reason: "Forma de rendimento sem cálculo automático." };
  }

  const month = asOf.slice(0, 7);
  const year = asOf.slice(0, 4);
  let accrued = 0;
  let yToday = 0, yMonth = 0, yYear = 0;
  const series: { date: string; balance: number }[] = [];
  // Rende a partir do dia seguinte ao saldo informado.
  for (let d = addDays(start, 1), guard = 0; d <= asOf && guard < 4000; d = addDays(d, 1), guard++) {
    const base = balanceOn(acc, txs, addDays(d, -1)) + accrued;
    if (isBusinessDay(d) && base > 0) {
      const r = dailyFor(d) ?? 0;
      const y = base * r;
      accrued += y;
      if (d === asOf) yToday += y;
      if (d.startsWith(month)) yMonth += y;
      if (d.startsWith(year)) yYear += y;
    }
    series.push({ date: d, balance: round2(balanceOn(acc, txs, d) + accrued) });
  }
  if (!series.length) series.push({ date: asOf, balance: balanceOn(acc, txs, asOf) });
  return {
    available: true,
    today: round2(yToday),
    month: round2(yMonth),
    year: round2(yYear),
    total: round2(accrued),
    rateDate,
    series: series.slice(-90),
  };
}

/* ───────────── Lançamento por linguagem natural (regras próprias) ───────────── */

export type ParsedEntry = {
  direction: "inflow" | "outflow";
  amount: number;
  description: string;
  categorySlug: string;
  date: string;
};

const CAT_RULES: [RegExp, string][] = [
  [/mercado|supermercado|padaria|restaurante|lanche|ifood|comida|almo[cç]o|jantar|caf[eé]/i, "alimentacao"],
  [/uber|99|[oô]nibus|metr[oô]|gasolina|combust[ií]vel|estacionamento|transporte|passagem/i, "transporte"],
  [/aluguel|condom[ií]nio|luz|energia|[aá]gua|g[aá]s|internet|moradia/i, "moradia"],
  [/farm[aá]cia|rem[eé]dio|m[eé]dico|consulta|dentista|sa[uú]de|academia/i, "saude"],
  [/curso|escola|faculdade|livro|mensalidade|educa/i, "educacao"],
  [/cinema|show|bar|festa|viagem|passeio|lazer|jogo/i, "lazer"],
  [/netflix|spotify|assinatura|streaming|prime|disney/i, "assinaturas"],
  [/roupa|loja|shopping|compra|presente para/i, "compras"],
  [/imposto|iptu|ipva|taxa|darf/i, "impostos"],
  [/sal[aá]rio/i, "salario"],
  [/freela|freelance|projeto|cliente/i, "freelance"],
  [/investimento|rendimento|dividendo/i, "investimentos"],
];

export function guessCategory(text: string, direction: "inflow" | "outflow"): string {
  for (const [re, slug] of CAT_RULES) if (re.test(text)) return slug;
  return direction === "inflow" ? "outros" : "outros";
}

export function parseAmountBR(raw: string): number | null {
  const m = raw.match(/(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?:\s*(?:reais|real|conto|contos))?/i);
  if (!m) return null;
  let s = m[1]!;
  if (/\.\d{3}/.test(s) && !/,/.test(s)) s = s.replace(/\./g, "");
  else s = s.replace(/\./g, "").replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? round2(n) : null;
}

export function parseNaturalEntry(text: string, now = new Date()): ParsedEntry | null {
  const t = text.trim();
  if (!t) return null;
  const outflow = /\b(gastei|paguei|comprei|gasto|despesa|saiu|transferi para|doei)\b/i.test(t);
  const inflow = /\b(recebi|ganhei|entrou|caiu|vendi|recebimento|entrada)\b/i.test(t);
  if (outflow === inflow) return null;
  const amount = parseAmountBR(t.replace(/\b(ontem|hoje|anteontem)\b/gi, ""));
  if (!amount) return null;
  const direction = inflow ? "inflow" : "outflow";
  let date = today(now);
  if (/\banteontem\b/i.test(t)) date = addDays(date, -2);
  else if (/\bontem\b/i.test(t)) date = addDays(date, -1);
  else {
    const dm = t.match(/\bdia\s+(\d{1,2})(?:\/(\d{1,2}))?/i);
    if (dm) {
      const day = Number(dm[1]);
      const mon = dm[2] ? Number(dm[2]) : now.getMonth() + 1;
      if (day >= 1 && day <= 31 && mon >= 1 && mon <= 12)
        date = `${now.getFullYear()}-${String(mon).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
  }
  const descM = t.match(/\b(?:no|na|nos|nas|em|com|de|do|da)\s+([a-zà-ú0-9][a-zà-ú0-9 ]{1,40}?)(?:\s+(?:hoje|ontem|anteontem|dia\b)|[.,!]|$)/i);
  let description = descM?.[1]?.trim() ?? "";
  if (/^r?\$?\s*\d/.test(description)) description = "";
  if (!description) description = direction === "inflow" ? "Entrada" : "Despesa";
  description = description.charAt(0).toUpperCase() + description.slice(1);
  return { direction, amount, description, categorySlug: guessCategory(t, direction), date };
}

/** Próxima data de uma recorrência mensal/semanal/anual. */
export function nextOccurrence(date: string, recurrence: string): string | null {
  const d = new Date(date + "T12:00:00Z");
  if (recurrence === "weekly") d.setUTCDate(d.getUTCDate() + 7);
  else if (recurrence === "monthly") d.setUTCMonth(d.getUTCMonth() + 1);
  else if (recurrence === "yearly") d.setUTCFullYear(d.getUTCFullYear() + 1);
  else return null;
  return d.toISOString().slice(0, 10);
}
