/**
 * NEXORA — UNIFIED OPPORTUNITY / INSIGHT ENGINE — testes de regressão.
 * Uso: bun scripts/finance-opportunity-tests.ts
 */
import { normalizeTransactions, extractStatementInfo, buildFinancialContext } from "../src/lib/financial-brain.server";
import { buildUiAnalysis } from "../src/lib/financial-analysis.server";
import { buildOpportunityModel, validateOpportunity, pluralTransactions } from "../src/lib/financial-opportunity-engine.server";

let pass = 0, fail = 0;
const lines: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  ok ? pass++ : fail++;
  lines.push(`${ok ? "PASS" : "FAIL"} · ${name}${detail ? ` — ${detail}` : ""}`);
};

const HEADER = "Data Descrição Valor Tipo Forma de pagamento Saldo";
const DOC = [
  "EXTRATO DE CONTA CORRENTE",
  HEADER,
  "01/06/2026 SALÁRIO — Empresa Aurora R$ 8.500,00 Crédito Transferência",
  "05/06/2026 ALUGUEL — Imobiliária XPTO R$ -1.800,00 Débito Boleto",
  "08/06/2026 MERCADO — Supermercado Central R$ -620,00 Débito Cartão de Débito",
  "09/06/2026 RESTAURANTE — Cantina Bella R$ -280,00 Débito Cartão de Crédito",
  "12/06/2026 CINEMA — Lazer Multiplex R$ -300,00 Débito Cartão de Crédito",
  "13/06/2026 TRANSFERÊNCIA — Conta reserva R$ -1.000,00 Débito PIX",
].join("\n");

const pages = [{ pageNumber: 1, text: DOC, charCount: DOC.length }];
const txs = normalizeTransactions(pages, { documentId: "doc-opp", format: "PDF_TEXT" });
const statement = extractStatementInfo(DOC, txs);
const context = buildFinancialContext({ statement, transactions: txs, warnings: [], source_references: [] });
const ui = buildUiAnalysis({ documentId: "doc-opp", transactions: txs, context, status: "COMPLETED", documentText: DOC });

const allText = [...ui.insights.suggestions, ...ui.insights.negatives, ...ui.opportunities.map((o) => o.recommendation)].join(" | ");

// A) Categoria composta — proibido percentual sobre o bruto
check("A · sem 'Reduzir 15% em Alimentação'", !/Reduzir\s+15%\s+em\s+Alimenta/i.test(allText), allText.slice(0, 160));
check("A · nenhum insight cita R$ 135,00", !allText.includes("R$ 135,00"));

// B) Categoria essencial — sem oportunidade automática
check("B · aluguel/moradia fora das oportunidades", !ui.opportunities.some((o) => /moradia|aluguel/i.test(o.category)));
check("B · mercado essencial fora das oportunidades", !ui.opportunities.some((o) => o.merchants.some((m) => /supermercado|mercado/i.test(m))));

// C) Discricionário sem regra determinística -> não estimado
const discretionary = ui.opportunities.filter((o) => o.rule_id === "NONE");
check("C · discricionário existe", discretionary.length > 0, `${discretionary.length}`);
check("C · economia não estimada", discretionary.every((o) => o.calculated_saving_cents === null && o.saving_label === "Potencial de economia: não estimado"));
check("C · motivo contextual presente", discretionary.every((o) => o.reason.length > 20));

// D) Economia determinística (assinaturas duplicadas)
const SUBS = [
  HEADER,
  "10/06/2026 STREAMING — Netflix R$ -39,90 Débito Cartão de Crédito",
  "11/06/2026 STREAMING — Spotify R$ -21,90 Débito Cartão de Crédito",
  "12/06/2026 STREAMING — Disney R$ -33,90 Débito Cartão de Crédito",
].join("\n");
const subTxs = normalizeTransactions([{ pageNumber: 1, text: SUBS, charCount: SUBS.length }], { documentId: "doc-subs", format: "PDF_TEXT" });
const subTotal = subTxs.filter((t) => t.direction === "debit").reduce((s, t) => s + t.amount_cents, 0);
const subOpps = buildOpportunityModel(subTxs, subTotal);
const det = subOpps.find((o) => o.rule_id === "DUPLICATE_SUBSCRIPTIONS");
check("D · regra determinística aplicada", !!det, JSON.stringify(subOpps.map((o) => o.rule_id)));
check("D · economia em centavos inteiros", !det || Number.isInteger(det.calculated_saving_cents ?? 0));
check("D · economia = assinaturas excedentes", !det || det.calculated_saving_cents === 3390 + 3990, String(det?.calculated_saving_cents));
check("D · validator aprova", !det || validateOpportunity(det, subTxs).valid);

// E) Transferência nunca vira oportunidade
check("E · sem transferência interna nas oportunidades", ui.opportunities.every((o) => o.source_transaction_ids.every((id) => txs.find((t) => t.id === id)?.flow_type !== "INTERNAL_TRANSFER")));

// F) Consistência entre as duas seções
const sameSource = ui.adaptiveInsights.every((i) => ui.opportunities.some((o) => o.category === i.category && o.recommendation === i.recommendation));
check("F · insights derivam do Opportunity Engine", sameSource);
check("F · toda sugestão tem provenance", ui.adaptiveInsights.every((i) => i.source_transaction_ids.length > 0));
check("F · nenhuma sugestão sem rótulo de economia", ui.insights.suggestions.every((s) => /não estimado|Potencial calculado/i.test(s) || /Mantenha o padrão atual/.test(s)));

// Pluralização
check("G · pluralização singular", pluralTransactions(1) === "1 transação");
check("G · pluralização plural", pluralTransactions(2) === "2 transações");
check("G · sem '1 transações' na saída", !allText.includes("1 transações"));

// Cálculos preservados
check("H · totais preservados", ui.summary.totalReceived === 8500 && ui.summary.totalSpent === 3000, `${ui.summary.totalReceived}/${ui.summary.totalSpent}`);
check("H · apresentação válida", ui.presentation.valid, JSON.stringify(ui.presentation.issues));

console.log(lines.join("\n"));
console.log(`\nTOTAL: ${pass} PASS · ${fail} FAIL`);
if (fail) process.exit(1);
