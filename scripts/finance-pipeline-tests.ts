/**
 * NEXORA FINANCIAL INTELLIGENCE — testes reais do pipeline (sem mocks).
 * Uso: bun scripts/finance-pipeline-tests.ts
 */
import { readFileSync } from "node:fs";
import { runFinancialPipeline, buildUiAnalysis } from "../src/lib/financial-analysis.server";
import { detectFinancialFormat, ingestFinancialDocument } from "../src/lib/financial-ingestion.server";
import { reconcileStatement } from "../src/lib/financial-brain.server";

const DIR = process.env["FIN_FIXTURES"] ?? "/tmp/fin";
const b64 = (p: string) => Buffer.from(readFileSync(`${DIR}/${p}`)).toString("base64");

let pass = 0;
let fail = 0;
const results: string[] = [];
function check(name: string, ok: boolean, detail = "") {
  (ok ? pass++ : fail++);
  results.push(`${ok ? "PASS" : "FAIL"} · ${name}${detail ? ` — ${detail}` : ""}`);
}

async function run(file: string) {
  return runFinancialPipeline({ base64: b64(file), fileName: file });
}

async function main() {
  // Teste 1 — PDF real
  const t1 = await run("extrato.pdf");
  check("T1 PDF real: status EXTRACTED", t1.ingestion.status === "EXTRACTED", t1.ingestion.status);
  check("T1 PDF real: >=3 transações", t1.transactions.length >= 3, `${t1.transactions.length}`);
  check("T1 PDF real: formato PDF", t1.ingestion.format === "PDF");

  // Teste 2 — Anti falso positivo
  const t2 = await run("nodata.pdf");
  check("T2 anti-falso-positivo: 0 transações", t2.transactions.length === 0, `${t2.transactions.length}`);

  // Teste 3 — PDF escaneado
  const t3 = await run("scanned.pdf");
  check("T3 PDF escaneado: OCR_REQUIRED", t3.ingestion.status === "OCR_REQUIRED", t3.ingestion.status);
  check("T3 PDF escaneado: nenhuma transação", t3.transactions.length === 0);

  // Teste 4 — Regressão CSV/TSV/OFX/TXT
  for (const [f, min] of [["extrato.csv", 2], ["extrato.tsv", 2], ["extrato.ofx", 2], ["extrato.txt", 2]] as const) {
    const r = await run(f);
    check(`T4 regressão ${f}`, r.transactions.length >= min, `${r.transactions.length} txs / ${r.ingestion.format}`);
  }

  // Teste 5 — Financial Brain
  const ctx = t1.context!;
  const m = ctx.metrics;
  const debitos = t1.transactions.filter((t) => t.direction === "debit" && t.flow_type !== "INTERNAL_TRANSFER");
  const somaDebitos = Math.round(debitos.reduce((s, t) => s + t.amount, 0) * 100) / 100;
  check("T5 métricas determinísticas (transferência interna fora do resultado)", m.total_expenses === somaDebitos, `${m.total_expenses} vs ${somaDebitos}`);
  check("T5 classificação de direção", t1.transactions.some((t) => t.direction === "credit") && debitos.length > 0);
  const rec = reconcileStatement(ctx.statement, m);
  check("T5 reconciliação executada", ["OK", "RECONCILIATION_WARNING", "INSUFFICIENT_DATA"].includes(rec.reason), rec.reason);
  check("T5 anomalias calculadas", Array.isArray(ctx.anomalies));

  // Teste 6 — Proveniência
  const provOk = t1.transactions.every((t) => t.source_page !== null && !!t.source_text);
  check("T6 proveniência (página + trecho)", provOk);

  // Teste 7 — Anti-hallucination
  const ui = buildUiAnalysis({ documentId: "doc-test", transactions: t1.transactions, context: ctx, status: "COMPLETED" });
  const raw = t1.ingestion.fullText;
  const fmt = (n: number) => [
    n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    n.toFixed(2),
    n.toFixed(2).replace(".", ","),
  ];
  const invented = ui.transactions.filter((t) => !fmt(t.amount).some((v) => raw.includes(v)));
  check("T7 nenhum valor inventado", invented.length === 0, `${invented.length} suspeitos`);
  check("T7 período vem do documento", ui.period !== "Período não identificado", ui.period);
  check("T7 doc_id propagado", ui.document_id === "doc-test");

  // Detecção de formato por assinatura, não extensão
  const pdfBytes = new Uint8Array(readFileSync(`${DIR}/extrato.pdf`));
  check("MIME/assinatura: PDF detectado com extensão errada", detectFinancialFormat(pdfBytes, "extrato.csv") === "PDF");
  const empty = await ingestFinancialDocument({ bytes: new Uint8Array(), fileName: "x.pdf" });
  check("Validação: arquivo vazio rejeitado", empty.status === "INVALID_FILE");

  console.log("\nNEXORA FINANCIAL INTELLIGENCE — TEST REPORT");
  console.log(results.join("\n"));
  console.log(`\nTOTAL: ${pass} PASS / ${fail} FAIL`);
  if (fail > 0) process.exitCode = 1;
}

main();
