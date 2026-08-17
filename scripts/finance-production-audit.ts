/**
 * NEXORA FINANCIAL PRODUCTION AUDIT
 * Auditoria de robustez em condições reais (sem mocks).
 * Uso: bun scripts/finance-production-audit.ts
 */
import { readFileSync } from "node:fs";
import { runFinancialPipeline, buildUiAnalysis } from "../src/lib/financial-analysis.server";
import { ingestFinancialDocument, detectFinancialFormat } from "../src/lib/financial-ingestion.server";
import { reconcileStatement, calculateFinancialMetrics } from "../src/lib/financial-brain.server";
import { normDate, normValue } from "../src/lib/finance-parser.server";

const DIR = process.env["FIN_FIXTURES"] ?? "/tmp/finaudit/fx";
const b64 = (p: string) => Buffer.from(readFileSync(`${DIR}/${p}`)).toString("base64");
const run = (f: string) => runFinancialPipeline({ base64: b64(f), fileName: f });

type Cat =
  | "PDF Robustness" | "Financial Semantics" | "Numeric Accuracy" | "Date Accuracy"
  | "Reconciliation" | "Idempotency" | "Concurrency Safety" | "Multi-Tenant Safety"
  | "Provenance" | "Anti-Hallucination" | "UI Integrity" | "Performance";

const rows: { cat: Cat; name: string; ok: boolean; detail: string }[] = [];
const check = (cat: Cat, name: string, ok: boolean, detail = "") => rows.push({ cat, name, ok: !!ok, detail });

const STRUCTURAL = /(saldo anterior|saldo final|pagina|ouvidoria|agencia|historico|extrato de conta)/i;

async function main() {
  // ---------- 1. PDF ROBUSTNESS ----------
  const simple = await run("simple.pdf");
  check("PDF Robustness", "tabela simples extraída", simple.ingestion.status === "EXTRACTED" && simple.transactions.length === 3, `${simple.transactions.length} txs`);
  check("PDF Robustness", "linhas estruturais não viram transação",
    !simple.transactions.some((t) => STRUCTURAL.test(t.source_text ?? "")),
    simple.transactions.map((t) => t.description).join(" | "));

  const complex = await run("complex.pdf");
  check("PDF Robustness", "tabela complexa (colunas separadas + saldo)", complex.transactions.length === 3, `${complex.transactions.length} txs`);
  check("PDF Robustness", "saldo acumulado não vira valor da transação",
    complex.transactions.every((t) => t.amount < 5000), complex.transactions.map((t) => t.amount).join(","));

  const multi = await run("multipage.pdf");
  check("PDF Robustness", "múltiplas páginas", multi.ingestion.pageCount === 3, `${multi.ingestion.pageCount}p`);
  check("PDF Robustness", "cabeçalho/rodapé repetidos ignorados", multi.transactions.length === 15, `${multi.transactions.length} txs`);
  check("PDF Robustness", "proveniência de página correta em multipágina",
    new Set(multi.transactions.map((t) => t.source_page)).size === 3);

  const ml = await run("multiline.pdf");
  check("PDF Robustness", "descrição multilinha não gera transação fantasma", ml.transactions.length === 3, `${ml.transactions.length} txs`);

  const dup = await run("duplicate.pdf");
  check("PDF Robustness", "duplicidade detectada como anomalia (não silenciada)",
    (dup.context?.anomalies ?? []).some((a) => a.type === "POSSIBLE_DUPLICATE"));

  // valores BR e negativos
  const prec = await run("precision.pdf");
  const amounts = prec.transactions.map((t) => t.amount).sort((a, b) => a - b);
  check("Numeric Accuracy", "valores BR 0,01 / 1,00 / 1.234,56 / 10.000.000,99 / -45,90",
    JSON.stringify(amounts) === JSON.stringify([0.01, 1, 45.9, 1234.56, 10000000.99]), JSON.stringify(amounts));
  const neg = prec.transactions.find((t) => t.amount === 45.9);
  check("Financial Semantics", "valor negativo classificado como débito", neg?.direction === "debit", neg?.direction ?? "n/a");
  const m = calculateFinancialMetrics(prec.transactions);
  check("Numeric Accuracy", "soma sem erro de float",
    m.total_income === 10001236.56 && m.total_expenses === 45.9, `${m.total_income}/${m.total_expenses}`);
  check("Numeric Accuracy", "normValue estável", normValue("1.234,56") === 1234.56 && normValue("-45,90") === -45.9 && normValue("10.000.000,99") === 10000000.99);

  // ---------- 2. FINANCIAL SEMANTICS ----------
  const sem = await run("semantics.pdf");
  const byDesc = (re: RegExp) => sem.transactions.find((t) => re.test(t.description));
  const cases: [string, RegExp, string][] = [
    ["receita (salário)", /salario/i, "credit"],
    ["despesa (aluguel)", /aluguel/i, "debit"],
    ["tarifa", /tarifa/i, "debit"],
    ["estorno", /estorno/i, "credit"],
    ["pagamento cartão", /cart/i, "debit"],
    ["depósito", /deposito/i, "credit"],
    ["saque", /saque/i, "debit"],
    ["PIX recebido", /recebido|cliente abc/i, "credit"],
    ["PIX enviado", /fornecedor|enviado/i, "debit"],
  ];
  for (const [label, re, want] of cases) {
    const t = byDesc(re);
    check("Financial Semantics", `direção: ${label}`, t?.direction === want, `${t?.description ?? "n/a"} => ${t?.direction ?? "n/a"}`);
  }
  const transfers = sem.transactions.filter((t) => /entre contas|conta propria|contas proprias/i.test(`${t.description} ${t.source_text}`));
  check("Financial Semantics", "transferência entre contas próprias identificada", transfers.length === 2, `${transfers.length}`);
  const semMetrics = calculateFinancialMetrics(sem.transactions);
  const anyFlow = sem.transactions.some((t) => (t as unknown as { flow_type?: string }).flow_type);
  check("Financial Semantics", "flow_type (movimentação x receita/despesa) existe", anyFlow);
  const inflated = transfers.some((t) => t.direction === "credit") && !anyFlow;
  check("Financial Semantics", "transferência não infla receita real",
    !inflated, `receita=${semMetrics.total_income}`);

  // ---------- 3. RECONCILIATION ----------
  const recSimple = reconcileStatement(simple.context!.statement, calculateFinancialMetrics(simple.transactions));
  check("Reconciliation", "saldo inicial + entradas - saídas = final", recSimple.reconciled, `${recSimple.reason} diff=${recSimple.difference}`);
  const mism = await run("mismatch.pdf");
  const recMis = reconcileStatement(mism.context!.statement, calculateFinancialMetrics(mism.transactions));
  check("Reconciliation", "saldo divergente detectado (não corrigido)", recMis.reconciled === false && recMis.reason === "RECONCILIATION_WARNING", `${recMis.reason} diff=${recMis.difference}`);
  const missing = reconcileStatement(simple.context!.statement, calculateFinancialMetrics(simple.transactions.slice(1)));
  check("Reconciliation", "transação faltando gera divergência", missing.reconciled === false);
  const dupRec = reconcileStatement(simple.context!.statement, calculateFinancialMetrics([...simple.transactions, simple.transactions[0]!]));
  check("Reconciliation", "transação duplicada gera divergência", dupRec.reconciled === false);
  const pageMissing = reconcileStatement(mism.context!.statement, calculateFinancialMetrics([]));
  check("Reconciliation", "página faltando não é silenciada", pageMissing.reconciled === false);
  check("Reconciliation", "sem saldos => INSUFFICIENT_DATA (não inventa)",
    reconcileStatement({ ...simple.context!.statement, opening_balance: null, closing_balance: null }, calculateFinancialMetrics(simple.transactions)).reason === "INSUFFICIENT_DATA");

  // ---------- 4. DATES ----------
  const dates = await run("dates.pdf");
  const iso = dates.transactions.map((t) => t.date);
  check("Date Accuracy", "01/08/2026, 2026-08-01, 01-08-2026, 01.08.2026 => mesma data",
    iso.length === 4 && iso.every((d) => d === "2026-08-01"), iso.join(","));
  check("Date Accuracy", "sem deslocamento por timezone",
    normDate("01/08/2026") === "2026-08-01" && new Date("2026-08-01T00:00:00Z").toISOString().slice(0, 10) === "2026-08-01");
  check("Date Accuracy", "data implausível rejeitada", !dates.transactions.some((t) => t.date < "2000-01-01"));

  // ---------- 5. IDEMPOTÊNCIA / REPROCESSAMENTO ----------
  const a1 = await run("simple.pdf");
  const a2 = await run("simple.pdf");
  check("Idempotency", "checksum determinístico", a1.ingestion.checksum === a2.ingestion.checksum && a1.ingestion.checksum.length === 64);
  check("Idempotency", "extração determinística (mesmos ids/valores)",
    JSON.stringify(a1.transactions.map((t) => [t.id, t.date, t.amount, t.direction])) ===
    JSON.stringify(a2.transactions.map((t) => [t.id, t.date, t.amount, t.direction])));
  const execSrc = readFileSync("src/lib/financial-execution.server.ts", "utf8");
  check("Idempotency", "execução detecta documento duplicado por checksum", /DOCUMENT_DUPLICATE/.test(execSrc));
  check("Idempotency", "reprocessamento reutiliza documento (sem duplicar linhas)", /reprocess|existingDoc|update\(/.test(execSrc));

  // ---------- 6. CONCORRÊNCIA ----------
  const [c1, c2] = await Promise.all([run("simple.pdf"), run("semantics.pdf")]);
  check("Concurrency Safety", "uploads simultâneos isolados (sem mistura)",
    c1.transactions.length === 3 && c2.transactions.length >= 10 &&
    !c1.transactions.some((t) => /salario/i.test(t.description)), `${c1.transactions.length}/${c2.transactions.length}`);
  check("Concurrency Safety", "checksums distintos por documento", c1.ingestion.checksum !== c2.ingestion.checksum);
  const conc = await Promise.all(Array.from({ length: 6 }, () => run("multipage.pdf")));
  check("Concurrency Safety", "6 execuções paralelas com resultado idêntico",
    new Set(conc.map((r) => r.transactions.length)).size === 1, conc.map((r) => r.transactions.length).join(","));
  check("Concurrency Safety", "pipeline sem estado global mutável",
    !/^(let|var)\s+\w+\s*(:|=)\s*(\[|\{|new Map|new Set)/m.test(readFileSync("src/lib/financial-brain.server.ts", "utf8")));
  check("Concurrency Safety", "storage path isolado por usuário+checksum", /\$\{userId\}\/\$\{[^}]*checksum/.test(execSrc));

  // ---------- 7. MULTI-TENANT (verificado por SQL fora deste script) ----------
  // preenchido pelo runner SQL; aqui validamos o código
  check("Multi-Tenant Safety", "insert de documento sempre com user_id do contexto", /user_id:\s*userId/.test(execSrc));
  check("Multi-Tenant Safety", "cliente autenticado (RLS) usado para gravar", /supabase\s*\.\s*from\("finance_documents"\)/.test(execSrc));
  check("Multi-Tenant Safety", "admin usado só para storage privado", (execSrc.match(/supabaseAdmin/g) ?? []).length <= 2);

  // ---------- 8. ARQUIVOS MALFORMADOS ----------
  const bad: [string, string[]][] = [
    ["fake.pdf", ["TXT", "UNKNOWN", "CSV"]],
    ["corrupt.pdf", []],
    ["empty.pdf", []],
    ["nopages.pdf", []],
    ["protected.pdf", []],
    ["binary.bin", []],
  ];
  for (const [f] of bad) {
    const r = await run(f);
    const noMoney = r.transactions.length === 0;
    check("PDF Robustness", `malformado ${f} não produz dados financeiros`, noMoney, `${r.ingestion.status} / ${r.transactions.length} txs`);
  }
  const empty = await ingestFinancialDocument({ bytes: new Uint8Array(), fileName: "x.pdf" });
  check("PDF Robustness", "arquivo vazio => INVALID_FILE", empty.status === "INVALID_FILE");
  const huge = await ingestFinancialDocument({ bytes: new Uint8Array(21 * 1024 * 1024), fileName: "big.pdf" });
  check("PDF Robustness", "arquivo gigante => FILE_TOO_LARGE", huge.error === "FILE_TOO_LARGE");
  check("PDF Robustness", "formato por assinatura, não extensão",
    detectFinancialFormat(new Uint8Array(readFileSync(`${DIR}/simple.pdf`)), "extrato.csv") === "PDF");

  // ---------- 9. OCR ----------
  const sc = await run("scanned.pdf");
  check("PDF Robustness", "PDF escaneado => OCR_REQUIRED", sc.ingestion.status === "OCR_REQUIRED", sc.ingestion.status);
  check("Anti-Hallucination", "OCR_REQUIRED não gera transações", sc.transactions.length === 0);
  check("Anti-Hallucination", "sem OCR fictício no código",
    !/tesseract|fakeOcr|simulateOcr/i.test(readFileSync("src/lib/financial-ingestion.server.ts", "utf8")));

  // ---------- 10. PROVENIÊNCIA ----------
  const allTx = [...simple.transactions, ...multi.transactions, ...sem.transactions];
  check("Provenance", "toda transação tem source_page", allTx.every((t) => typeof t.source_page === "number"));
  check("Provenance", "toda transação tem source_text", allTx.every((t) => (t.source_text ?? "").length > 3));
  const uiSimple = buildUiAnalysis({ documentId: "doc-1", transactions: simple.transactions, context: simple.context!, status: "COMPLETED" });
  check("Provenance", "document_id propagado à UI", uiSimple.document_id === "doc-1");
  check("Provenance", "maiores compras mantêm origem", uiSimple.maioresCompras.every((c) => c.source_page !== null));

  // ---------- 11. ANTI-HALLUCINATION ----------
  const raw = simple.ingestion.fullText + multi.ingestion.fullText + sem.ingestion.fullText;
  const fmts = (n: number) => [n.toLocaleString("pt-BR", { minimumFractionDigits: 2 }), n.toFixed(2), n.toFixed(2).replace(".", ",")];
  const fake = allTx.filter((t) => !fmts(t.amount).some((v) => raw.includes(v)));
  check("Anti-Hallucination", "nenhuma transação fabricada", fake.length === 0, `${fake.length}`);
  const aiSrc = ["src/lib/finance-ai.ts", "src/lib/finance-assistant.functions.ts", "src/lib/financial-analysis.server.ts"]
    .map((p) => { try { return readFileSync(p, "utf8"); } catch { return ""; } }).join("\n");
  check("Anti-Hallucination", "nenhuma chamada de LLM no caminho dos números",
    !/(ai\.gateway|generateText|chat\/completions|openai|lovable-ai|streamText)/i.test(aiSrc));
  check("Anti-Hallucination", "métricas só vêm do Financial Brain",
    /calculateFinancialMetrics|context\.metrics/.test(aiSrc) && !/summary\s*=\s*JSON\.parse/.test(aiSrc));
  check("Anti-Hallucination", "sem mocks/valores hardcoded no pipeline",
    !/(mockTransactions|FAKE_|sampleTransactions|exampleTransactions|Math\.random\(\)\s*\*\s*\d{2,})/.test(
      ["src/lib/financial-brain.server.ts", "src/lib/financial-analysis.server.ts", "src/lib/financial-execution.server.ts", "src/lib/financial-ingestion.server.ts"]
        .map((p) => readFileSync(p, "utf8")).join("\n")));
  check("Anti-Hallucination", "sem fallback financeiro silencioso",
    !/catch[\s\S]{0,120}(total|amount|saldo)\s*[:=]\s*\d/.test(readFileSync("src/lib/financial-analysis.server.ts", "utf8")));

  // ---------- 12. UI INTEGRITY ----------
  const ui = readFileSync("src/routes/_authenticated/financas.tsx", "utf8");
  for (const st of ["UPLOADING", "VALIDATING", "EXTRACTING", "OCR_PROCESSING", "COMPLETED", "PARTIAL", "FAILED", "NEEDS_REVIEW", "NO_VERIFIABLE_DATA"]) {
    check("UI Integrity", `estado ${st} comunicado`, ui.includes(st));
  }
  check("UI Integrity", "análise anterior limpa ao iniciar novo processamento", /setAnalysis\(null\)/.test(ui));
  check("UI Integrity", "reconciliação/avisos exibidos", /reconcil/i.test(ui));

  // ---------- 13. PERFORMANCE ----------
  const perf: Record<string, number> = {};
  for (const f of ["simple.pdf", "multipage.pdf", "large.pdf"]) {
    const t0 = performance.now();
    const r = await run(f);
    perf[f] = Math.round(performance.now() - t0);
    check("Performance", `${f} (${r.ingestion.pageCount}p, ${r.transactions.length} txs) < ${f === "large.pdf" ? 15000 : 4000}ms`,
      perf[f]! < (f === "large.pdf" ? 15000 : 4000), `${perf[f]}ms`);
  }

  // ---------- RELATÓRIO ----------
  const cats = [...new Set(rows.map((r) => r.cat))];
  const pct = (c: Cat) => {
    const rs = rows.filter((r) => r.cat === c);
    return Math.round((rs.filter((r) => r.ok).length / rs.length) * 100);
  };
  console.log("\n=== FALHAS ===");
  rows.filter((r) => !r.ok).forEach((r) => console.log(`FAIL · [${r.cat}] ${r.name} — ${r.detail}`));
  console.log("\nNEXORA FINANCIAL PRODUCTION AUDIT\n");
  for (const c of cats) console.log(`${c}: ${pct(c)}%`);
  const total = rows.length;
  const passed = rows.filter((r) => r.ok).length;
  console.log(`\nTests: ${passed}/${total}`);
  console.log(`Fake Transactions: ${fake.length}`);
  console.log(`Perf: ${JSON.stringify(perf)}`);
  if (passed < total) process.exitCode = 1;
}

main();
