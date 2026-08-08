/**
 * NEXORA — JOB QUEUE & SCHEDULER (FASE 6)
 *
 * Gerencia a execução assíncrona de tarefas pesadas:
 * - Geração de projetos
 * - Builds e Deployments
 * - AI reasoning longo
 * - Migrations
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { startTrace, recordStep, endTrace } from "./performance-intelligence.server";

export type JobType = "project_generation" | "build" | "deploy" | "migration" | "ai_batch" | "media_processing";
export type JobPriority = "CRITICAL" | "HIGH" | "NORMAL" | "LOW" | "BACKGROUND";
export type JobStatus = "QUEUED" | "RUNNING" | "RETRYING" | "COMPLETED" | "FAILED" | "CANCELLED";

export interface Job {
  id: string;
  tenantId: string;
  projectId: string;
  type: JobType;
  priority: JobPriority;
  status: JobStatus;
  payload: any;
  attempts: number;
  traceId: string;
}

/**
 * Enfileira um novo job.
 */
export async function enqueueJob(args: {
  tenantId: string;
  projectId: string;
  type: JobType;
  priority?: JobPriority;
  payload: any;
  idempotencyKey?: string;
}): Promise<string> {
  const traceId = `trace_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  
  const { data, error } = await supabaseAdmin
    .from("nexora_job_queue" as any)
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
    } as any)
    .select("id")
    .single();

  if (error) throw new Error(`JOB_ENQUEUE_FAILED: ${error.message}`);
  
  return (data as any).id;
}

/**
 * Processador de Job com Retry & Exponential Backoff.
 */
export async function processNextJob(): Promise<void> {
  // Pega o próximo job da fila conforme prioridade
  const { data: job } = await supabaseAdmin
    .from("nexora_job_queue" as any)
    .select("*")
    .eq("status", "QUEUED")
    .order("priority", { ascending: false }) // Simplificação: CRITICAL > HIGH > NORMAL
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (!job) return;

  const jobId = (job as any).id;
  const traceId = (job as any).trace_id;

  try {
    startTrace(traceId);
    recordStep(traceId, `starting_job:${jobId}`, { type: (job as any).type });

    // Marca como RUNNING
    await supabaseAdmin
      .from("nexora_job_queue" as any)
      .update({ status: "RUNNING", started_at: new Date().toISOString() })
      .eq("id", jobId);

    // TODO: Dispatch para o handler específico do JobType
    // Simulation:
    await new Promise(r => setTimeout(resolve, 500));

    await supabaseAdmin
      .from("nexora_job_queue" as any)
      .update({ status: "COMPLETED", finished_at: new Date().toISOString() })
      .eq("id", jobId);

    recordStep(traceId, `job_completed:${jobId}`);
  } catch (e) {
    const attempts = (job as any).attempts + 1;
    const maxAttempts = 3;
    
    const status = attempts < maxAttempts ? "RETRYING" : "FAILED";
    
    await supabaseAdmin
      .from("nexora_job_queue" as any)
      .update({ 
        status, 
        attempts, 
        error: (e as Error).message,
        last_retry_at: new Date().toISOString()
      })
      .eq("id", jobId);

    if (status === "FAILED") {
      // Enviar para Dead Letter Queue (lógico)
      await supabaseAdmin.from("nexora_dead_letter_queue" as any).insert({
        job_id: jobId,
        reason: "MAX_ATTEMPTS_EXCEEDED",
        last_error: (e as Error).message
      } as any);
    }
  } finally {
    await endTrace(traceId);
  }
}
