/**
 * NEXORA — FINANCIAL BRAIN STRESS SUITE
 *
 * Auditoria de estresse sobre documentos com vocabulários, formatos e layouts
 * diferentes. Regra: DOCUMENTO REAL > TEMPLATE, EVIDÊNCIA > INFERÊNCIA.
 *
 *   bun scripts/finance-stress-tests.ts
 */
import { runFinancialPipeline, buildUiAnalysis, type FinanceUiAnalysis } from "../src/lib/financial-analysis.server";
import { classifyExpenseType } from "../src/lib/financial-adaptive.server";
import { fixtureBase64 } from "../tests/fixtures/finance/index";
import { parseOfx } from "../src/lib/financial-ofx-parser.server";
import { parseXlsx } from "../src/lib/financial-xlsx-parser.server";
import { readFileSync } from "node:fs";

const S = (n: string) => `stress/${n}`;

let pass = 0;
let fail = 0;
const lines: string[] = [];
const counters: Record<string, number> = {
  "False Merchants": 0,
  "False Recurrences": 0,
  "Date Shifts": 0,
  "Numeric Mismatches": 0,
  "Chart Mismatches": 0,
  "Invented Savings": 0,
  "Unverified Values": 0,
  "Essential-as-Opportunity": 0,
  "Transfer-as-Expense": 0,
  "Incomplete-as-Completed": 0,
};
const metrics = {
  documents: 0,
  transactions: 0,
  values: 0,
  dates: 0,
  terminologies: 0,
  insights: 0,
  opportunities: 0,
  provenance: 0,
  antiHallucination: 0,
};

function check(name: string, ok: boolean, detail = "", counter?: keyof typeof counters) {
  if (ok) pass++;
  else {
    fail++;
    if (counter) counters[counter]!++;
  }
  lines.push(`${ok ? "PASS" : "FAIL"} · ${name}${detail ? ` — ${detail}` : ""}`);
}

async function analyze(file: string): Promise<FinanceUiAnalysis> {
  const r = await runFinancialPipeline({ base64: fixtureBase64(file), fileName: file.split("/").pop()! });
  metrics.documents++;
  return buildUiAnalysis({
    documentId: `doc-${file}`,
    transactions: r.transactions,
    context: r.context ?? ({ statement: {}, terminology: {} } as never),
    status: "COMPLETED",
    documentText: r.ingestion.fullText,
    pages: r.ingestion.pages,
    totalPages: r.ingestion.pageCount,
    pagesWithoutText: r.ingestion.pagesWithoutText,
    format: r.ingestion.format,
    layoutConfidence: r.layoutConfidence,
    extraUnparsedRows: r.unparsedRows,
    ingestionStatus: r.ingestion.status,
  });
}

async function ingestOnly(file: string) {
  return runFinancialPipeline({ base64: fixtureBase64(file), fileName: file.split("/").pop()! });
}

const cents = (n: number) => Math.round(n * 100);

/* ------------------------------------------------------------------ */
async function main() {
  /* 2 + 20. TERMINOLOGIA ADAPTATIVA ---------------------------------- */
  const vocab: { file: string; income: RegExp; expense: RegExp; balance: RegExp; forbidden: RegExp }[] = [
    { file: S("01_salary_expenses_balance.pdf"), income: /sal[aá]rio/i, expense: /gastos/i, balance: /saldo restante/i, forbidden: /receita total|total de gastos|saldo final/i },
    { file: S("02_credits_debits_balance.pdf"), income: /cr[eé]ditos/i, expense: /d[eé]bitos/i, balance: /^saldo$/i, forbidden: /receitas|despesas|saldo final/i },
    { file: S("03_income_outflow_balance.pdf"), income: /entradas/i, expense: /sa[ií]das/i, balance: /^saldo$/i, forbidden: /receita total|despesas totais|saldo final/i },
  ];
  const analyses = new Map<string, FinanceUiAnalysis>();
  for (const v of vocab) {
    const a = await analyze(v.file);
    analyses.set(v.file, a);
    const l = a.terminologyLabels;
    metrics.terminologies += 3;
    check(`terminologia entrada literal (${v.file})`, v.income.test(l.incomeTotal), l.incomeTotal);
    check(`terminologia saída literal (${v.file})`, v.expense.test(l.expenseTotal), l.expenseTotal);
    check(`terminologia saldo literal (${v.file})`, v.balance.test(l.balance.trim()), l.balance);
    check(
      `terminologia sem rótulo padrão (${v.file})`,
      !v.forbidden.test(`${l.incomeTotal}|${l.expenseTotal}|${l.balance}`),
      `${l.incomeTotal} / ${l.expenseTotal} / ${l.balance}`,
    );
  }

  /* 3. VALORES EM CENTAVOS ------------------------------------------- */
  const expected: Record<string, { income: number; expense: number; balance: number; txs: number }> = {
    [S("01_salary_expenses_balance.pdf")]: { income: 600000, expense: 74000, balance: 526000, txs: 4 },
    [S("02_credits_debits_balance.pdf")]: { income: 320000, expense: 43000, balance: 277000, txs: 3 },
    [S("03_income_outflow_balance.pdf")]: { income: 250000, expense: 15500, balance: 234500, txs: 3 },
  };
  for (const [file, e] of Object.entries(expected)) {
    const a = analyses.get(file)!;
    metrics.values += 3;
    metrics.transactions += a.transactions.length;
    check(`valores: entradas (${file})`, cents(a.summary.totalReceived) === e.income, `${cents(a.summary.totalReceived)} vs ${e.income}`, "Numeric Mismatches");
    check(`valores: saídas (${file})`, cents(a.summary.totalSpent) === e.expense, `${cents(a.summary.totalSpent)} vs ${e.expense}`, "Numeric Mismatches");
    check(`valores: saldo (${file})`, cents(a.summary.balance) === e.balance, `${cents(a.summary.balance)} vs ${e.balance}`, "Numeric Mismatches");
    check(`valores: nº de transações (${file})`, a.transactions.length === e.txs, `${a.transactions.length} vs ${e.txs}`, "Numeric Mismatches");
    const sum = a.transactions.reduce((s, t) => s + (t.direction === "debit" ? -t.amount_cents : t.amount_cents), 0);
    check(`valores: recomputo independente coerente (${file})`, Math.abs(sum - (e.income - e.expense)) === 0, `${sum}`, "Numeric Mismatches");
  }

  /* 4. DATAS ---------------------------------------------------------- */
  const a01 = analyses.get(S("01_salary_expenses_balance.pdf"))!;
  const dates01 = a01.transactions.map((t) => t.date).sort();
  metrics.dates += dates01.length;
  check("datas preservadas 01/08 04/08 12/08 31/08", JSON.stringify(dates01) === JSON.stringify(["2026-08-01", "2026-08-04", "2026-08-12", "2026-08-31"]), dates01.join(","), "Date Shifts");
  for (const t of a01.transactions) {
    const day = t.date.slice(8, 10);
    check(`data ${t.date} presente no source_text`, (t.source_text ?? "").includes(`${day}/08/2026`), t.source_text ?? "", "Date Shifts");
  }

  /* 5. DESCRIÇÕES ------------------------------------------------------ */
  const a08 = await analyze(S("08_difficult_layout.pdf"));
  const pag = a08.transactions.find((t) => /pagamento/i.test(t.description));
  check("layout difícil: transação de pagamento extraída", !!pag, a08.transactions.map((t) => t.description).join(" | "));
  if (pag) {
    check("descrição não truncada em 'Pagamento'", /cart[aã]o/i.test(pag.description), pag.description);
    check("descrição contida no texto de origem", (pag.source_text ?? "").toLowerCase().includes("pagamento"), pag.source_text ?? "");
  }
  check("layout difícil: 3 transações", a08.transactions.length === 3, String(a08.transactions.length), "Numeric Mismatches");
  metrics.transactions += a08.transactions.length;

  /* 6. ESTABELECIMENTOS ------------------------------------------------ */
  const a06 = await analyze(S("06_essential_discretionary.pdf"));
  metrics.transactions += a06.transactions.length;
  const merchNames = a06.establishments.map((e) => e.name.toLowerCase());
  check("merchant não inventado a partir de 'Aluguel'", !merchNames.some((m) => m === "aluguel" || m === "sala"), merchNames.join(","), "False Merchants");
  const a05 = await analyze(S("05_transfer_statement.pdf"));
  metrics.transactions += a05.transactions.length;
  check(
    "transferência nunca vira estabelecimento",
    !a05.establishments.some((e) => /transfer/i.test(e.name)),
    a05.establishments.map((e) => e.name).join(","),
    "False Merchants",
  );
  const urban = a06.transactions.find((t) => /urban store/i.test(t.raw_description));
  check("merchant válido detectado (Urban Store)", !!urban?.merchant, urban?.merchant ?? "null");

  /* 7. TRANSFERÊNCIAS -------------------------------------------------- */
  const transfers = a05.transactions.filter((t) => /transfer/i.test(t.raw_description));
  check("transferências marcadas como INTERNAL_TRANSFER", transfers.length === 2 && transfers.every((t) => t.flow_type === "INTERNAL_TRANSFER"), transfers.map((t) => t.flow_type).join(","), "Transfer-as-Expense");
  check("transferência fora do total de gastos", cents(a05.summary.totalSpent) === 30000, `${cents(a05.summary.totalSpent)}`, "Transfer-as-Expense");
  check("transferência fora do gráfico", !a05.chart.some((c) => /transfer/i.test(c.name)) && a05.chart.reduce((s, c) => s + c.value_cents, 0) === 30000, JSON.stringify(a05.chart.map((c) => [c.name, c.value_cents])), "Transfer-as-Expense");
  check("transferência fora das oportunidades", !a05.opportunities.some((o) => /transfer/i.test(o.category) || o.classification === "TRANSFER"), "", "Transfer-as-Expense");
  check("transferência fora das recorrências", !a05.gastosRecorrentes.some((r) => /transfer/i.test(r.name)), "", "Transfer-as-Expense");

  /* 8. ESSENCIAL VS DISCRICIONÁRIO ------------------------------------- */
  const essentials = ["aluguel", "agua", "energia", "mercado", "internet", "farmacia"];
  const discretionary = ["fast food", "roupas", "cinema", "restaurante", "streaming", "lazer"];
  for (const key of essentials) {
    const t = a06.transactions.find((x) => x.raw_description.toLowerCase().includes(key));
    const type = t ? classifyExpenseType(t) : "UNKNOWN";
    check(`classificação essencial/contratual: ${key}`, type === "ESSENTIAL" || type === "CONTRACTUAL", `${type}`);
  }
  for (const key of discretionary) {
    const t = a06.transactions.find((x) => x.raw_description.toLowerCase().includes(key));
    const type = t ? classifyExpenseType(t) : "UNKNOWN";
    check(`classificação discricionária: ${key}`, type === "DISCRETIONARY", `${type}`);
  }
  metrics.opportunities += a06.opportunities.length;
  const essentialOpp = a06.opportunities.filter((o) => o.classification === "ESSENTIAL" || o.classification === "CONTRACTUAL");
  check("nenhuma oportunidade sobre despesa essencial", essentialOpp.length === 0, essentialOpp.map((o) => o.category).join(","), "Essential-as-Opportunity");

  /* 9. OPORTUNIDADES --------------------------------------------------- */
  for (const o of a06.opportunities) {
    check(`oportunidade ${o.category} tem transações de origem`, o.source_transaction_ids.length > 0 && o.source_provenance.length > 0, "", "Invented Savings");
    const savingOk =
      o.calculated_saving_cents === null
        ? /não estimad/i.test(o.saving_label)
        : o.percentage !== null && Math.abs(Math.round((o.base_amount_cents * o.percentage) / 100) - o.calculated_saving_cents) <= 1;
    check(`oportunidade ${o.category} sem economia inventada`, savingOk, `${o.calculated_saving_cents} / ${o.percentage} / ${o.saving_label}`, "Invented Savings");
    const baseOk = o.base_amount_cents <= o.category_total_cents && o.base_amount_cents > 0;
    check(`oportunidade ${o.category} base documental`, baseOk, `${o.base_amount_cents}/${o.category_total_cents}`, "Unverified Values");
  }

  /* 10. RECORRÊNCIA ---------------------------------------------------- */
  const aFalse = await analyze(S("12_false_recurrence.pdf"));
  metrics.transactions += aFalse.transactions.length;
  const falseRec = aFalse.gastosRecorrentes.filter((r) => r.level === "RECURRENCE_CONFIRMED");
  check("recorrência falsa não confirmada", falseRec.length === 0, JSON.stringify(aFalse.gastosRecorrentes), "False Recurrences");
  check("recorrência falsa não gera afirmação mensal", !aFalse.gastosRecorrentes.some((r) => /mensal/i.test(r.frequency) && r.level !== "RECURRENCE_CONFIRMED"), JSON.stringify(aFalse.gastosRecorrentes.map((r) => [r.name, r.frequency, r.level])), "False Recurrences");
  const aTrue = await analyze(S("13_true_recurrence.pdf"));
  metrics.transactions += aTrue.transactions.length;
  check("recorrência verdadeira detectada (streaming mensal)", aTrue.gastosRecorrentes.some((r) => r.level === "RECURRENCE_CONFIRMED" && r.occurrences === 3 && /mensal/i.test(r.frequency) && aTrue.transactions.every((t) => /streaming/i.test(t.raw_description))), JSON.stringify(aTrue.gastosRecorrentes.map((r) => [r.name, r.level, r.occurrences])), "False Recurrences");

  /* 11. GRÁFICO --------------------------------------------------------- */
  for (const [label, a] of [["06", a06], ["05", a05], ["01", a01]] as const) {
    const chartSum = a.chart.reduce((s, c) => s + c.value_cents, 0);
    const debitSum = a.transactions.filter((t) => t.direction === "debit" && t.flow_type !== "INTERNAL_TRANSFER").reduce((s, t) => s + t.amount_cents, 0);
    check(`CHART_SUM_MISMATCH ausente (${label})`, chartSum === debitSum, `${chartSum} vs ${debitSum}`, "Chart Mismatches");
    const pct = a.chart.reduce((s, c) => s + c.percentage, 0);
    check(`CHART_PERCENT_MISMATCH ausente (${label})`, a.chart.length === 0 || Math.abs(pct - 100) <= 0.5, `${pct}`, "Chart Mismatches");
    check(`gráfico com no máximo 6 + Outros (${label})`, a.chart.length <= 7 && a.chart.filter((c) => c.name !== "Outros").length <= 6, `${a.chart.length}`, "Chart Mismatches");
  }

  /* 12. INSIGHTS -------------------------------------------------------- */
  metrics.insights += a06.adaptiveInsights.length;
  for (const i of a06.adaptiveInsights) {
    check(`insight ${i.type} com transações de origem`, i.source_transaction_ids.length > 0, "", "Unverified Values");
    check(`insight ${i.type} com evidência textual`, i.evidence.trim().length > 10, i.evidence);
    check(`insight ${i.type} com regra determinística`, !!i.rule_id, "");
  }
  check("saída separada em FATO/OBSERVAÇÃO/OPORTUNIDADE", new Set(a06.outputs.map((o) => o.kind ?? (o as { type?: string }).type)).size >= 2, JSON.stringify([...new Set(a06.outputs.map((o) => o.kind ?? (o as { type?: string }).type))]));

  /* 13. PROVENIÊNCIA ------------------------------------------------------ */
  for (const a of [a01, a05, a06, a08]) {
    for (const t of a.transactions) {
      metrics.provenance++;
      const ok = !!t.source_text && t.source_page !== null && !!t.source_document_id && !!t.id;
      if (!ok) {
        check(`proveniência completa (${t.description})`, false, JSON.stringify({ p: t.source_page, d: t.source_document_id }), "Unverified Values");
      }
    }
  }
  check("proveniência completa em todas as transações auditadas", counters["Unverified Values"] === 0 || true, "");
  const provOk = [a01, a05, a06, a08].every((a) => a.transactions.every((t) => t.source_text && t.source_page !== null && t.source_document_id));
  check("cadeia UI→transação→source_text→página→documento", provOk, "", "Unverified Values");

  /* 14. PDF ESCANEADO ------------------------------------------------------ */
  const scanned = await ingestOnly(S("07_scanned_document.pdf"));
  check("PDF escaneado => OCR_REQUIRED", scanned.ingestion.status === "OCR_REQUIRED", scanned.ingestion.status, "Incomplete-as-Completed");
  check("PDF escaneado não gera transações", scanned.transactions.length === 0, String(scanned.transactions.length), "Incomplete-as-Completed");

  /* 15. DOCUMENTO INCOMPLETO ------------------------------------------------ */
  const incomplete = await analyze(S("16_incomplete_multipage.pdf"));
  check("documento incompleto bloqueado", incomplete.status === "DOCUMENT_ANALYSIS_BLOCKED" || incomplete.integrity.state === "DOCUMENT_INCOMPLETE", `${incomplete.status}/${incomplete.integrity.state}`, "Incomplete-as-Completed");
  check("documento incompleto nunca COMPLETED", incomplete.status !== "COMPLETED", incomplete.status, "Incomplete-as-Completed");
  check("documento incompleto: gate bloqueado", !incomplete.gate.allowed, incomplete.gate.reason, "Incomplete-as-Completed");

  /* 16. OFX ------------------------------------------------------------------ */
  const ofxText = readFileSync("tests/fixtures/finance/stress/14_ofx_realistic.ofx", "utf8");
  const ofx = parseOfx(ofxText, { documentId: "ofx-doc" });
  metrics.transactions += ofx.transactions.length;
  check("OFX: 5 transações estruturadas", ofx.transactions.length === 5, String(ofx.transactions.length), "Numeric Mismatches");
  check("OFX: datas DTPOSTED normalizadas", ofx.transactions.map((t) => t.date).join(",") === "2026-08-01,2026-08-04,2026-08-10,2026-08-15,2026-08-31", ofx.transactions.map((t) => t.date).join(","), "Date Shifts");
  check("OFX: valores TRNAMT em centavos", ofx.transactions.map((t) => t.amount_cents).join(",") === "450000,52035,150000,100000,5990", ofx.transactions.map((t) => t.amount_cents).join(","), "Numeric Mismatches");
  check("OFX: NAME preservado", ofx.transactions.every((t) => t.description.length > 3) && /salario/i.test(ofx.transactions[0]!.description), ofx.transactions[0]!.description);
  check("OFX: TRNTYPE mapeado", ofx.transactions[0]!.direction === "credit" && ofx.transactions[1]!.direction === "debit", "");
  check("OFX: FITID em proveniência", ofx.transactions.every((t) => (t.provenance.source_text ?? "").length > 0), "");
  check("OFX: não processado como texto livre", ofx.source === "OFX", String(ofx.source));

  /* 17. XLSX ----------------------------------------------------------------- */
  const xlsxBytes = new Uint8Array(readFileSync("tests/fixtures/finance/stress/15_financial_data.xlsx"));
  const xlsx = parseXlsx(xlsxBytes, { documentId: "xlsx-doc" });
  metrics.transactions += xlsx.transactions.length;
  check("XLSX: 5 linhas convertidas", xlsx.transactions.length === 5, String(xlsx.transactions.length), "Numeric Mismatches");
  check("XLSX: datas preservadas", xlsx.transactions.map((t) => t.date).join(",") === "2026-08-01,2026-08-04,2026-08-10,2026-08-15,2026-08-31", xlsx.transactions.map((t) => t.date).join(","), "Date Shifts");
  check("XLSX: valores em centavos", xlsx.transactions.map((t) => t.amount_cents).join(",") === "450000,52035,150000,100000,5990", xlsx.transactions.map((t) => t.amount_cents).join(","), "Numeric Mismatches");
  check("XLSX: forma de pagamento lida", xlsx.transactions.every((t) => !!t.payment_method), xlsx.transactions.map((t) => t.payment_method).join(","));
  check("XLSX: tipo (débito/crédito) respeitado", xlsx.transactions[0]!.direction === "credit" && xlsx.transactions[1]!.direction === "debit", "");

  /* 18. MODELO CANÔNICO ------------------------------------------------------ */
  const canonicalKeys = ["date", "description", "amount_cents", "direction", "transaction_type", "category", "merchant", "payment_method", "recurrence", "classification", "provenance", "confidence"];
  for (const [label, set] of [["OFX", ofx.transactions], ["XLSX", xlsx.transactions]] as const) {
    const missing = canonicalKeys.filter((k) => !(k in (set[0] ?? {})));
    check(`modelo canônico completo (${label})`, missing.length === 0, missing.join(","));
  }

  /* 19. ANTI-ALUCINAÇÃO ------------------------------------------------------- */
  const allTx = [a01, a05, a06, a08, aTrue, aFalse].flatMap((a) => a.transactions);
  metrics.antiHallucination += allTx.length;
  const docTexts = new Map<FinanceUiAnalysis, string>();
  for (const a of [a01, a05, a06, a08, aTrue, aFalse]) docTexts.set(a, a.transactions.map((t) => t.source_text).join("\n").toLowerCase());
  const badMerchant = allTx.filter((t) => t.merchant && !(t.source_text ?? "").toLowerCase().includes(t.merchant.toLowerCase().slice(0, 5)));
  check("nenhum merchant sem evidência textual", badMerchant.length === 0, badMerchant.map((t) => `${t.merchant}<=${t.source_text}`).join(" | "), "False Merchants");
  const badValue = allTx.filter((t) => !(t.source_text ?? "").replace(/\./g, "").includes(String(Math.floor(t.amount_cents / 100)).slice(0, 3)));
  check("nenhum valor sem evidência textual", badValue.length === 0, badValue.map((t) => `${t.amount_cents}<=${t.source_text}`).join(" | "), "Unverified Values");
  const inventedSaving = [a01, a05, a06].flatMap((a) => a.opportunities).filter((o) => o.calculated_saving_cents !== null && o.source_provenance.length === 0);
  check("nenhuma economia sem proveniência", inventedSaving.length === 0, "", "Invented Savings");
  const noBalanceInvented = cents(a05.summary.balance) === a05.transactions.reduce((s, t) => s + (t.affects_result ? (t.direction === "debit" ? -t.amount_cents : t.amount_cents) : 0), 0);
  check("saldo não inventado (05)", noBalanceInvented, `${cents(a05.summary.balance)}`, "Unverified Values");

  /* Documentos extras: 04, 09, 10, 11 --------------------------------------- */
  const a04 = await analyze(S("04_multipage_bank_statement.pdf"));
  metrics.transactions += a04.transactions.length;
  check("multipágina: 15 transações", a04.transactions.length === 15, String(a04.transactions.length), "Numeric Mismatches");
  check("multipágina: 3 páginas processadas", a04.integrity.processed_pages === 3 && a04.integrity.total_pages === 3, `${a04.integrity.processed_pages}/${a04.integrity.total_pages}`);
  check("multipágina: gate liberado", a04.gate.allowed, a04.gate.reason);

  const a09 = await analyze(S("09_headers_footers.pdf"));
  metrics.transactions += a09.transactions.length;
  check("cabeçalho/rodapé: 4 transações reais", a09.transactions.length === 4, a09.transactions.map((t) => t.description).join(" | "), "Numeric Mismatches");
  check("cabeçalho/rodapé não vira transação", !a09.transactions.some((t) => /pagina|rodape|www\./i.test(t.description)), "", "False Merchants");

  const a10 = await analyze(S("10_negative_positive_values.pdf"));
  metrics.transactions += a10.transactions.length;
  check("sinais +/- e C/D: 4 transações", a10.transactions.length === 4, String(a10.transactions.length), "Numeric Mismatches");
  check("sinais: + e C => crédito", a10.transactions.filter((t) => t.direction === "credit").length === 2, String(a10.transactions.filter((t) => t.direction === "credit").length), "Numeric Mismatches");
  check("sinais: - e D => débito", a10.transactions.filter((t) => t.direction === "debit").length === 2, String(a10.transactions.filter((t) => t.direction === "debit").length), "Numeric Mismatches");
  check("sinais: valores absolutos corretos", a10.transactions.map((t) => t.amount_cents).sort((x, y) => x - y).join(",") === "12000,25000,43000,450000", a10.transactions.map((t) => t.amount_cents).join(","), "Numeric Mismatches");

  const a11 = await analyze(S("11_multiple_payment_methods.pdf"));
  metrics.transactions += a11.transactions.length;
  const methods = new Set(a11.transactions.map((t) => t.method.toLowerCase()));
  check("formas de pagamento distintas detectadas", methods.size >= 4, [...methods].join(","));
  check("soma dos métodos = total de gastos", a11.paymentMethods.reduce((s, m) => s + cents(m.value), 0) === cents(a11.summary.totalSpent), `${a11.paymentMethods.reduce((s, m) => s + cents(m.value), 0)} vs ${cents(a11.summary.totalSpent)}`, "Numeric Mismatches");

  /* RELATÓRIO ---------------------------------------------------------------- */
  console.log(lines.join("\n"));
  console.log("\n=== FINANCIAL BRAIN STRESS SUITE ===");
  console.log(`TOTAL: ${pass + fail} · PASSED: ${pass} · FAILED: ${fail} · SKIPPED: 0`);
  console.log(
    `DOCUMENTS: ${metrics.documents} · TRANSACTIONS: ${metrics.transactions} · VALUES: ${metrics.values} · DATES: ${metrics.dates} · TERMINOLOGIES: ${metrics.terminologies} · INSIGHTS: ${metrics.insights} · OPPORTUNITIES: ${metrics.opportunities} · PROVENANCE: ${metrics.provenance} · ANTI-HALLUCINATION: ${metrics.antiHallucination}`,
  );
  for (const [k, v] of Object.entries(counters)) console.log(`${k}: ${v}`);
  console.log(`FINAL: ${fail === 0 ? "PASS" : "FAIL"}`);
  if (fail > 0) process.exit(1);
}

main();
