/**
 * Copiloto financeiro determinístico. Usa somente o estado do próprio usuário.
 * Cada resposta separa FATO (dado registrado) de ESTIMATIVA/PROJEÇÃO.
 */
import { parseAmountBR, parseNaturalEntry, round2 } from "./ledger";

type State = {
  today: string;
  accounts: any[];
  totalBalance: number;
  transactions: any[];
  budgets: any[];
  goals: any[];
  month: { income: number; expense: number; prevExpense: number; upcomingExpense: number; categorySpend: { name: string; total: number }[] };
  cdi: { annual_rate: number; reference_date: string } | null;
};

export type CopilotAnswer = { text: string; facts: string[]; entry?: ReturnType<typeof parseNaturalEntry> };

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function answerCopilot(question: string, s: State): CopilotAnswer {
  const q = norm(question);
  if (!s.accounts.length)
    return { text: "Você ainda não configurou uma conta no Financeiro. Configure sua conta para eu analisar seus dados.", facts: [] };

  const entry = parseNaturalEntry(question);
  if (entry && !/\?/.test(question))
    return { text: `Entendi um lançamento: ${entry.direction === "inflow" ? "entrada" : "despesa"} de ${brl(entry.amount)} (${entry.description}). Confirme abaixo para registrar.`, facts: [], entry };

  const { month } = s;
  const daysInMonth = new Date(Number(s.today.slice(0, 4)), Number(s.today.slice(5, 7)), 0).getDate();
  const day = Number(s.today.slice(8, 10));
  const free = round2(s.totalBalance - month.upcomingExpense);
  const facts = [
    `Saldo estimado total: ${brl(s.totalBalance)} (estimativa com base nos seus lançamentos)`,
    `Entradas no mês: ${brl(month.income)} · Saídas no mês: ${brl(month.expense)}`,
  ];
  if (month.upcomingExpense > 0) facts.push(`Despesas previstas até o fim do mês: ${brl(month.upcomingExpense)}`);

  // Posso comprar isso? / impacto
  if (/posso comprar|comprar|compra|afetar|impacto|vale a pena/.test(q)) {
    const price = parseAmountBR(question);
    if (!price)
      return { text: "Para avaliar o impacto, me diga o valor. Ex.: \"Posso comprar um celular de R$ 1.200?\"", facts };
    const after = round2(free - price);
    const lines = [
      `Se você gastar ${brl(price)} agora:`,
      `• Saldo estimado passaria de ${brl(s.totalBalance)} para ${brl(round2(s.totalBalance - price))}.`,
    ];
    if (month.upcomingExpense > 0) lines.push(`• Depois das despesas já previstas no mês, sobraria ${brl(after)}.`);
    const budget = s.budgets.find((b) => norm(question).includes(norm(b.category_name)));
    if (budget) lines.push(`• No orçamento de ${budget.category_name}: ${brl(budget.spent + price)} de ${brl(Number(budget.amount))}.`);
    for (const g of s.goals.filter((g) => g.status === "active" && Number(g.monthly_target) > 0).slice(0, 2))
      lines.push(`• Objetivo "${g.title}": a contribuição planejada é ${brl(Number(g.monthly_target))}/mês; verifique se ela continua possível.`);
    lines.push(after < 0 ? "Com os dados registrados, a compra deixaria o saldo negativo após os compromissos previstos." : after < month.expense * 0.3 ? "A compra cabe, mas deixaria pouca margem em relação ao seu ritmo de gastos." : "Pelos dados registrados, a compra cabe com margem.");
    lines.push("A decisão é sua — considere também gastos que ainda não foram lançados.");
    return { text: lines.join("\n"), facts };
  }

  if (/quanto posso gastar|posso gastar|disponivel|sobra/.test(q)) {
    const perDay = daysInMonth - day + 1 > 0 ? round2(Math.max(free, 0) / (daysInMonth - day + 1)) : 0;
    return { text: `Descontando as despesas previstas, você tem ${brl(free)} disponíveis (estimativa). Isso dá cerca de ${brl(perDay)} por dia até o fim do mês.`, facts };
  }

  if (/onde.*gast|mais gasto|categoria|gastando mais/.test(q)) {
    if (!month.categorySpend.length) return { text: "Ainda não há despesas registradas neste mês.", facts };
    const lines = month.categorySpend.slice(0, 5).map((c, i) => `${i + 1}. ${c.name}: ${brl(c.total)} (${Math.round((c.total / Math.max(month.expense, 1)) * 100)}%)`);
    return { text: `Seus maiores gastos neste mês:\n${lines.join("\n")}`, facts };
  }

  if (/economiz|poupar|reduzir|cortar/.test(q)) {
    const subs = s.transactions.filter((t) => t.recurring && t.direction === "outflow" && t.status === "scheduled");
    const lines: string[] = [];
    const top = month.categorySpend[0];
    if (top) lines.push(`• ${top.name} é sua maior categoria (${brl(top.total)}). Reduzir 10% economizaria ${brl(round2(top.total * 0.1))}/mês.`);
    if (subs.length) lines.push(`• Você tem ${subs.length} despesa(s) recorrente(s) prevista(s), somando ${brl(round2(subs.reduce((a, t) => a + Number(t.amount), 0)))}. Revise as que não usa.`);
    for (const b of s.budgets.filter((b) => b.pct >= 80)) lines.push(`• ${b.category_name} já está em ${b.pct}% do orçamento.`);
    if (!lines.length) lines.push("Registre mais lançamentos para eu apontar onde economizar com base nos seus dados.");
    return { text: `Com base nos seus dados:\n${lines.join("\n")}`, facts };
  }

  if (/evolu|progresso|como estou|como estao|situacao|resumo|gastos/.test(q)) {
    const lines = [`Neste mês você recebeu ${brl(month.income)} e gastou ${brl(month.expense)}.`];
    if (month.prevExpense > 0) {
      const d = Math.round(((month.expense - month.prevExpense) / month.prevExpense) * 100);
      lines.push(`Seus gastos estão ${d >= 0 ? `${d}% acima` : `${Math.abs(d)}% abaixo`} do mês passado (${brl(month.prevExpense)}).`);
    }
    const yields = s.accounts.filter((a) => a.yield?.available);
    if (yields.length) lines.push(`Rendimento estimado no mês: ${brl(round2(yields.reduce((a, x) => a + x.yield.month, 0)))}.`);
    lines.push(`Saldo estimado atual: ${brl(s.totalBalance)}.`);
    return { text: lines.join("\n"), facts };
  }

  if (/rend|cdi|juros/.test(q)) {
    const y = s.accounts.filter((a) => a.yield?.available);
    if (!y.length) return { text: s.accounts.some((a) => a.yield_enabled) ? "A taxa de referência está indisponível no momento, então não consigo estimar o rendimento." : "Nenhuma conta está configurada para render.", facts };
    const lines = y.map((a) => `${a.institution_name}: hoje ${brl(a.yield.today)}, mês ${brl(a.yield.month)}, ano ${brl(a.yield.year)} (estimativa)`);
    if (s.cdi) lines.push(`CDI de referência: ${s.cdi.annual_rate.toLocaleString("pt-BR")}% a.a. (Banco Central, ${s.cdi.reference_date.split("-").reverse().join("/")}).`);
    return { text: lines.join("\n"), facts };
  }

  if (/objetivo|meta/.test(q)) {
    if (!s.goals.length) return { text: "Você ainda não criou objetivos. Use \"Planejar\" para criar o primeiro.", facts };
    const lines = s.goals.slice(0, 5).map((g) => {
      const rest = Math.max(0, Number(g.target_amount) - Number(g.saved_amount));
      const m = Number(g.monthly_target) > 0 ? Math.ceil(rest / Number(g.monthly_target)) : null;
      return `• ${g.title}: ${brl(Number(g.saved_amount))} de ${brl(Number(g.target_amount))}${m ? ` — projeção: ~${m} mês(es) no ritmo planejado` : ""}`;
    });
    return { text: lines.join("\n"), facts };
  }

  if (/orcamento/.test(q)) {
    if (!s.budgets.length) return { text: "Você ainda não definiu orçamentos.", facts };
    return { text: s.budgets.map((b) => `• ${b.category_name}: ${brl(b.spent)} de ${brl(Number(b.amount))} (${b.pct}%)`).join("\n"), facts };
  }

  if (/previst|recorren|assinatura/.test(q)) {
    const sch = s.transactions.filter((t) => t.status === "scheduled").slice(0, 8);
    if (!sch.length) return { text: "Não há lançamentos previstos.", facts };
    return { text: sch.map((t) => `• ${t.transaction_date.split("-").reverse().join("/")} — ${t.description}: ${t.direction === "inflow" ? "+" : "−"}${brl(Number(t.amount))}`).join("\n"), facts };
  }

  if (/saldo|quanto tenho/.test(q))
    return { text: s.accounts.map((a) => `${a.institution_name}: ${brl(a.estimated_with_yield)} (estimado)`).join("\n"), facts };

  return {
    text: "Posso analisar seu saldo, gastos por categoria, orçamento, objetivos, rendimento, despesas previstas ou o impacto de uma compra. Tente, por exemplo: \"Posso comprar algo de R$ 300?\"",
    facts,
  };
}
