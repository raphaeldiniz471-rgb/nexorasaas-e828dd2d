/**
 * Orquestração determinística da análise financeira (DATA TRUTH -> BUSINESS LOGIC).
 * A IA só entra depois, e apenas para insights textuais.
 */
import { ingestFinancialDocument, decodeBase64 } from "./financial-ingestion.server";
import {
  normalizeTransactions,
  extractStatementInfo,
  buildFinancialContext,
  auditExtractionCompleteness,
  type FinancialTransaction,
} from "./financial-brain.server";
import {
  groupMerchants,
  detectRecurrence,
  renderInsight,
  validateFinancialPresentation,
  centsToBRL,
  daysBetween,
  type InsightContract,
  type PresentationIssue,
} from "./financial-semantics.server";
import {
  terminologyFromProfile,
  buildDocumentProfile,
  detectActionableRecurring,
  buildDistributionChart,
  type FinancialDocumentTerminology,
  type DocumentSemanticProfile,
  type ChartSlice,
  type ActionableRecurring,
} from "./financial-adaptive.server";
import {
  buildTerminologyProfile,
  buildTerminologyProfileFromText,
  buildTerminologyLabels,
  pluralizeTransactions,
  type TerminologyProfile,
  type TerminologyLabels,
  type TerminologyPage,
} from "./financial-terminology.server";
import {
  buildOpportunityModel,
  buildUnifiedInsights,
  renderUnifiedSuggestion,
  pluralTransactions,
  type OpportunityRecord,
  type UnifiedInsight,
} from "./financial-opportunity-engine.server";
import {
  applyLiteralTerminology,
  detectLiteralTerminology,
  buildDocumentReadReport,
  buildOutputTriad,
  type DocumentReadReport,
  type FinancialOutput,
} from "./financial-document-read.server";
import { parseOfx } from "./financial-ofx-parser.server";
import { parseXlsx } from "./financial-xlsx-parser.server";
import { canonicalToFinancial } from "./financial-canonical-adapter.server";
import {
  analysisGate,
  validateDocumentIntegrity,
  type AnalysisGateResult,
  type DocumentIntegrityReport,
} from "./financial-document-state.server";



export type FinanceUiAnalysis = {
  status: string;
  document_id: string | null;
  period: string;
  period_start: string | null;
  period_end: string | null;
  statement: ReturnType<typeof extractStatementInfo>;
  summary: {
    totalSpent: number;
    totalReceived: number;
    balance: number;
    txCount: number;
    unknownDirection: number;
    internalTransfersIn: number;
    internalTransfersOut: number;
    grossInflow: number;
    grossOutflow: number;
    refunds: number;
    fees: number;
    dailyAvg: number;
    weeklyAvg: number;
    monthlyAvg: number;
  };
  categories: { name: string; value: number; percentage: number }[];
  establishments: { name: string; total: number; count: number; avg: number }[];
  paymentMethods: { name: string; value: number; percentage: number }[];
  timeline: { date: string; amount: number }[];
  maioresCompras: { date: string; establishment: string; value: number; source_page: number | null; source_text: string | null }[];
  gastosRecorrentes: { name: string; value: number; frequency: string; occurrences: number; level: string }[];
  internalTransfers: { date: string; description: string; value: number; direction: string }[];
  insightContracts: InsightContract[];
  presentation: { valid: boolean; issues: PresentationIssue[] };
  transactions: FinancialTransaction[];
  reconciliation: { reconciled: boolean; reason: string; difference: number | null };
  anomalies: { type: string; message: string; tx_id?: string }[];
  warnings: string[];
  insights: { positives: string[]; negatives: string[]; suggestions: string[] };
  terminology: FinancialDocumentTerminology;
  terminologyProfile: TerminologyProfile;
  terminologyLabels: TerminologyLabels;
  semanticProfile: DocumentSemanticProfile;
  chart: ChartSlice[];
  opportunities: OpportunityRecord[];
  actionableRecurring: ActionableRecurring[];
  adaptiveInsights: UnifiedInsight[];
  documentRead: DocumentReadReport;
  integrity: DocumentIntegrityReport;
  gate: { allowed: boolean; reason: string; message: string };
  outputs: FinancialOutput[];
  pipelineVersion: string;

};


const r2 = (n: number) => Math.round(n * 100) / 100;
const toCents = (n: number) => Math.round(n * 100);

export async function runFinancialPipeline(input: { base64: string; fileName: string; mimeType?: string; documentId?: string | null }) {
  const bytes = decodeBase64(input.base64);
  const ingestion = await ingestFinancialDocument({ bytes, fileName: input.fileName, mimeType: input.mimeType });
  if (ingestion.status !== "EXTRACTED" && ingestion.status !== "DOCUMENT_INCOMPLETE") {
    return { ingestion, bytes, transactions: [] as FinancialTransaction[], context: null, layoutConfidence: 0, unparsedRows: [] as { page: number; text: string; reason: string }[] };
  }

  // MULTI-FORMAT: OFX e XLSX têm parsers estruturados próprios e convergem
  // para o mesmo modelo canônico antes de entrar no Financial Brain.
  let transactions: FinancialTransaction[];
  let layoutConfidence = 1;
  let unparsedRows: { page: number; text: string; reason: string }[] = [];
  if (ingestion.format === "OFX" || ingestion.format === "XLSX") {
    const canonical = ingestion.format === "OFX"
      ? parseOfx(ingestion.fullText, { documentId: input.documentId ?? null })
      : parseXlsx(bytes, { documentId: input.documentId ?? null });
    transactions = canonicalToFinancial(canonical.transactions, ingestion.checksum || input.fileName);
    layoutConfidence = canonical.layout_confidence;
    unparsedRows = canonical.unparsed_rows;
  } else {
    transactions = normalizeTransactions(ingestion.pages, { documentId: input.documentId ?? null, format: ingestion.format });
  }
  const statement = extractStatementInfo(ingestion.fullText, transactions);
  const context = buildFinancialContext({ statement, transactions, warnings: ingestion.warnings, source_references: [] });
  return { ingestion, bytes, transactions, context, layoutConfidence, unparsedRows };
}

export function buildUiAnalysis(args: {
  documentId: string | null;
  transactions: FinancialTransaction[];
  context: NonNullable<Awaited<ReturnType<typeof runFinancialPipeline>>["context"]>;
  status: string;
  documentText?: string;
  pages?: TerminologyPage[];
  totalPages?: number;
  pagesWithoutText?: number[];
  format?: string;
  layoutConfidence?: number;
  extraUnparsedRows?: { page: number; text: string; reason: string }[];
  ingestionStatus?: string;
}): FinanceUiAnalysis {
  // PROVENIÊNCIA: toda transação apresentada carrega o documento de origem.
  const txs = args.documentId
    ? args.transactions.map((t) => (t.source_document_id ? t : { ...t, source_document_id: args.documentId }))
    : args.transactions;
  const { context } = args;
  const m = context.metrics;
  // Movimentação real de despesa: transferências internas nunca entram nas métricas de gasto.
  const debits = txs.filter((t) => t.direction === "debit" && t.flow_type !== "INTERNAL_TRANSFER");

  const first = context.statement.period_start;
  const last = context.statement.period_end;
  const spanDays = first && last ? Math.max(1, daysBetween(first, last) + 1) : 1;

  const categories = Object.entries(m.category_totals)
    .map(([name, value]) => ({ name, value: r2(value), percentage: m.total_expenses ? r2((value / m.total_expenses) * 100) : 0 }))
    .sort((a, b) => b.value - a.value);

  const establishments = groupMerchants(txs).map((m) => ({ name: m.name, total: m.total, count: m.count, avg: m.avg }));

  const byMethod = new Map<string, number>();
  for (const t of debits) byMethod.set(t.method, (byMethod.get(t.method) ?? 0) + t.amount);
  const paymentMethods = [...byMethod.entries()]
    .map(([name, value]) => ({ name, value: r2(value), percentage: m.total_expenses ? r2((value / m.total_expenses) * 100) : 0 }))
    .sort((a, b) => b.value - a.value);

  const byDate = new Map<string, number>();
  for (const t of debits) byDate.set(t.date, (byDate.get(t.date) ?? 0) + t.amount);
  const timeline = [...byDate.entries()].map(([date, amount]) => ({ date, amount: r2(amount) })).sort((a, b) => a.date.localeCompare(b.date));

  const maioresCompras = debits
    .map((t) => ({ date: t.date, establishment: t.merchant ?? t.description, value: r2(t.amount), source_page: t.source_page, source_text: t.source_text }))
    .sort((a, b) => b.value - a.value).slice(0, 10);

  const totalExpensesCents = toCents(m.total_expenses);
  // ADAPTIVE TERMINOLOGY: o documento define a linguagem; a Nexora define a interpretação.
  const readPages: TerminologyPage[] = args.pages?.length
    ? args.pages
    : [{ pageNumber: 1, text: args.documentText ?? "" }];
  // O DOCUMENTO É SOBERANO: rótulo literal do arquivo ("Salário", "Gastos",
  // "Quanto sobrou") prevalece sobre a nomenclatura canônica da Nexora.
  const terminologyProfile = applyLiteralTerminology(
    args.pages?.length ? buildTerminologyProfile(args.pages) : buildTerminologyProfileFromText(args.documentText ?? ""),
    readPages,
  );
  const terminology = terminologyFromProfile(terminologyProfile);
  const terminologyLabels = buildTerminologyLabels(terminologyProfile);
  const rawDeclaredTotals = detectLiteralTerminology(readPages);
  // "Saldo final/anterior/atual" é saldo de conta, NÃO resultado do período:
  // ele alimenta a reconciliação, nunca o KPI de resultado.
  const declaredBalanceIsAccountBalance = /saldo\s*(final|inicial|anterior|atual|em conta|dispon)/i.test(
    rawDeclaredTotals.balance?.literal ?? "",
  );
  const declaredTotals: typeof rawDeclaredTotals = {
    ...rawDeclaredTotals,
    balance: declaredBalanceIsAccountBalance ? null : rawDeclaredTotals.balance,
  };
  const semanticProfile = buildDocumentProfile({
    documentText: args.documentText ?? "",
    pages: args.pages,
    statement: context.statement,
    transactions: txs,
  });
  const chart = buildDistributionChart(txs);
  // FONTE DE VERDADE ÚNICA: Opportunity Engine -> Insights & Sugestões e Oportunidades de economia.
  const opportunities = buildOpportunityModel(txs, totalExpensesCents);
  const actionableRecurring = detectActionableRecurring(txs, totalExpensesCents);
  const adaptiveInsights = buildUnifiedInsights(opportunities);
  // DOCUMENT_COMPLETE_READ: relatório explícito de leitura ponta a ponta.
  const extractionAudit = auditExtractionCompleteness(readPages, txs);
  const documentRead = buildDocumentReadReport({
    pages: readPages,
    totalPages: args.totalPages ?? readPages.length,
    transactions: txs,
    terminologyProfile,
    reconciliationReason: context.reconciliation.reason,
    periodStart: first,
    periodEnd: last,
    candidateRows: extractionAudit.candidate_rows,
    unparsedRows: [...extractionAudit.unparsed_rows, ...(args.extraUnparsedRows ?? [])],
    pagesWithoutText: args.pagesWithoutText,
  });
  // INTEGRITY VALIDATOR + ANALYSIS GATE: leitura parcial nunca vira análise completa.
  const integrity = validateDocumentIntegrity({
    ingestion: {
      status: (args.ingestionStatus ?? "EXTRACTED") as never,
      pageCount: args.totalPages ?? readPages.length,
      pages: readPages,
      pagesWithoutText: args.pagesWithoutText ?? [],
      warnings: context.warnings,
      format: (args.format ?? "PDF") as never,
    },
    transactions: txs,
    readReport: documentRead,
    reconciliationReason: context.reconciliation.reason,
    declaredTotals,
    layoutConfidence: args.layoutConfidence,
    ocrAvailable: false,
  });
  const gate: AnalysisGateResult = analysisGate(integrity);

  // FATO / OBSERVAÇÃO / OPORTUNIDADE — nunca converter fato em recomendação.
  const outputs = buildOutputTriad({ transactions: txs, opportunities, expenseTerm: terminologyProfile.expense.term });



  // "Gastos recorrentes" na UI = apenas recorrências acionáveis (essenciais ficam fora).
  const gastosRecorrentes = actionableRecurring.map((r) => ({
    name: r.name,
    value: r.value,
    frequency: r.frequency,
    occurrences: r.occurrences,
    level: r.level,
  }));


  const internalTransfers = txs
    .filter((t) => t.flow_type === "INTERNAL_TRANSFER")
    .map((t) => ({ date: t.date, description: t.description, value: t.amount, direction: t.direction }));

  const positives: string[] = [];
  const negatives: string[] = [];
  const suggestions: string[] = [];
  const insightContracts: InsightContract[] = [];

  const netContract: InsightContract = { type: "NET_RESULT", net_cents: toCents(m.net_result) };
  insightContracts.push(netContract);
  const netText = renderInsight(netContract);
  if (netText && m.net_result !== 0) (m.net_result > 0 ? positives : negatives).push(netText);

  const top = categories[0];
  if (top && top.percentage > 40) {
    const conc: InsightContract = {
      type: "CATEGORY_CONCENTRATION",
      category: top.name,
      base_amount_cents: toCents(top.value),
      total_expenses_cents: totalExpensesCents,
      share_percent: top.percentage,
    };
    insightContracts.push(conc);
    const t = renderInsight(conc);
    if (t) negatives.push(t);
  }

  // PROIBIDO: percentual arbitrário sobre o total bruto de uma categoria.
  // Toda sugestão vem do Opportunity Engine (transações classificadas + provenance).
  for (const i of adaptiveInsights) {
    if (i.confidence >= 0.65 && i.actionability !== "LOW") suggestions.push(renderUnifiedSuggestion(i));
    else negatives.push(`Observação: ${i.evidence}`);
  }
  for (const r of actionableRecurring.slice(0, 3)) {
    negatives.push(
      `${r.name}: ${r.occurrences === 1 ? "1 cobrança" : `${r.occurrences} cobranças`} ${r.frequency.toLowerCase()} de ${centsToBRL(Math.round(r.value * 100))}. Potencial de economia: não estimado.`,
    );
  }



  if (m.unknown_direction_count) negatives.push(`${pluralizeTransactions(terminologyProfile, m.unknown_direction_count)} sem direção comprovável — status NEEDS_REVIEW.`);
  for (const a of context.anomalies) negatives.push(a.message);
  if (context.reconciliation.reason === "RECONCILIATION_WARNING") {
    negatives.push(`RECONCILIATION_WARNING: diferença de ${centsToBRL(Math.abs(toCents(context.reconciliation.difference ?? 0)))} entre saldo declarado e calculado.`);
  }
  if (!positives.length) positives.push(`${pluralizeTransactions(terminologyProfile, txs.length)} com rastreabilidade até o documento.`);

  if (!suggestions.length) suggestions.push("Mantenha o padrão atual e revise as transações sem direção definida.");

  const ui: FinanceUiAnalysis = {
    status: gate.allowed ? args.status : "DOCUMENT_ANALYSIS_BLOCKED",
    document_id: args.documentId,
    period: first && last ? `${first} a ${last}` : "Período não identificado",
    period_start: first,
    period_end: last,
    statement: context.statement,
    summary: {
      // Os três indicadores principais reproduzem totalizadores declarados
      // pelo arquivo quando existem. O cálculo por transações continua sendo
      // auditado e divergências impedem o status COMPLETED.
      totalSpent: declaredTotals.expense?.value_cents !== null && declaredTotals.expense?.value_cents !== undefined
        ? declaredTotals.expense.value_cents / 100
        : m.total_expenses,
      totalReceived: declaredTotals.income?.value_cents !== null && declaredTotals.income?.value_cents !== undefined
        ? declaredTotals.income.value_cents / 100
        : m.total_income,
      balance: declaredTotals.balance?.value_cents !== null && declaredTotals.balance?.value_cents !== undefined
        ? declaredTotals.balance.value_cents / 100
        : m.net_result,
      txCount: m.transaction_count,
      unknownDirection: m.unknown_direction_count,
      internalTransfersIn: m.transfers_in,
      internalTransfersOut: m.transfers_out,
      grossInflow: m.gross_inflow,
      grossOutflow: m.gross_outflow,
      refunds: m.total_refunds,
      fees: m.total_fees,
      dailyAvg: r2(m.total_expenses / spanDays),
      weeklyAvg: r2((m.total_expenses / spanDays) * 7),
      monthlyAvg: r2((m.total_expenses / spanDays) * 30),
    },
    categories,
    establishments,
    paymentMethods,
    timeline,
    maioresCompras,
    gastosRecorrentes: gastosRecorrentes.slice(0, 9),
    internalTransfers,
    insightContracts,
    transactions: txs,
    reconciliation: context.reconciliation,
    anomalies: context.anomalies,
    warnings: context.warnings,
    insights: { positives, negatives, suggestions },
    terminology,
    terminologyProfile,
    terminologyLabels,
    semanticProfile,
    chart,
    opportunities,
    actionableRecurring,
    adaptiveInsights,
    documentRead,
    integrity: gate.integrity,
    gate: { allowed: gate.allowed, reason: gate.reason, message: gate.message },
    outputs,
    pipelineVersion: "FINANCIAL_INTEGRITY_V6",
    presentation: { valid: true, issues: [] },
  };

  ui.presentation = validateFinancialPresentation(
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
  if (!ui.presentation.valid) {
    ui.warnings = [...ui.warnings, ...ui.presentation.issues.map((i) => `PRESENTATION_${i.code}: ${i.message}`)];
    ui.status = "NEEDS_REVIEW";
  }
  // O bloqueio de integridade prevalece sobre qualquer outro status.
  if (!gate.allowed) ui.status = "DOCUMENT_ANALYSIS_BLOCKED";
  return ui;
}
