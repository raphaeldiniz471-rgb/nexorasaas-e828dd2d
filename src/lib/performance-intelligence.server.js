/**
 * NEXORA — PERFORMANCE INTELLIGENCE (FASE 2)
 *
 * Motor de auditoria, medição e hardening de performance.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { enforceAuthority } from "./neural-governance.server";
const traceStore = new Map();
/**
 * Inicia um rastreamento de performance para uma operação.
 */
export function startTrace(requestId) {
    traceStore.set(requestId, {
        requestId,
        startTime: Date.now(),
        steps: []
    });
}
/**
 * Registra um passo no rastreamento.
 */
export function recordStep(requestId, name, metadata) {
    // Safe step recording - never blocks the caller
    const trace = traceStore.get(requestId);
    if (!trace)
        return;
    const now = Date.now();
    const lastStepTime = trace.steps.length > 0 ? trace.steps[trace.steps.length - 1].timestamp : trace.startTime;
    trace.steps.push({
        name,
        duration: now - lastStepTime,
        timestamp: now,
        metadata
    });
    // Non-blocking log for traceability
    if (process.env.NODE_ENV === 'development') {
        console.log(`[TRACE:${requestId}] ${name} (+${now - lastStepTime}ms)`);
    }
}
/**
 * Finaliza e persiste o rastreamento.
 */
export async function endTrace(requestId) {
    const trace = traceStore.get(requestId);
    if (!trace)
        return null;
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
        }
    });
    traceStore.delete(requestId);
    return trace;
}
/**
 * Audit: Mede latência de um cérebro específico.
 */
export async function measureBrainLatency(brainId, operation) {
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
    });
    return { result, latency };
}
/**
 * Hardening: Executa tarefas em paralelo se forem independentes.
 */
export async function parallelizeIfIndependent(tasks) {
    enforceAuthority("nexora_orchestrator", "orchestration", "execute");
    const results = new Map();
    const pending = new Set(tasks.map(t => t.id));
    const running = new Set();
    while (pending.size > 0 || running.size > 0) {
        const readyToRun = tasks.filter(task => pending.has(task.id) &&
            (!task.dependencies || task.dependencies.every(d => results.has(d))));
        if (readyToRun.length > 0) {
            await Promise.all(readyToRun.map(async (task) => {
                pending.delete(task.id);
                running.add(task.id);
                try {
                    const res = await task.fn();
                    results.set(task.id, res);
                }
                catch (e) {
                    console.error(`[PERF_INTELLIGENCE] Task ${task.id} failed:`, e);
                }
                finally {
                    running.delete(task.id);
                }
            }));
            continue;
        }
        if (running.size > 0) {
            await new Promise(resolve => setTimeout(resolve, 10));
        }
        else if (pending.size > 0) {
            console.error("[PERF_INTELLIGENCE] Deadlock detected", Array.from(pending));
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
    const stats = (calls || []).reduce((acc, curr) => {
        if (!curr.brain)
            return acc;
        if (!acc[curr.brain])
            acc[curr.brain] = { latencies: [], count: 0 };
        acc[curr.brain].latencies.push(curr.latency_ms || 0);
        acc[curr.brain].count++;
        return acc;
    }, {});
    const report = {};
    for (const brain in stats) {
        const latencies = stats[brain].latencies.sort((a, b) => a - b);
        const count = stats[brain].count;
        report[brain] = {
            avg: latencies.reduce((a, b) => a + b, 0) / count,
            p50: latencies[Math.floor(count * 0.5)],
            p95: latencies[Math.floor(count * 0.95)],
            p99: latencies[Math.floor(count * 0.99)],
            count
        };
    }
    return report;
}
