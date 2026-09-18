/**
 * NEXORA FINANCE AI — consultor determinístico (100% nativo, sem IA).
 *
 * Toda resposta é construída por regras auditáveis a partir dos dados reais
 * do usuário. Nenhum valor é inventado, nenhuma chamada externa é feita.
 * Fato e hipótese são sempre explicitados.
 */
import { brl } from "./alerts.server";
import type { BudgetStatus, Overview } from "./intelligence.server";

export type RecurringItem = {
  description: string;
  average_amount: number | string;
  occurrences: number;
};

export type TxInFocus = {
  amount: number | string;
  direction: string;
  description: string;
  merchant?: string | null;
  transaction_date: string;
  kind?: string | null;
  payment_method?: string | null;
};

export type AdvisorInput = {
  overview: Overview;
  budgets: BudgetStatus[];
  recurring: RecurringItem[];
  transaction?: TxInFocus | null;
  question?: string | undefined;
};

type Intent =
  | "balance"
  | "expense"
  | "income"
  | "savings"
  | "category"
  | "budget"
  | "recurring"
  | "comparison"
  | "forecast"
  | "reduce"
  | "transaction"
  | "overview";

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const INTENT_TERMS: [Intent, string[]][] = [
  ["balance", ["saldo", "quanto tenho", "quanto eu tenho", "disponivel", "em conta"]],
  ["reduce", ["economizar", "cortar", "reduzir", "gastar menos", "sobrar mais", "dica", "sugestao", "conselho"]],
  ["forecast", ["previsao", "projecao", "fim do mes", "vai sobrar", "tendencia", "proximo mes"]],
  ["comparison", ["comparar", "mes passado", "mes anterior", "aumentou", "diminuiu", "variacao", "subiu", "caiu"]],
  ["budget", ["orcamento", "limite", "meta de gasto"]],
  ["recurring", ["recorrente", "assinatura", "mensalidade", "cobranca fixa", "fixo"]],
  ["category", ["categoria", "onde gastei", "em que gastei", "maior gasto", "mais gastei"]],
  ["income", ["entrada", "receita", "recebi", "ganhei", "salario", "faturamento"]],
  ["savings", ["economia", "economizei", "sobrou", "sobra", "guardei", "resultado"]],
  ["expense", ["gasto", "gastei", "saida", "despesa", "quanto gastei"]],
  ["transaction", ["essa movimentacao", "esta transacao", "essa compra", "esse lancamento"]],
];

function detectIntent(question: string | undefined, hasTx: boolean): Intent {
  if (!question || !question.trim()) return hasTx ? "transaction" : "overview";
  const q = fold(question);
  for (const [intent, terms] of INTENT_TERMS) {
    if (terms.some((t) => q.includes(t))) return intent;
  }
  return hasTx ? "transaction" : "overview";
}

function periodLabel(o: Overview): string {
  const fmt = (d: string) => d.split("-").reverse().join("/");
  return `${fmt(o.period.start)} a ${fmt(o.period.end)}`;
}

function daysElapsed(o: Overview): number {
  const today = new Date().toISOString().slice(0, 10);
  const end = today < o.period.end ? today : o.period.end;
  const start = new Date(`${o.period.start}T00:00:00Z`).getTime();
  const cur = new Date(`${end}T00:00:00Z`).getTime();
  return Math.max(1, Math.round((cur - start) / 86400000) + 1);
}

function monthDays(o: Overview): number {
  return Number(o.period.end.slice(8, 10));
}

function topCategories(o: Overview, n: number): string {
  return o.byCategory
    .slice(0, n)
    .map((c) => `${c.name} ${brl(c.total)} (${c.percentage.toFixed(0)}%)`)
    .join(" · ");
}

/** Resposta determinística do consultor. Sempre com a evidência do dado. */
export function deterministicAnswer(input: AdvisorInput): { answer: string; intent: Intent } {
  const { overview: o, budgets, recurring, transaction, question } = input;
  const intent = detectIntent(question, Boolean(transaction));
  const lines: string[] = [];

  if (o.txCount === 0) {
    return {
      answer:
        "Ainda não há movimentações registradas no período " +
        `${periodLabel(o)}. Conecte uma conta ou importe um extrato para eu analisar seus dados reais.`,
      intent,
    };
  }

  switch (intent) {
    case "balance": {
      lines.push(
        o.balance == null
          ? "Ainda não tenho saldo informado pelas suas contas conectadas."
          : `Saldo somado das suas contas ativas: ${brl(o.balance)}.`,
      );
      lines.push(
        `No período ${periodLabel(o)} entraram ${brl(o.income)} e saíram ${brl(o.expense)}, resultado de ${brl(o.saved)}.`,
      );
      break;
    }
    case "income": {
      lines.push(`Entradas do período ${periodLabel(o)}: ${brl(o.income)}.`);
      lines.push(
        o.previous.income > 0
          ? `No período anterior foram ${brl(o.previous.income)}.`
          : "Não há entradas registradas no período anterior para comparação.",
      );
      break;
    }
    case "expense": {
      lines.push(`Saídas do período ${periodLabel(o)}: ${brl(o.expense)} em ${o.txCount} movimentações.`);
      if (o.byCategory.length) lines.push(`Maiores categorias: ${topCategories(o, 3)}.`);
      break;
    }
    case "savings": {
      lines.push(
        o.saved >= 0
          ? `Sobraram ${brl(o.saved)} no período: ${brl(o.income)} de entradas contra ${brl(o.expense)} de saídas.`
          : `As saídas superaram as entradas em ${brl(Math.abs(o.saved))} (${brl(o.income)} entraram, ${brl(o.expense)} saíram).`,
      );
      if (o.income > 0) {
        lines.push(`Isso equivale a ${((o.saved / o.income) * 100).toFixed(0)}% das suas entradas.`);
      }
      break;
    }
    case "category": {
      if (!o.byCategory.length) {
        lines.push("Ainda não há saídas categorizadas no período.");
        break;
      }
      const top = o.byCategory[0]!;
      lines.push(`Sua maior saída do período é ${top.name}: ${brl(top.total)}, ${top.percentage.toFixed(0)}% do total.`);
      lines.push(`Ranking: ${topCategories(o, 5)}.`);
      if (top.percentage >= 35) {
        lines.push("Hipótese: há concentração relevante nessa categoria e pode valer uma revisão.");
      }
      break;
    }
    case "budget": {
      if (!budgets.length) {
        lines.push("Você ainda não tem orçamentos ativos. Criando um por categoria, passo a acompanhar o limite automaticamente.");
        break;
      }
      for (const b of budgets.slice(0, 6)) {
        const state =
          b.level === "exceeded" ? "limite atingido" : b.level === "alert" ? "muito perto do limite" : b.level === "warn" ? "atenção" : "dentro do previsto";
        lines.push(`${b.name}: ${brl(b.used)} de ${brl(b.amount)} (${b.percent.toFixed(0)}%) — ${state}.`);
      }
      break;
    }
    case "recurring": {
      if (!recurring.length) {
        lines.push("Ainda não identifiquei cobranças recorrentes no seu histórico.");
        break;
      }
      const total = recurring.reduce((s, r) => s + Number(r.average_amount), 0);
      lines.push(`Identifiquei ${recurring.length} cobranças recorrentes, somando cerca de ${brl(total)} por mês (hipótese baseada em repetição).`);
      for (const r of recurring.slice(0, 5)) {
        lines.push(`${r.description}: média de ${brl(Number(r.average_amount))} em ${r.occurrences} ocorrências.`);
      }
      break;
    }
    case "comparison": {
      if (o.variation == null) {
        lines.push(`Não há saídas no período anterior para comparar; no atual foram ${brl(o.expense)}.`);
        break;
      }
      lines.push(
        `Suas saídas ${o.variation > 0 ? "aumentaram" : "caíram"} ${Math.abs(o.variation).toFixed(0)}%: ${brl(o.expense)} agora contra ${brl(o.previous.expense)} no período anterior.`,
      );
      lines.push(`Entradas: ${brl(o.income)} agora contra ${brl(o.previous.income)} antes.`);
      break;
    }
    case "forecast": {
      const elapsed = daysElapsed(o);
      const total = monthDays(o);
      const perDay = o.expense / elapsed;
      const projected = perDay * total;
      lines.push(
        `Em ${elapsed} de ${total} dias você gastou ${brl(o.expense)}, uma média de ${brl(perDay)} por dia.`,
      );
      lines.push(`Hipótese: mantendo esse ritmo, o período fecha perto de ${brl(projected)} em saídas.`);
      if (o.income > 0) {
        lines.push(
          projected > o.income
            ? `Isso ultrapassaria suas entradas de ${brl(o.income)}.`
            : `Isso deixaria cerca de ${brl(o.income - projected)} de sobra frente às entradas de ${brl(o.income)}.`,
        );
      }
      break;
    }
    case "reduce": {
      const candidates = o.byCategory.slice(0, 3);
      if (!candidates.length) {
        lines.push("Ainda não há saídas categorizadas suficientes para apontar onde cortar.");
        break;
      }
      lines.push("Com base nos seus próprios números, os pontos com maior efeito são:");
      for (const c of candidates) {
        lines.push(`${c.name}: ${brl(c.total)} (${c.percentage.toFixed(0)}% das saídas). Reduzir 10% aqui devolveria ${brl(c.total * 0.1)}.`);
      }
      const rec = recurring.slice(0, 3);
      if (rec.length) {
        lines.push(
          `Hipótese: revisar as recorrências ${rec.map((r) => r.description).join(", ")} liberaria até ${brl(rec.reduce((s, r) => s + Number(r.average_amount), 0))} por mês.`,
        );
      }
      const over = budgets.filter((b) => b.level !== "ok");
      if (over.length) lines.push(`Atenção aos orçamentos já pressionados: ${over.map((b) => b.name).join(", ")}.`);
      break;
    }
    case "transaction": {
      if (!transaction) {
        lines.push("Não encontrei essa movimentação no seu histórico.");
        break;
      }
      const amount = Number(transaction.amount);
      lines.push(
        `${transaction.description}${transaction.merchant ? ` (${transaction.merchant})` : ""}: ${brl(amount)} de ${transaction.direction === "inflow" ? "entrada" : "saída"} em ${transaction.transaction_date.split("-").reverse().join("/")}.`,
      );
      if (transaction.payment_method) lines.push(`Forma de pagamento registrada: ${transaction.payment_method}.`);
      if (o.expense > 0 && transaction.direction === "outflow") {
        lines.push(`Representa ${((amount / o.expense) * 100).toFixed(1)}% das saídas do período.`);
      }
      break;
    }
    default: {
      lines.push(
        `No período ${periodLabel(o)}: ${brl(o.income)} de entradas, ${brl(o.expense)} de saídas e resultado de ${brl(o.saved)} em ${o.txCount} movimentações.`,
      );
      if (o.byCategory.length) lines.push(`Concentração de saídas: ${topCategories(o, 3)}.`);
      if (o.variation != null && Math.abs(o.variation) >= 10) {
        lines.push(`Suas saídas ${o.variation > 0 ? "subiram" : "caíram"} ${Math.abs(o.variation).toFixed(0)}% frente ao período anterior.`);
      }
      const over = budgets.filter((b) => b.level !== "ok");
      if (over.length) {
        lines.push(`Orçamentos que pedem atenção: ${over.map((b) => `${b.name} (${b.percent.toFixed(0)}%)`).join(", ")}.`);
      }
      if (o.balance != null) lines.push(`Saldo somado das contas ativas: ${brl(o.balance)}.`);
      break;
    }
  }

  return { answer: lines.join("\n"), intent };
}
