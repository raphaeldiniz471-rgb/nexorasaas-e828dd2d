/**
 * NEXORA — TESTE DE ACEITE REAL: o documento é a fonte soberana.
 * Gera o PDF do item 9 (Salário / Gastos / Quanto sobrou) e valida o pipeline completo.
 * Uso: bun scripts/finance-document-sovereignty-tests.ts
 */
import { runFinancialPipeline, buildUiAnalysis } from "../src/lib/financial-analysis.server";
import { detectLiteralTerminology } from "../src/lib/financial-document-read.server";
import { auditExtractionCompleteness, normalizeTransactions } from "../src/lib/financial-brain.server";
import { normValue } from "../src/lib/finance-parser.server";

let pass = 0;
let fail = 0;
const log: string[] = [];
function check(name: string, ok: boolean, detail = "") {
  ok ? pass++ : fail++;
  log.push(`${ok ? "PASS" : "FAIL"} · ${name}${detail ? ` — ${detail}` : ""}`);
}

const LINES = [
  "EXTRATO PESSOAL — Período: 01/07/2026 a 31/07/2026",
  "Salário: R$ 8.500,00",
  "Gastos: R$ 5.230,00",
  "Quanto sobrou: R$ 3.270,00",
  "Data | Descrição | Categoria | Forma de pagamento | Valor",
  "05/07/2026 | Salário mensal empresa | Salário | Transferência | 8.500,00",
  "05/07/2026 | Aluguel apartamento | Aluguel | Débito | -1.800,00",
  "08/07/2026 | Energia elétrica CEMIG | Energia | Débito | -240,00",
  "10/07/2026 | Supermercado Bahamas | Mercado | Cartão | -620,00",
  "11/07/2026 | Internet fibra Vivo | Internet | Débito | -120,00",
  "12/07/2026 | Transporte urbano | Transporte | Cartão | -350,00",
  "14/07/2026 | Restaurante Outback | Restaurante | Cartão | -280,00",
  "16/07/2026 | Loja de roupas Renner | Roupas | Cartão | -450,00",
  "18/07/2026 | Cinema e lazer | Lazer | Cartão | -300,00",
  "20/07/2026 | Combustível Posto Shell | Combustível | Cartão | -300,00",
  "22/07/2026 | Curso online de inglês | Curso | Cartão | -250,00",
  "25/07/2026 | Compras diversas loja | Compras diversas | Cartão | -250,00",
  "28/07/2026 | Farmácia medicamentos | Saúde | Cartão | -270,00",
];

/** PDF mínimo válido com camada de texto real. */
function buildPdf(lines: string[]): string {
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  const body = lines.map((l, i) => `BT /F1 11 Tf 40 ${780 - i * 20} Td (${esc(l)}) Tj ET`).join("\n");
  const objs = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >> endobj",
    `4 0 obj << /Length ${body.length} >> stream\n${body}\nendstream endobj`,
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >> endobj",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (const o of objs) {
    offsets.push(pdf.length);
    pdf += o + "\n";
  }
  const xref = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) pdf += `${String(off).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer << /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf, "latin1").toString("base64");
}

async function main() {
  // 1. Terminologia literal isolada
  const lit = detectLiteralTerminology([{ pageNumber: 1, text: LINES.join("\n") }]);
  check("literal income = Salário", lit.income?.literal === "Salário", String(lit.income?.literal));
  check("literal expense = Gastos", lit.expense?.literal === "Gastos", String(lit.expense?.literal));
  check("literal balance = Quanto sobrou", lit.balance?.literal === "Quanto sobrou", String(lit.balance?.literal));
  check("provenance literal", !!lit.income?.source_text && lit.income?.source_page === 1);

  // 2. Pipeline real com PDF
  const r = await runFinancialPipeline({ base64: buildPdf(LINES), fileName: "extrato-pessoal.pdf" });
  if (process.env["DEBUG_TEXT"]) console.log(JSON.stringify(r.ingestion.fullText.slice(0, 400)));
  check("PDF EXTRACTED", r.ingestion.status === "EXTRACTED", r.ingestion.status);
  check("transações extraídas", r.transactions.length >= 12, `${r.transactions.length}`);
  if (!r.context) {
    console.log(log.join("\n"));
    console.log("ABORT: sem contexto financeiro");
    process.exit(1);
  }

  const ui = buildUiAnalysis({
    documentId: "doc-sov",
    transactions: r.transactions,
    context: r.context,
    status: "COMPLETED",
    documentText: r.ingestion.fullText,
    pages: r.ingestion.pages,
    totalPages: r.ingestion.pageCount,
  });

  // 3. Terminologia soberana na apresentação
  check("label de receita = Salário", ui.terminologyLabels.incomeTotal === "Salário", ui.terminologyLabels.incomeTotal);
  check("label de despesa = Gastos", ui.terminologyLabels.expenseTotal === "Gastos", ui.terminologyLabels.expenseTotal);
  check("label de saldo = Quanto sobrou", ui.terminologyLabels.balance === "Quanto sobrou", ui.terminologyLabels.balance);
  check("três valores iniciais seguem totalizadores do arquivo", ui.summary.totalReceived === 8500 && ui.summary.totalSpent === 5230 && ui.summary.balance === 3270,
    `${ui.summary.totalReceived}/${ui.summary.totalSpent}/${ui.summary.balance}`);
  check("nenhum label canônico vazado", !/Receita Total|Total de Despesas|Saldo Final/.test(
    [ui.terminologyLabels.incomeTotal, ui.terminologyLabels.expenseTotal, ui.terminologyLabels.balance].join(" "),
  ));

  // 4. DOCUMENT_COMPLETE_READ
  const dr = ui.documentRead;
  check("stage DOCUMENT_COMPLETE_READ", dr.stage === "DOCUMENT_COMPLETE_READ");
  check("todas as páginas processadas", dr.processed_pages === dr.total_pages, `${dr.processed_pages}/${dr.total_pages}`);
  check("proveniência completa", dr.source_provenance === dr.extracted_transactions, `${dr.source_provenance}/${dr.extracted_transactions}`);
  check("período identificado", dr.period_identified);
  check("terminologia adaptativa registrada", dr.terminology_profile.adaptive && dr.terminology_profile.expense === "Gastos");

  // 5. Essenciais nunca viram oportunidade
  const oppText = ui.opportunities.map((o) => `${o.category} ${o.recommendation}`).join(" | ");
  for (const essential of ["Aluguel", "Energia", "Mercado", "Saúde"]) {
    check(`essencial protegido: ${essential}`, !ui.opportunities.some((o) => o.category === essential), oppText);
  }
  const allSuggestions = ui.insights.suggestions.join(" ");
  check("nenhuma sugestão de corte em essencial", !/aluguel|energia|mercado|medicament/i.test(allSuggestions), allSuggestions);

  // 6. Discricionários priorizados
  const oppCats = ui.opportunities.map((o) => o.category);
  check("discricionário identificado", oppCats.some((c) => /roupa|lazer|restaurante/i.test(c)), oppCats.join(", "));

  // 7. Nenhuma economia inventada
  const invented = ui.opportunities.filter((o) => o.calculated_saving_cents !== null && o.rule_id === "NONE");
  check("nenhuma economia sem regra", invented.length === 0, `${invented.length}`);
  check("sem percentual arbitrário", !/reduzir\s*\d+%/i.test(allSuggestions), allSuggestions);

  // 8. Fato / Observação / Oportunidade
  const kinds = new Set(ui.outputs.map((o) => o.kind));
  check("três tipos de saída", kinds.has("FACT") && kinds.has("OBSERVATION"), [...kinds].join(","));
  check("fato nunca é recomendação", !ui.outputs.some((o) => o.kind === "FACT" && /avalie|reduza|corte/i.test(o.text)));

  // 9. Integridade matemática e presentation contract
  check("apresentação validada", ui.presentation.valid, JSON.stringify(ui.presentation.issues));
  const chartSum = Math.round(ui.chart.reduce((s, c) => s + c.value * 100, 0));
  check("gráfico fecha com gastos reais", Math.abs(chartSum - Math.round(ui.summary.totalSpent * 100)) <= 2, `${chartSum}`);
  check("transferências fora do gasto", !ui.chart.some((c) => /transfer/i.test(c.name)));

  // 10. Integridade de valor em tabela Valor | Saldo e sufixos D/C
  const tablePages = [
    { pageNumber: 1, text: [
      "Saldo inicial R$ 1.000,00",
      "01/08/2026 Salário 2.000,00 C 3.000,00",
      "02/08/2026 Aluguel 800,00 D 2.200,00",
    ].join("\n") },
    { pageNumber: 2, text: [
      "03/08/2026 Energia elétrica",
      "200,00 D 2.000,00",
      "Saldo final R$ 2.000,00",
    ].join("\n") },
  ];
  const tableTx = normalizeTransactions(tablePages, { format: "PDF" });
  check("duas páginas e três registros preservados", tableTx.length === 3, `${tableTx.length}`);
  check("coluna Valor não confundida com Saldo", tableTx.map((t) => t.amount_cents).join(",") === "200000,80000,20000", tableTx.map((t) => t.amount_cents).join(","));
  check("sufixos C/D preservam direção", tableTx.map((t) => t.direction).join(",") === "credit,debit,debit", tableTx.map((t) => t.direction).join(","));
  const tableAudit = auditExtractionCompleteness(tablePages, tableTx);
  check("nenhuma linha financeira perdida", tableAudit.unparsed_rows.length === 0, JSON.stringify(tableAudit.unparsed_rows));
  check("milhar brasileiro sem centavos", normValue("1.234") === 1234, String(normValue("1.234")));

  const headerUi = buildUiAnalysis({
    documentId: "doc-header",
    transactions: r.transactions,
    context: r.context,
    status: "COMPLETED",
    pages: [{ pageNumber: 1, text: "Data | Histórico | Entrada | Saída | Saldo disponível\n" + LINES.slice(5).join("\n") }],
    totalPages: 1,
  });
  check("rótulo literal Entrada preservado", headerUi.terminologyLabels.incomeTotal === "Entrada", headerUi.terminologyLabels.incomeTotal);
  check("rótulo literal Saída preservado", headerUi.terminologyLabels.expenseTotal === "Saída", headerUi.terminologyLabels.expenseTotal);
  check("rótulo literal Saldo disponível preservado", headerUi.terminologyLabels.balance.toLowerCase() === "saldo disponível", headerUi.terminologyLabels.balance);

  const splitColumns = normalizeTransactions([{ pageNumber: 1, text: [
    "Data | Histórico | Entrada | Saída | Saldo disponível",
    "01/09/2026 | Salário | 3.000,00 | | 4.000,00",
    "02/09/2026 | Aluguel | | 900,00 | 3.100,00",
  ].join("\n") }], { format: "PDF" });
  check("colunas separadas preservam valores", splitColumns.map((t) => t.amount_cents).join(",") === "300000,90000", splitColumns.map((t) => t.amount_cents).join(","));
  check("colunas separadas preservam direção", splitColumns.map((t) => t.direction).join(",") === "credit,debit", splitColumns.map((t) => t.direction).join(","));
  const wordDirection = normalizeTransactions([{ pageNumber: 1, text: "05/09/2026 ALUGUEL — Imobiliária XPTO R$ -1.800,00 Débito Boleto" }], { format: "PDF" });
  check("palavra Débito não contamina descrição", wordDirection[0]?.merchant === "Imobiliária XPTO", String(wordDirection[0]?.merchant));
  const falseTotals = detectLiteralTerminology([{ pageNumber: 1, text: [
    "Pagamento boleto 120,00",
    "Recebimento cliente 900,00",
    "Crédito parcelado 350,00",
  ].join("\n") }]);
  check("transação avulsa não vira totalizador", !falseTotals.income && !falseTotals.expense && !falseTotals.balance, JSON.stringify(falseTotals));

  console.log("\nNEXORA — DOCUMENT SOVEREIGNTY TEST REPORT");
  console.log(log.join("\n"));
  console.log(`\nTOTAL: ${pass} PASS / ${fail} FAIL`);
  if (fail) process.exitCode = 1;
}

main();
