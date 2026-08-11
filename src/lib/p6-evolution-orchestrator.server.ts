import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { generateAndPersistSystem } from "./system-spec.functions";
import { runForensicAuditFinal } from "./forensic-audit-final.server";
import { runSaasHealthCheck } from "./saas-health-check.server";
import { provisionDefaultMasterDocument } from "./master-document.server";

export type EvolutionIteration = {
  traceId: string;
  projectId: string;
  iteration: number;
  userIntent: string;
  status: "SUCCESS" | "DEGRADED" | "FAILED";
  duration: number;
  rls: string;
  health: string;
  error?: string;
};

export async function executeEvolutionStep(
  projectId: string,
  userIntent: string,
  iteration: number,
  traceId: string,
  userId: string,
  context: any
): Promise<EvolutionIteration> {
  const startTime = Date.now();
  console.log(`[P6-ORCHESTRATOR] Iteration ${iteration}: ${userIntent}`);

  try {
    // Pipeline Oficial de Evolução
    // Nota: generateAndPersistSystem lida com MD -> Spec -> Materialization
    await (generateAndPersistSystem as any).handler({
      data: {
        projectId,
        prompt: userIntent,
        category: 'saas',
        evolution: true, // Flag para indicar que é uma evolução de projeto existente
        benchmarkTraceId: traceId
      },
      context: { ...context, userId, supabase: supabaseAdmin }
    });

    // Auditorias Determinísticas Pós-Patch
    const forensic = await runForensicAuditFinal(projectId);
    const health = await runSaasHealthCheck({ supabase: supabaseAdmin, projectId });

    return {
      traceId,
      projectId,
      iteration,
      userIntent,
      status: (forensic.RLS_VERIFIED === "PASSED" && health.ok) ? "SUCCESS" : "DEGRADED",
      duration: (Date.now() - startTime) / 1000,
      rls: forensic.RLS_VERIFIED || "UNKNOWN",
      health: health.status || "UNKNOWN"
    };
  } catch (e: any) {
    console.error(`[P6-ORCHESTRATOR-FAILED] Iteration ${iteration}:`, e.message);
    return {
      traceId,
      projectId,
      iteration,
      userIntent,
      status: "FAILED",
      duration: (Date.now() - startTime) / 1000,
      rls: "UNKNOWN",
      health: "CRASHED",
      error: e.message
    };
  }
}
