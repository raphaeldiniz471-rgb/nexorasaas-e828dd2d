/**
 * NEXORA — PERFORMANCE INTELLIGENCE (FASE 2)
 *
 * Motor de auditoria, medição e hardening de performance.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { enforceAuthority } from "./neural-governance.server";

export type PerformanceTrace = {
  requestId: string;
  startTime: number;
  steps: {
    name: string;
    duration: number;
    timestamp: number;
    metadata?: Record<string, any>;
  }[];
};

const traceStore = new Map<string, PerformanceTrace>();

/**
 * Inicia um rastreamento de performance para uma operação.
 */
export function startTrace(requestId: string): void {
  traceStore.set(requestId, {
    requestId,
    startTime: Date.now(),
    steps: []
  });
}

/**
 * Registra um passo no rastreamento.
 */
export function recordStep(requestId: string, name: string, metadata?: Record<string, any>): void {
  const trace = traceStore.get(requestId);
  if (!trace) return;

  const now = Date.now();
  const lastStepTime = trace.steps.length > 0 ? trace.steps[trace.steps.length - 1].timestamp : trace.startTime;
  
  trace.steps.push({
    name,
    duration: now - lastStepTime,
    timestamp: now,
    metadata
  });
}

/**
 * Finaliza e persiste o rastreamento.
 */
export async function endTrace(requestId: string): Promise<PerformanceTrace | null> {
  const trace = traceStore.get(requestId);
  if (!trace) return null;

  const totalDuration = Date.now() - trace.startTime;
  
  // Persiste no audit_logs como performance_trace
  await supabaseAdmin.from("audit_logs").insert({
    action: `performance_trace:${requestId}`,
    entity: "orchestrator_run",
    entity_id: requestId,
    after: {
      totalDuration,
      steps: trace.steps,
      completedAt: new Date().toISOString()
    } as any
  });

  traceStore.delete(requestId);
  return trace;
}

/**
 * Audit: Mede latência de um cérebro específico.
 */
export async function measureBrainLatency(brainId: string, operation: () => Promise<any>): Promise<{ result: any; latency: number }> {
  const start = Date.now();
  const result = await operation();
  const latency = Date.now() - start;
  
  // Log individual de latência do cérebro
  await supabaseAdmin.from("ai_gateway_calls").insert({
    brain: brainId,
    latency_ms: latency,
    status: "success",
    task_type: "latency_measurement",
    model: "internal_brain",
    provider: "nexora"
  } as any);

  return { result, latency };
}

/**
 * Hardening: Executa tarefas em paralelo se forem independentes.
 */
export async function parallelizeIfIndependent<T>(tasks: { id: string, fn: () => Promise<T>, dependencies?: string[] }[]): Promise<Map<string, T>> {
  enforceAuthority("nexora_orchestrator", "orchestration", "execute");
  
  const results = new Map<string, T>();
  const pending = new Set(tasks.map(t => t.id));
  const running = new Set<string>();

  while (pending.size > 0 || running.size > 0) {
    for (const task of tasks) {
      if (pending.has(task.id) && !running.has(task.id)) {
        const depsResolved = !task.dependencies || task.dependencies.every(d => results.has(d));
        if (depsResolved) {
          running.add(task.id);
          pending.delete(task.id);
          
          // Imediatamente inicia a task (sem await aqui para permitir paralelismo)
          (async () => {
             try {
               const res = await task.fn();
               results.set(task.id, res);
             } catch (e) {
               console.error(`[PERF_INTELLIGENCE] Task ${task.id} failed:`, e);
             } finally {
               running.delete(task.id);
             }
          })();
        }
      }
    }
    
    if (running.size > 0) {
      await new Promise(resolve => setTimeout(resolve, 10)); // Pequena espera para o loop
    } else if (pending.size > 0) {
      // Deadlock detectado ou erro nas dependências
      console.error("[PERF_INTELLIGENCE] Deadlock detected in parallel execution", Array.from(pending));
      break;
    }
  }

  return results;
}

/**
 * Report: Gera o relatório final da Fase 2.
 */
export async function generatePerformanceReport() {
  // Coleta dados reais do ai_gateway_calls e audit_logs
  const { data: calls } = await supabaseAdmin
    .from("ai_gateway_calls")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(1000);

  const stats = (calls || []).reduce((acc: any, curr: any) => {
    if (!curr.brain) return acc;
    if (!acc[curr.brain]) acc[curr.brain] = { latencies: [], count: 0 };
    acc[curr.brain].latencies.push(curr.latency_ms || 0);
    acc[curr.brain].count++;
    return acc;
  }, {});

  const report: Record<string, any> = {};
  for (const brain in stats) {
    const latencies = stats[brain].latencies.sort((a: number, b: number) => a - b);
    const count = stats[brain].count;
    report[brain] = {
      avg: latencies.reduce((a: number, b: number) => a + b, 0) / count,
      p50: latencies[Math.floor(count * 0.5)],
      p95: latencies[Math.floor(count * 0.95)],
      p99: latencies[Math.floor(count * 0.99)],
      count
    };
  }

  return report;
}
