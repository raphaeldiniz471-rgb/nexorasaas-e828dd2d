/**
 * NEXORA — CREATION PERFORMANCE TRACE.
 *
 * Instrumentação real do pipeline de criação (prompt → delivery).
 * Mede duração por etapa e contadores (AI calls, DB calls, cache, retries,
 * agentes pulados) para permitir comparação BEFORE vs AFTER sem métricas falsas.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type CreationStageRecord = {
  stage: string;
  engine: string;
  startTime: number;
  endTime: number;
  duration: number;
  dependencies: string[];
  status: "ok" | "failed" | "skipped";
  aiCalls: number;
  dbCalls: number;
  cacheHits: number;
  cacheMisses: number;
  retries: number;
  tokens?: number;
  notes?: string[];
};

export type CreationTrace = {
  traceId: string;
  intent: string;
  startedAt: number;
  finishedAt?: number;
  stages: CreationStageRecord[];
  skippedAgents: string[];
  counters: { aiCalls: number; dbCalls: number; cacheHits: number; cacheMisses: number; retries: number };
};

const traces = new Map<string, CreationTrace>();

export function startCreationTrace(traceId: string, intent: string): CreationTrace {
  const trace: CreationTrace = {
    traceId,
    intent,
    startedAt: Date.now(),
    stages: [],
    skippedAgents: [],
    counters: { aiCalls: 0, dbCalls: 0, cacheHits: 0, cacheMisses: 0, retries: 0 },
  };
  traces.set(traceId, trace);
  return trace;
}

/** Proxy para supabaseAdmin que instrumenta chamadas durante a criação. */
export function instrumentedDb(traceId: string) {
  return new Proxy(supabaseAdmin, {
    get(target, prop, receiver) {
      const val = Reflect.get(target, prop, receiver);
      if (prop === "from") {
        return (table: string) => {
          const queryBuilder = val.call(target, table);
          return new Proxy(queryBuilder, {
            get(qTarget, qProp, qReceiver) {
              const qVal = Reflect.get(qTarget, qProp, qReceiver);
              if (typeof qVal === "function" && ["select", "insert", "update", "delete", "upsert"].includes(qProp as string)) {
                countCreationEvent(traceId, "dbCalls");
                return qVal.bind(qTarget);
              }
              return qVal;
            },
          });
        };
      }
      return val;
    },
  });
}

export function getCreationTrace(traceId: string): CreationTrace | null {
  return traces.get(traceId) ?? null;
}

export function countCreationEvent(
  traceId: string,
  event: "aiCalls" | "dbCalls" | "cacheHits" | "cacheMisses" | "retries",
  amount = 1,
): void {
  const t = traces.get(traceId);
  if (!t) return;
  t.counters[event] += amount;
}

export function markAgentSkipped(traceId: string, agent: string): void {
  const t = traces.get(traceId);
  if (!t || t.skippedAgents.includes(agent)) return;
  t.skippedAgents.push(agent);
}

/** Executa uma etapa medindo tempo real. Nunca engole erro. */
export async function traceStage<T>(
  traceId: string,
  stage: string,
  opts: { engine?: string; dependencies?: string[] },
  fn: () => Promise<T> | T,
): Promise<T> {
  const t = traces.get(traceId);
  const startTime = Date.now();
  const before = t ? { ...t.counters } : null;
  try {
    const result = await fn();
    pushStage(t, stage, opts, startTime, "ok", before);
    return result;
  } catch (e) {
    pushStage(t, stage, opts, startTime, "failed", before, [(e as Error).message]);
    throw e;
  }
}

export function recordSkippedStage(traceId: string, stage: string, reason: string, data?: any): void {
  const t = traces.get(traceId);
  if (!t) return;
  const now = Date.now();
  t.stages.push({
    stage,
    engine: "skipped",
    startTime: now,
    endTime: now,
    duration: 0,
    dependencies: [],
    status: "skipped",
    aiCalls: 0,
    dbCalls: 0,
    cacheHits: 0,
    cacheMisses: 0,
    retries: 0,
    notes: [reason, data ? JSON.stringify(data) : ""].filter(Boolean),
  });
  markAgentSkipped(traceId, stage);
}


function pushStage(
  t: CreationTrace | undefined,
  stage: string,
  opts: { engine?: string; dependencies?: string[] },
  startTime: number,
  status: "ok" | "failed",
  before: CreationTrace["counters"] | null,
  notes?: string[],
) {
  if (!t) return;
  const endTime = Date.now();
  const d = (k: keyof CreationTrace["counters"]) => (before ? t.counters[k] - before[k] : 0);
  t.stages.push({
    stage,
    engine: opts.engine ?? "nexora",
    startTime,
    endTime,
    duration: endTime - startTime,
    dependencies: opts.dependencies ?? [],
    status,
    aiCalls: d("aiCalls"),
    dbCalls: d("dbCalls"),
    cacheHits: d("cacheHits"),
    cacheMisses: d("cacheMisses"),
    retries: d("retries"),
    ...(notes ? { notes } : {}),
  });
}

export function endCreationTrace(traceId: string): CreationTrace | null {
  const t = traces.get(traceId);
  if (!t) return null;
  t.finishedAt = Date.now();
  return t;
}

/** Visão textual: CREATION PERFORMANCE TRACE. */
export function renderCreationPerformanceTrace(traceId: string): string {
  const t = traces.get(traceId);
  if (!t) return "CREATION PERFORMANCE TRACE — trace não encontrado.";
  const total = (t.finishedAt ?? Date.now()) - t.startedAt;
  const rows = t.stages
    .slice()
    .sort((a, b) => b.duration - a.duration)
    .map((s) => `  ${s.status.padEnd(7)} ${String(s.duration).padStart(6)}ms  ${s.stage} (${s.engine})`);
  const c = t.counters;
  const hitRate = c.cacheHits + c.cacheMisses > 0
    ? Math.round((c.cacheHits / (c.cacheHits + c.cacheMisses)) * 100)
    : 0;
  return [
    `CREATION PERFORMANCE TRACE — ${t.traceId} (intent=${t.intent})`,
    `TOTAL: ${total}ms | stages=${t.stages.length} | skipped=${t.skippedAgents.length}`,
    `AI calls=${c.aiCalls} | DB calls=${c.dbCalls} | cache ${c.cacheHits}/${c.cacheHits + c.cacheMisses} (${hitRate}%) | retries=${c.retries}`,
    ...rows,
    t.skippedAgents.length ? `SKIPPED: ${t.skippedAgents.join(", ")}` : "SKIPPED: —",
  ].join("\n");
}

export function creationTraceSummary(traceId: string) {
  const t = traces.get(traceId);
  if (!t) return null;
  const c = t.counters;
  return {
    traceId: t.traceId,
    intent: t.intent,
    totalMs: (t.finishedAt ?? Date.now()) - t.startedAt,
    stages: t.stages.length,
    skippedAgents: t.skippedAgents.slice(),
    ...c,
    cacheHitRate: c.cacheHits + c.cacheMisses > 0 ? c.cacheHits / (c.cacheHits + c.cacheMisses) : 0,
  };
}
