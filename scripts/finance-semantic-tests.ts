/**
 * NEXORA — FINANCIAL SEMANTIC INTEGRITY LAYER — testes de regressão.
 * Uso: bun scripts/finance-semantic-tests.ts
 * Nenhum número é forçado: tudo é derivado do documento sintético abaixo.
 */
import { existsSync, readFileSync } from "node:fs";
import { runFinancialPipeline } from "../src/lib/financial-analysis.server";
import { normalizeTransactions, extractStatementInfo, buildFinancialContext } from "../src/lib/financial-brain.server";
import { buildUiAnalysis } from "../src/lib/financial-analysis.server";
import {
  formatDateBR,
  isDateOnly,
  parseSemanticParts,
  merchantGroupKey,
  groupMerchants,
  detectRecurrence,
  buildCategoryReduction,
  renderInsight,
  validateInsightText,
  isTableHeader,
  stripHeaderContamination,
  columnWordHits,
  validateFinancialPresentation,
} from "../src/lib/financial-semantics.server";

let pass = 0, fail = 0;
const lines: string[] = [];
function check(name: string, ok: boolean, detail = "") {
  ok ? pass++ : fail++;
  lines.push(`${ok ? "PASS" : "FAIL"} · ${name}${detail ? ` — ${detail}` : ""}`);
  return ok;
}

const HEADER = "Data Descrição Valor Tipo Forma de pagamento Saldo";

const PAGE1 = [
  "EXTRATO DE CONTA CORRENTE",
  HEADER,
  "04/08/2026 SALÁRIO — Empresa Aurora R$ 9.500,00 Crédito Transferência",
  "05/08/2026 FREELANCE — Studio Vertex R$ 2.050,00 Crédito PIX",
  "05/08/2026 ALUGUEL — Sala comercial R$ -1.800,00 Débito Boleto",
  "06/08/2026 ENERGIA ELÉTRICA — Conta mensal R$ -320,45 Débito Boleto",
  "07/08/2026 ÁGUA — Companhia de Saneamento R$ -118,90 Débito Boleto",
  "08/08/2026 MERCADO — Supermercado Central R$ -327,56 Débito Cartão de Débito",
  "09/08/2026 FAST FOOD — Burger House R$ -47,40 Débito Cartão de Crédito",
  "10/08/2026 ROUPAS — Urban Store R$ -199,90 Débito Cartão de Crédito",
  "11/08/2026 TRANSFERÊNCIA — Conta reserva R$ -1.000,00 Débito PIX",
].join("\n");

const PAGE2 = [
  HEADER,
  "15/08/2026 MERCADO — Supermercado Central R$ -412,28 Débito Cartão de Débito",
  "16/08/2026 FAST FOOD — Burger House R$ -47,40 Débito Cartão de Crédito",
  "18/08/2026 ROUPAS — URBAN STORE R$ -149,90 Débito Cartão de Crédito",
  "19/08/2026 ROUPAS — Fashion Club R$ -249,90 Débito Cartão de Crédito",
  "20/08/2026 COMBUSTÍVEL — Posto Central R$ -380,00 Débito Cartão de Débito",
  "21/08/2026 INTERNET — Provedor Fibra R$ -149,90 Débito Boleto",
  "22/08/2026 PLANO DE SAÚDE — Clínica Vida R$ -680,75 Débito Boleto",
  "25/08/2026 ACADEMIA — Studio Fit R$ -400,00 Débito Cartão de Crédito",
  "29/08/2026 MANUTENÇÃO — Equipamento R$ -275,00 Débito PIX",
].join("\n");

const pages = [
  { pageNumber: 1, text: PAGE1, charCount: PAGE1.length },
  { pageNumber: 2, text: PAGE2, charCount: PAGE2.length },
];

function main() {
  const txs = normalizeTransactions(pages as never, { documentId: "doc-semantic", format: "PDF" });
  const fullText = pages.map((p) => p.text).join("\n");
  const statement = extractStatementInfo(fullText, txs);
  const context = buildFinancialContext({ statement, transactions: txs, warnings: [], source_references: [] });
  const ui = buildUiAnalysis({ documentId: "doc-semantic", transactions: txs, context, status: "COMPLETED" });

  // 1 — DATE INTEGRITY
  check("1.1 data 04/08/2026 preservada", txs.some((t) => t.date === "2026-08-04"), txs.map((t) => t.date).join(","));
  check("1.2 nenhuma data deslocada", !txs.some((t) => t.date === "2026-08-03"));
  check("1.3 formatDateBR sem timezone", formatDateBR("2026-08-04") === "04/08/2026", formatDateBR("2026-08-04"));
  check("1.4 todas as datas são date-only", txs.every((t) => isDateOnly(t.date)));

  // 2 — MERCHANT / CATEGORY SPLIT
  const roupas = parseSemanticParts("ROUPAS — Urban Store Débito Cartão de Crédito");
  check("2.1 merchant = Urban Store", roupas.merchant === "Urban Store", String(roupas.merchant));
  check("2.2 category = Roupas", roupas.category === "Roupas", roupas.category);
  const aluguel = parseSemanticParts("ALUGUEL — Sala comercial Débito Boleto");
  check("2.3 aluguel -> Moradia", aluguel.category === "Moradia", aluguel.category);
  check("2.4 aluguel merchant = Sala comercial", aluguel.merchant === "Sala comercial", String(aluguel.merchant));
  const energia = parseSemanticParts("ENERGIA ELÉTRICA — Conta mensal Débito Boleto");
  check("2.5 energia -> Moradia/Utilidades", energia.category === "Moradia/Utilidades", energia.category);
  check("2.6 'Conta mensal' não vira merchant", energia.merchant === null, String(energia.merchant));
  const agua = parseSemanticParts("ÁGUA — Companhia de Saneamento");
  check("2.7 água -> Moradia/Utilidades", agua.category === "Moradia/Utilidades", agua.category);
  const fast = parseSemanticParts("FAST FOOD — Burger House");
  check("2.8 fast food -> Alimentação / Burger House", fast.category === "Alimentação" && fast.merchant === "Burger House");

  // 3 — MERCHANT GROUPING
  const merchants = groupMerchants(txs, 20);
  const urban = merchants.find((m) => /urban/i.test(m.name));
  const fashion = merchants.find((m) => /fashion/i.test(m.name));
  check("3.1 Urban Store: 2 transações", urban?.count === 2, String(urban?.count));
  check("3.2 Urban Store: R$ 349,80", urban?.total === 349.8, String(urban?.total));
  check("3.3 Fashion Club: 1 transação / 249,90", fashion?.count === 1 && fashion?.total === 249.9);
  check("3.4 Urban Store ≠ Fashion Club", merchantGroupKey("Urban Store") !== merchantGroupKey("Fashion Club"));
  check("3.5 variação de caixa agrupada", merchantGroupKey("URBAN STORE") === merchantGroupKey("Urban Store"));
  const burger = merchants.find((m) => /burger/i.test(m.name));
  check("3.6 Burger House: 2 transações / 94,80", burger?.count === 2 && burger?.total === 94.8, `${burger?.count}/${burger?.total}`);

  // 4 — INTERNAL TRANSFER
  const transfer = txs.find((t) => /transfer[êe]ncia/i.test(t.description));
  check("4.1 transferência = INTERNAL_TRANSFER", transfer?.flow_type === "INTERNAL_TRANSFER", String(transfer?.flow_type));
  check("4.2 transferência sem merchant", transfer?.merchant === null, String(transfer?.merchant));
  check("4.3 transferência fora de Estabelecimentos", !ui.establishments.some((e) => /transfer/i.test(e.name)));
  check("4.4 transferência fora do total de gastos", !ui.transactions.filter((t) => t.flow_type === "INTERNAL_TRANSFER").some((t) => t.affects_result));
  check("4.5 seção própria de transferências", ui.internalTransfers.length === 1, String(ui.internalTransfers.length));

  // 5 — RECURRENCE
  const rec = detectRecurrence(txs);
  check("5.1 mercado (2x no mesmo mês) não é recorrente", !rec.some((r) => /supermercado/i.test(r.name) && r.level === "RECURRENCE_CONFIRMED"));
  check("5.2 nenhuma recorrência confirmada em mês único", ui.gastosRecorrentes.length === 0, String(ui.gastosRecorrentes.length));
  const multi = [
    { ...txs[0]!, id: "a", date: "2026-06-10", description: "STREAMING — Netflix", merchant: "Netflix", amount: 39.9, amount_cents: 3990, direction: "debit" as const, flow_type: "EXPENSE" as const },
    { ...txs[0]!, id: "b", date: "2026-07-10", description: "STREAMING — Netflix", merchant: "Netflix", amount: 39.9, amount_cents: 3990, direction: "debit" as const, flow_type: "EXPENSE" as const },
    { ...txs[0]!, id: "c", date: "2026-08-10", description: "STREAMING — Netflix", merchant: "Netflix", amount: 39.9, amount_cents: 3990, direction: "debit" as const, flow_type: "EXPENSE" as const },
  ];
  const recMulti = detectRecurrence(multi);
  check("5.3 3 meses -> RECURRENCE_CONFIRMED mensal", recMulti[0]?.level === "RECURRENCE_CONFIRMED" && recMulti[0]?.frequency === "Mensal", JSON.stringify(recMulti[0] ?? null));
  const recTwo = detectRecurrence(multi.slice(0, 2));
  check("5.4 2 meses -> apenas POSSIBLE", recTwo[0]?.level === "RECURRENCE_POSSIBLE", String(recTwo[0]?.level));

  // 6 — DETERMINISTIC REDUCTION MATH
  const contract = buildCategoryReduction("Moradia", 180000, 15);
  check("6.1 15% de R$ 1.800,00 = R$ 270,00", contract.projected_saving_cents === 27000, String(contract.projected_saving_cents));
  const text = renderInsight(contract)!;
  check("6.2 texto contém R$ 270,00", text.includes("R$ 270,00"), text);
  check("6.3 valor divergente é rejeitado", !validateInsightText("Reduzir 15% em Moradia liberaria R$ 371,80 no período.", contract));

  // 7 — INSIGHT CONTRACT
  const reductions = ui.insightContracts.filter((c) => c.type === "CATEGORY_REDUCTION");
  const ok7 = reductions.every((c) =>
    c.type === "CATEGORY_REDUCTION" && c.projected_saving_cents === Math.round((c.base_amount_cents * c.reduction_percent) / 100));
  check("7.1 todo insight numérico tem contrato válido", reductions.length > 0 && ok7);
  const suggestion = ui.insights.suggestions[0] ?? "";
  const rc = reductions[0];
  check("7.2 texto da UI bate com o contrato", rc?.type === "CATEGORY_REDUCTION" ? validateInsightText(suggestion, rc) : false, suggestion);

  // 8 — HEADER CONTAMINATION
  check("8.1 cabeçalho detectado", isTableHeader(HEADER));
  check("8.2 cabeçalho não vira transação", !txs.some((t) => columnWordHits(t.description) >= 3));
  check("8.3 cabeçalho repetido na página 2 ignorado", !txs.some((t) => /Forma de pagamento/i.test(t.description)));
  check("8.4 stripHeaderContamination limpa rabicho",
    stripHeaderContamination("29/08/2026 MANUTENÇÃO — Equipamento R$ -275,00 Débito PIX Data Descrição Valor Tipo Forma de pagamento Saldo")
      === "29/08/2026 MANUTENÇÃO — Equipamento R$ -275,00 Débito PIX",
    stripHeaderContamination("29/08/2026 MANUTENÇÃO — Equipamento R$ -275,00 Débito PIX Data Descrição Valor Tipo Forma de pagamento Saldo"));

  // 9 — SOURCE PROVENANCE
  check("9.1 source_text sem cabeçalho", txs.every((t) => columnWordHits(t.source_text ?? "") < 3));
  check("9.2 proveniência completa", txs.every((t) => t.source_page !== null && !!t.source_text && t.source_document_id === "doc-semantic"));

  // 10/11 — MÉTRICAS
  check("10.1 receita = R$ 11.550,00", ui.summary.totalReceived === 11550, String(ui.summary.totalReceived));
  check("10.2 gastos = R$ 5.559,34", ui.summary.totalSpent === 5559.34, String(ui.summary.totalSpent));
  check("10.3 saldo = R$ 5.990,66", ui.summary.balance === 5990.66, String(ui.summary.balance));
  check("11.1 transferência interna registrada", ui.summary.internalTransfersOut === 1000, String(ui.summary.internalTransfersOut));

  // 12 — ESTABELECIMENTOS
  check("12.1 somente merchants reais", ui.establishments.every((e) => !/transfer|tarifa|conta mensal/i.test(e.name)), ui.establishments.map((e) => e.name).join(" | "));
  check("12.2 ordenação por nº de transações", ui.establishments.every((e, i, arr) => i === 0 || arr[i - 1]!.count >= e.count));

  // 14 — PRESENTATION VALIDATION
  const v = validateFinancialPresentation(
    {
      summary: ui.summary,
      categories: ui.categories,
      establishments: ui.establishments,
      gastosRecorrentes: ui.gastosRecorrentes,
      maioresCompras: ui.maioresCompras,
      paymentMethods: ui.paymentMethods,
      insights: ui.insights,
    },
    txs,
  );
  check("14.1 validateFinancialPresentation sem issues", v.valid, v.issues.map((i) => i.code).join(","));
  check("14.2 UI carrega validação", ui.presentation.valid, ui.presentation.issues.map((i) => i.code).join(","));

  // 17 — ANTI-HALLUCINATION
  const invented = txs.filter((t) => !fullText.includes(t.amount.toLocaleString("pt-BR", { minimumFractionDigits: 2 })));
  check("17.1 nenhum valor inventado", invented.length === 0, String(invented.length));
  check("17.2 nenhum merchant inventado", txs.every((t) => !t.merchant || fullText.toLowerCase().includes(t.merchant.toLowerCase())),
    txs.filter((t) => t.merchant && !fullText.toLowerCase().includes(t.merchant.toLowerCase())).map((t) => t.merchant).join(","));

  return { ui, txs };
}

async function e2e() {
  const file = `${process.env["FIN_FIXTURES"] ?? "/tmp/fin"}/extrato.pdf`;
  if (!existsSync(file)) { lines.push("SKIP · E2E PDF real (fixture ausente)"); return; }
  const r = await runFinancialPipeline({ base64: Buffer.from(readFileSync(file)).toString("base64"), fileName: "extrato.pdf" });
  if (!r.context) { check("E2E pipeline extraiu documento", false, r.ingestion.status); return; }
  const ui = buildUiAnalysis({ documentId: "doc-e2e", transactions: r.transactions, context: r.context, status: "COMPLETED" });
  check("E2E receita 11.550,00", ui.summary.totalReceived === 11550, String(ui.summary.totalReceived));
  check("E2E gastos 5.559,34", ui.summary.totalSpent === 5559.34, String(ui.summary.totalSpent));
  check("E2E saldo 5.990,66", ui.summary.balance === 5990.66, String(ui.summary.balance));
  check("E2E data 04/08/2026 intacta", r.transactions.some((t) => t.date === "2026-08-04") && !r.transactions.some((t) => t.date === "2026-08-03"));
  check("E2E reconciliação OK", ui.reconciliation.reason === "OK", ui.reconciliation.reason);
  check("E2E sem recorrência falsa", ui.gastosRecorrentes.length === 0, String(ui.gastosRecorrentes.length));
  check("E2E transferência não é estabelecimento", !ui.establishments.some((e) => /transfer|conta reserva/i.test(e.name)));
  check("E2E validação de apresentação", ui.presentation.valid, ui.presentation.issues.map((i) => i.code).join(","));
}

async function report() {
  main();
  await e2e();
  console.log("\nNEXORA FINANCIAL SEMANTIC INTEGRITY REPORT");
  console.log(lines.join("\n"));
  console.log(`\nTOTAL: ${pass} PASS / ${fail} FAIL`);
  if (fail > 0) process.exitCode = 1;
}

report();
