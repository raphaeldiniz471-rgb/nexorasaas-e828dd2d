/**
 * NEXORA — DOCUMENT INTEGRITY GATE TESTS
 *
 * Valida a regra soberana: nenhuma análise é apresentada como completa sem
 * leitura e validação integral do documento. Roda 100% com fixtures
 * versionadas (tests/fixtures/finance), sem /tmp e sem mocks.
 *
 *   bun scripts/finance-integrity-tests.ts
 */
import { runFinancialPipeline, buildUiAnalysis } from "../src/lib/financial-analysis.server";
import { ingestFinancialDocument, detectFinancialFormat } from "../src/lib/financial-ingestion.server";
import { parseOfx } from "../src/lib/financial-ofx-parser.server";
import { parseXlsx } from "../src/lib/financial-xlsx-parser.server";
import { analysisGate, reconcileDeclaredTotals, validateDocumentIntegrity } from "../src/lib/financial-document-state.server";
import { detectLiteralTerminology } from "../src/lib/financial-document-read.server";
import { fixtureBase64, fixtureBytes } from "../tests/fixtures/finance/index";

let pass = 0;
let fail = 0;
const out: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  ok ? pass++ : fail++;
  out.push(`${ok ? "PASS" : "FAIL"} · ${name}${detail ? ` — ${detail}` : ""}`);
};

const run = (f: string) => runFinancialPipeline({ base64: fixtureBase64(f), fileName: f });

function ui(r: Awaited<ReturnType<typeof run>>, file: string) {
  return buildUiAnalysis({
    documentId: `doc-${file}`,
    transactions: r.transactions,
    context: r.context!,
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

async function main() {
  /* 1. LEITURA COMPLETA -------------------------------------------------- */
  const simple = await run("simple.pdf");
  const uiSimple = ui(simple, "simple.pdf");
  check("documento íntegro: gate liberado", uiSimple.gate.allowed, uiSimple.gate.reason);
  check("documento íntegro: estado DOCUMENT_COMPLETE_READ", uiSimple.integrity.state === "DOCUMENT_COMPLETE_READ", uiSimple.integrity.state);
  check("documento íntegro: status COMPLETED", uiSimple.status === "COMPLETED", uiSimple.status);
  check("documento íntegro: proveniência PASS", uiSimple.integrity.provenance_status === "PASS");
  check("documento íntegro: 100% das páginas processadas", uiSimple.integrity.processed_pages === uiSimple.integrity.total_pages);

  const multi = await run("multipage.pdf");
  const uiMulti = ui(multi, "multipage.pdf");
  check("multipágina: 3 páginas lidas", uiMulti.integrity.total_pages === 3 && uiMulti.integrity.processed_pages === 3);
  check("multipágina: 15 registros com proveniência", uiMulti.integrity.extracted_transactions === 15 && uiMulti.integrity.provenance_status === "PASS", `${uiMulti.integrity.extracted_transactions}`);
  check("multipágina: gate liberado", uiMulti.gate.allowed, uiMulti.gate.reason);

  /* 2. LEITURA PARCIAL BLOQUEIA ----------------------------------------- */
  const partial = await run("partial-pages.pdf");
  check("página sem texto: status DOCUMENT_INCOMPLETE na ingestão", partial.ingestion.status === "DOCUMENT_INCOMPLETE", partial.ingestion.status);
  const uiPartial = ui(partial, "partial-pages.pdf");
  check("página sem texto: gate BLOQUEIA", !uiPartial.gate.allowed, uiPartial.gate.reason);
  check("página sem texto: status DOCUMENT_ANALYSIS_BLOCKED", uiPartial.status === "DOCUMENT_ANALYSIS_BLOCKED", uiPartial.status);
  check("página sem texto: nunca COMPLETED", uiPartial.status !== "COMPLETED");
  check("página sem texto: mensagem humana explícita", /não foi possível concluir a leitura/i.test(uiPartial.gate.message), uiPartial.gate.message.slice(0, 40));
  check("página sem texto: página não lida reportada", uiPartial.integrity.pages_without_text.length > 0, JSON.stringify(uiPartial.integrity.pages_without_text));

  const scanned = await run("scanned.pdf");
  check("PDF escaneado: OCR_REQUIRED", scanned.ingestion.status === "OCR_REQUIRED", scanned.ingestion.status);
  const scanIntegrity = validateDocumentIntegrity({
    ingestion: { status: scanned.ingestion.status, pageCount: scanned.ingestion.pageCount, pages: scanned.ingestion.pages, pagesWithoutText: scanned.ingestion.pagesWithoutText, warnings: [], format: scanned.ingestion.format },
    transactions: [],
    readReport: null,
    reconciliationReason: "INSUFFICIENT_DATA",
    ocrAvailable: false,
  });
  const scanGate = analysisGate(scanIntegrity);
  check("PDF escaneado: gate BLOQUEIA sem OCR", !scanGate.allowed && scanGate.reason === "OCR_REQUIRED", scanGate.reason);
  check("PDF escaneado: mensagem cita OCR", /OCR/i.test(scanGate.message));

  /* 3. RECONCILIAÇÃO DOS TOTAIS DECLARADOS ------------------------------ */
  const declaredOk = reconcileDeclaredTotals({
    income: { literal: "Salário", source_text: "", source_page: 1, occurrences: 1, value_cents: 850000 },
    expense: { literal: "Gastos", source_text: "", source_page: 1, occurrences: 1, value_cents: 523000 },
    balance: { literal: "Quanto sobrou", source_text: "", source_page: 1, occurrences: 1, value_cents: 327000 },
  });
  check("totais declarados: Salário - Gastos = Sobrou", declaredOk.status === "PASS", declaredOk.status);
  const declaredBad = reconcileDeclaredTotals({
    income: { literal: "Salário", source_text: "", source_page: 1, occurrences: 1, value_cents: 850000 },
    expense: { literal: "Gastos", source_text: "", source_page: 1, occurrences: 1, value_cents: 523000 },
    balance: { literal: "Quanto sobrou", source_text: "", source_page: 1, occurrences: 1, value_cents: 999900 },
  });
  check("totais declarados: divergência é FAIL", declaredBad.status === "FAIL", declaredBad.status);
  const badIntegrity = validateDocumentIntegrity({
    ingestion: { status: "EXTRACTED", pageCount: 1, pages: [{ pageNumber: 1, text: "x" }], pagesWithoutText: [], warnings: [], format: "PDF" },
    transactions: simple.transactions,
    readReport: null,
    reconciliationReason: "OK",
    declaredTotals: {
      income: { literal: "Salário", source_text: "", source_page: 1, occurrences: 1, value_cents: 850000 },
      expense: { literal: "Gastos", source_text: "", source_page: 1, occurrences: 1, value_cents: 523000 },
      balance: { literal: "Quanto sobrou", source_text: "", source_page: 1, occurrences: 1, value_cents: 999900 },
    },
  });
  check("divergência declarada bloqueia análise", !analysisGate(badIntegrity).allowed);

  /* 4. TERMINOLOGIA LITERAL --------------------------------------------- */
  for (const [file, income, expense] of [
    ["terminology-salario.pdf", /sal[aá]rio/i, /gastos/i],
    ["terminology-creditos.pdf", /cr[eé]ditos/i, /d[eé]bitos/i],
    ["terminology-entradas.pdf", /entradas/i, /sa[ií]das/i],
  ] as const) {
    const r = await run(file);
    const u = ui(r, file);
    const lit = detectLiteralTerminology(r.ingestion.pages);
    check(`terminologia ${file}: rótulo de receita literal`, income.test(u.terminologyProfile.income.term), u.terminologyProfile.income.term);
    check(`terminologia ${file}: rótulo de despesa literal`, expense.test(u.terminologyProfile.expense.term), u.terminologyProfile.expense.term);
    check(`terminologia ${file}: totalizador detectado no documento`, !!lit.income && !!lit.expense, `${lit.income?.literal} / ${lit.expense?.literal}`);
  }

  /* 5. OFX ESTRUTURADO -------------------------------------------------- */
  const ofxText = new TextDecoder().decode(fixtureBytes("extrato.ofx"));
  const ofx = parseOfx(ofxText, { documentId: "doc-ofx" });
  check("OFX: transações estruturadas extraídas", ofx.transactions.length >= 4, `${ofx.transactions.length}`);
  check("OFX: proveniência com FITID", ofx.transactions.every((t) => !!t.provenance.source_position && !!t.provenance.source_text));
  check("OFX: direção pelo sinal/TRNTYPE", ofx.transactions.some((t) => t.direction === "debit") && ofx.transactions.some((t) => t.direction === "credit"));
  check("OFX: valores em centavos inteiros", ofx.transactions.every((t) => Number.isInteger(t.amount_cents) && t.amount_cents > 0));
  const ofxPipeline = await run("extrato.ofx");
  const uiOfx = ui(ofxPipeline, "extrato.ofx");
  check("OFX: pipeline usa parser estruturado", ofxPipeline.ingestion.format === "OFX" && ofxPipeline.transactions.length === ofx.transactions.length);
  check("OFX: gate liberado", uiOfx.gate.allowed, uiOfx.gate.reason);

  /* 6. XLSX ESTRUTURADO ------------------------------------------------- */
  const xlsxBytes = fixtureBytes("extrato.xlsx");
  check("XLSX: formato detectado por assinatura", detectFinancialFormat(xlsxBytes, "planilha.bin") === "XLSX");
  const xlsx = parseXlsx(xlsxBytes, { documentId: "doc-xlsx" });
  check("XLSX: linhas da planilha extraídas", xlsx.transactions.length >= 3, `${xlsx.transactions.length}`);
  check("XLSX: proveniência com número de linha", xlsx.transactions.every((t) => !!t.provenance.source_position));
  check("XLSX: direção pela coluna tipo", xlsx.transactions.some((t) => t.direction === "debit") && xlsx.transactions.some((t) => t.direction === "credit"));
  const xlsxPipeline = await run("extrato.xlsx");
  const uiXlsx = ui(xlsxPipeline, "extrato.xlsx");
  check("XLSX: pipeline aceita planilha", xlsxPipeline.ingestion.format === "XLSX" && xlsxPipeline.transactions.length >= 3, `${xlsxPipeline.transactions.length}`);
  check("XLSX: gate liberado", uiXlsx.gate.allowed, uiXlsx.gate.reason);

  /* 7. MALFORMADOS NÃO PRODUZEM ANÁLISE -------------------------------- */
  for (const f of ["corrupt.pdf", "empty.pdf", "fake.pdf", "binary.bin"]) {
    const r = await ingestFinancialDocument({ bytes: fixtureBytes(f), fileName: f });
    const blocked = r.status !== "EXTRACTED" || (await run(f)).transactions.length === 0;
    check(`malformado ${f}: nunca gera transação`, blocked, r.status);
  }

  /* 8. LAYOUT DIFÍCIL --------------------------------------------------- */
  const layout = await run("multi-column.pdf");
  const uiLayout = ui(layout, "multi-column.pdf");
  check("layout difícil: confiança de layout reportada", typeof uiLayout.integrity.layout_confidence === "number");
  check("layout difícil: sem análise completa com baixa confiança",
    uiLayout.integrity.layout_confidence >= 0.75 ? uiLayout.gate.allowed : !uiLayout.gate.allowed,
    `${uiLayout.integrity.layout_confidence}`);

  console.log("\nNEXORA — DOCUMENT INTEGRITY GATE REPORT");
  console.log(out.join("\n"));
  console.log(`\nTOTAL: ${pass} PASS / ${fail} FAIL`);
  if (fail) process.exitCode = 1;
}

main();
