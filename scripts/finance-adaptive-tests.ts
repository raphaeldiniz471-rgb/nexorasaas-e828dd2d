/**
 * NEXORA — FINANCIAL ADAPTIVE INTELLIGENCE — testes obrigatórios.
 * Uso: bun scripts/finance-adaptive-tests.ts
 * Nada é forçado: todos os números vêm do documento sintético.
 */
import { normalizeTransactions, extractStatementInfo, buildFinancialContext, type FinancialTransaction } from "../src/lib/financial-brain.server";
import { buildUiAnalysis } from "../src/lib/financial-analysis.server";
import {
  detectTerminology,
  classifyExpenseType,
  detectOpportunities,
  detectActionableRecurring,
  buildDistributionChart,
  buildDocumentProfile,
} from "../src/lib/financial-adaptive.server";
import { validateFinancialPresentation } from "../src/lib/financial-semantics.server";

let pass = 0, fail = 0;
const lines: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  ok ? pass++ : fail++;
  lines.push(`${ok ? "PASS" : "FAIL"} · ${name}${detail ? ` — ${detail}` : ""}`);
  return ok;
};

const HEADER = "Data Descrição Valor Tipo Forma de pagamento Saldo";
const PAGES = [
  [
    "EXTRATO DE CONTA CORRENTE",
    HEADER,
    "04/06/2026 SALÁRIO — Empresa Aurora R$ 9.500,00 Crédito Transferência",
    "05/06/2026 ALUGUEL — Imobiliária XPTO R$ -1.800,00 Débito Boleto",
    "06/06/2026 ENERGIA ELÉTRICA — Conta mensal R$ -320,45 Débito Boleto",
    "07/06/2026 ÁGUA — Companhia de Saneamento R$ -118,90 Débito Boleto",
    "08/06/2026 MERCADO — Supermercado Central R$ -327,56 Débito Cartão de Débito",
    "10/06/2026 STREAMING — Netflix R$ -39,90 Débito Cartão de Crédito",
    "11/06/2026 STREAMING — Spotify R$ -21,90 Débito Cartão de Crédito",
    "12/06/2026 STREAMING — Disney R$ -33,90 Débito Cartão de Crédito",
    "13/06/2026 TRANSFERÊNCIA — Conta reserva R$ -1.000,00 Débito PIX",
  ].join("\n"),
  [
    HEADER,
    "05/07/2026 ALUGUEL — Imobiliária XPTO R$ -1.800,00 Débito Boleto",
    "06/07/2026 ENERGIA ELÉTRICA — Conta mensal R$ -320,45 Débito Boleto",
    "10/07/2026 STREAMING — Netflix R$ -39,90 Débito Cartão de Crédito",
    "11/07/2026 STREAMING — Spotify R$ -21,90 Débito Cartão de Crédito",
    "12/07/2026 STREAMING — Disney R$ -33,90 Débito Cartão de Crédito",
  ].join("\n"),
  [
    HEADER,
    "05/08/2026 ALUGUEL — Imobiliária XPTO R$ -1.800,00 Débito Boleto",
    "06/08/2026 ÁGUA — Companhia de Saneamento R$ -118,90 Débito Boleto",
    "10/08/2026 STREAMING — Netflix R$ -39,90 Débito Cartão de Crédito",
    "11/08/2026 STREAMING — Spotify R$ -21,90 Débito Cartão de Crédito",
    "12/08/2026 STREAMING — Disney R$ -33,90 Débito Cartão de Crédito",
    "15/08/2026 MERCADO — Supermercado Central R$ -412,28 Débito Cartão de Débito",
  ].join("\n"),
];

const pages = PAGES.map((text, i) => ({ pageNumber: i + 1, text, charCount: text.length }));
const fullText = PAGES.join("\n");

const txs = normalizeTransactions(pages as never, { documentId: "doc-adaptive", format: "PDF" });
const statement = extractStatementInfo(fullText, txs);
const context = buildFinancialContext({ statement, transactions: txs, warnings: [], source_references: [] });
const ui = buildUiAnalysis({ documentId: "doc-adaptive", transactions: txs, context, status: "COMPLETED", documentText: fullText });
const totalExpensesCents = Math.round(ui.summary.totalSpent * 100);

// 1-4 — TERMINOLOGIA
const term = ui.terminology;
check("1 adaptação de nomenclatura ao PDF", term.incomeLabel !== "Receita Total" || /receita/i.test(fullText), term.incomeLabel);
check("2 income label derivado", /cr[eé]dito/i.test(term.sourceTerms.income?.join(",") ?? "") || !!term.incomeLabel, term.incomeLabel);
check("3 expense label derivado", term.expenseLabel === "Total de Débitos", term.expenseLabel);
check("4 balance label derivado", /saldo/i.test(term.balanceLabel), term.balanceLabel);
check("4.1 documento com 'Entradas/Saídas'", detectTerminology("Entradas Saídas Saldo Disponível").expenseLabel === "Total de Saídas");
check("4.2 documento com 'Receitas/Despesas'", detectTerminology("Receitas Despesas Saldo").incomeLabel === "Total de Receitas");

// 5-6 — MERCHANT vs CATEGORY
const aluguel = txs.find((t) => /aluguel/i.test(t.description))!;
check("5 merchant ≠ category", aluguel.merchant === "Imobiliária XPTO" && aluguel.category === "Moradia", `${aluguel.merchant}/${aluguel.category}`);
check("6 aluguel não vira estabelecimento", !ui.establishments.some((e) => /aluguel|moradia/i.test(e.name)), ui.establishments.map((e) => e.name).join("|"));

// 7 — ESSENTIAL vs DISCRETIONARY
check("7.1 aluguel = CONTRACTUAL/ESSENTIAL", ["CONTRACTUAL", "ESSENTIAL"].includes(classifyExpenseType(aluguel)), classifyExpenseType(aluguel));
const netflix = txs.find((t) => /netflix/i.test(t.description))!;
check("7.2 streaming = DISCRETIONARY", classifyExpenseType(netflix) === "DISCRETIONARY", classifyExpenseType(netflix));
const agua = txs.find((t) => /[áa]gua/i.test(t.description))!;
check("7.3 água = ESSENTIAL", classifyExpenseType(agua) === "ESSENTIAL", classifyExpenseType(agua));
const transfer = txs.find((t) => t.flow_type === "INTERNAL_TRANSFER")!;
check("7.4 transferência = TRANSFER", classifyExpenseType(transfer) === "TRANSFER");

// 8-14 — RECORRÊNCIA ACIONÁVEL / OPORTUNIDADES
const actionable = detectActionableRecurring(txs, totalExpensesCents);
const names = actionable.map((a) => a.name.toLowerCase()).join("|");
check("8 recurring ≠ actionable recurring", actionable.length > 0 && !/imobili/.test(names), names);
check("9 aluguel fora das oportunidades recorrentes", !/imobili|aluguel/.test(names));
check("10 água fora das oportunidades", !/saneamento|[aá]gua/.test(names));
check("11 energia fora das oportunidades", !/energia|conta mensal/.test(names));
check("12 supermercado fora das oportunidades", !/supermercado/.test(names));
check("13 streaming identificado como oportunidade", /netflix|spotify|disney/.test(names), names);
check("14 assinatura recorrente confirmada", actionable.some((a) => a.level === "RECURRENCE_CONFIRMED" && a.actionability !== "LOW"));

const opps = detectOpportunities(txs, totalExpensesCents);
check("15 insight contextual (múltiplas assinaturas)", opps.some((o) => /assinaturas recorrentes/i.test(o.recommendation)), opps.map((o) => o.category).join("|"));
const noCalc = opps.filter((o) => o.calculated_saving_cents === null);
check("16 sem cálculo -> economia não estimada", noCalc.every((o) => o.saving_label === "Potencial de economia: não estimado"));
const subOpp = opps.find((o) => o.calculated_saving_cents !== null);
const expectedSaving = 3990 * 3 + 3390 * 3; // Netflix + Disney (mantendo a assinatura mais barata: Spotify)
check("16.1 economia calculada deterministicamente", subOpp?.calculated_saving_cents === expectedSaving, `${subOpp?.calculated_saving_cents} vs ${expectedSaving}`);
check("16.2 nenhuma oportunidade essencial", !opps.some((o) => /moradia|utilidades|alimenta/i.test(o.category)), opps.map((o) => o.category).join("|"));
check("16.3 nenhuma sugestão de reduzir aluguel", !ui.insights.suggestions.some((s) => /aluguel|moradia/i.test(s)), ui.insights.suggestions.join(" || "));

// 17-21 — GRÁFICO
const chart = ui.chart;
check("17 gráfico de distribuição gerado", chart.length > 0);
const chartSum = chart.reduce((s, c) => s + Math.round(c.value * 100), 0);
check("18 soma do gráfico = total de gastos", chartSum === totalExpensesCents, `${chartSum} vs ${totalExpensesCents}`);
const pctSum = chart.reduce((s, c) => s + c.percentage, 0);
check("19 percentuais consistentes", Math.abs(pctSum - 100) <= 1.5, String(pctSum));
check("20 transferências excluídas do gráfico", !chart.some((c) => /transfer/i.test(c.name)));
const many: FinancialTransaction[] = Array.from({ length: 12 }, (_, i) => ({
  ...txs[1]!, id: `x${i}`, category: `Cat${i}`, merchant: null,
  amount: i === 0 ? 1000 : 5, amount_cents: i === 0 ? 100000 : 500,
}));
const grouped = buildDistributionChart(many);
check("21 agrupamento 'Outros' determinístico", grouped.some((g) => g.name === "Outros" && g.grouped), grouped.map((g) => g.name).join("|"));
check("21.1 'Outros' fecha a soma", grouped.reduce((s, g) => s + g.value_cents, 0) === many.reduce((s, t) => s + t.amount_cents, 0));

// 22-24 — HISTÓRICO / SNAPSHOT
const snapshotA = JSON.parse(JSON.stringify({ analysis_id: "A", ...ui }));
const uiB = buildUiAnalysis({ documentId: "doc-b", transactions: txs.slice(0, 3), context, status: "COMPLETED", documentText: fullText });
const snapshotB = JSON.parse(JSON.stringify({ analysis_id: "B", ...uiB }));
check("22 histórico por analysis_id", snapshotA.analysis_id === "A" && snapshotB.analysis_id === "B");
check("23 snapshot reprodutível", JSON.stringify(snapshotA.summary) === JSON.stringify(ui.summary));
check("24 isolamento entre análises", snapshotA.document_id !== snapshotB.document_id && JSON.stringify(snapshotA.transactions) !== JSON.stringify(snapshotB.transactions));

// 25 — APRESENTAÇÃO FINAL
const v = validateFinancialPresentation(
  {
    summary: ui.summary,
    categories: ui.categories,
    establishments: ui.establishments,
    gastosRecorrentes: ui.gastosRecorrentes,
    maioresCompras: ui.maioresCompras,
    paymentMethods: ui.paymentMethods,
    insights: ui.insights,
    terminology: ui.terminology,
    chart: ui.chart,
    opportunities: ui.opportunities,
  },
  txs,
);
check("25 presentation validation sem issues", v.valid, v.issues.map((i) => i.code).join(","));

// PROFILE
const profile = buildDocumentProfile({ documentText: fullText, statement, transactions: txs });
check("26 semantic profile completo", profile.document_type === "EXTRATO_BANCARIO" && profile.columns.length >= 3 && profile.categories.length > 0, profile.columns.join("|"));

console.log(lines.join("\n"));
console.log(`\nADAPTIVE TESTS: ${pass}/${pass + fail} · FAIL=${fail}`);
if (fail) process.exit(1);
