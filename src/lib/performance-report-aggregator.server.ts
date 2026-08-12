/**
 * NEXORA — PERFORMANCE REPORT AGGREGATOR.
 * 
 * Agrega métricas de múltiplos rastreios para gerar o relatório final de Fase 9.
 */
import { creationTraceSummary, getCreationTrace } from "./creation-performance-trace.server";

export async function aggregatePerformanceReports(traceIds: string[]) {
  const summaries = traceIds
    .map(id => creationTraceSummary(id))
    .filter(Boolean);
  
  if (summaries.length === 0) return { status: "no_data" };

  const avgMs = summaries.reduce((acc, s) => acc + (s?.totalMs || 0), 0) / summaries.length;
  
  return {
    count: summaries.length,
    averageDuration: `${(avgMs / 1000).toFixed(2)}s`,
    targets: {
      under20s: summaries.filter(s => (s?.totalMs || 0) < 20000).length,
      successRate: `${(summaries.length / traceIds.length * 100).toFixed(0)}%`
    },
    summaries
  };
}
