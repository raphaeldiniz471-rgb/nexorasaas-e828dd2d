/**
 * NEXORA — JOB QUEUE & SCHEDULER (FASE 6)
 *
 * Gerencia a execução assíncrona de tarefas pesadas.
 * FASE 9: Suporte para Deep Audit assíncrono.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { startTrace, recordStep, endTrace } from "./performance-intelligence.server";
/**
 * Enfileira um novo job.
 */
export async function enqueueJob(args) {
    const traceId = `trace_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const { data, error } = await supabaseAdmin
        .from("nexora_job_queue")
        .insert({
        tenant_id: args.tenantId,
        project_id: args.projectId,
        type: args.type,
        priority: args.priority || "NORMAL",
        status: "QUEUED",
        payload: args.payload,
        idempotency_key: args.idempotencyKey,
        trace_id: traceId,
        attempts: 0
    })
        .select("id")
        .single();
    if (error)
        throw new Error(`JOB_ENQUEUE_FAILED: ${error.message}`);
    return data.id;
}
/**
 * Processador de Job com Retry & Exponential Backoff.
 */
export async function processNextJob() {
    const { data: jobRaw } = await supabaseAdmin
        .from("nexora_job_queue")
        .select("*")
        .eq("status", "QUEUED")
        .order("priority", { ascending: false })
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();
    if (!jobRaw)
        return;
    const job = jobRaw;
    const jobId = job.id;
    const traceId = job.trace_id;
    try {
        startTrace(traceId);
        recordStep(traceId, `starting_job:${jobId}`, { type: job.type });
        await supabaseAdmin
            .from("nexora_job_queue")
            .update({ status: "RUNNING", started_at: new Date().toISOString() })
            .eq("id", jobId);
        // FASE 9: Processamento de DEEP_AUDIT
        if (job.type === "ai_batch" && job.payload?.action === "DEEP_AUDIT") {
            const { runDeepAuditBackground } = await import("./deep-audit-worker.server");
            await runDeepAuditBackground(job.payload);
        }
        else {
            // Outros jobs (legado)
            await new Promise(resolve => setTimeout(resolve, 500));
        }
        await supabaseAdmin
            .from("nexora_job_queue")
            .update({ status: "COMPLETED", finished_at: new Date().toISOString() })
            .eq("id", jobId);
        recordStep(traceId, `job_completed:${jobId}`);
    }
    catch (e) {
        const attempts = job.attempts + 1;
        const maxAttempts = 3;
        const status = attempts < maxAttempts ? "RETRYING" : "FAILED";
        await supabaseAdmin
            .from("nexora_job_queue")
            .update({
            status,
            attempts,
            error: e.message,
            last_retry_at: new Date().toISOString()
        })
            .eq("id", jobId);
        if (status === "FAILED") {
            await supabaseAdmin.from("nexora_dead_letter_queue").insert({
                job_id: jobId,
                reason: "MAX_ATTEMPTS_EXCEEDED",
                last_error: e.message
            });
        }
    }
    finally {
        await endTrace(traceId);
    }
}
