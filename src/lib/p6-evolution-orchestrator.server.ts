import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { runForensicAuditFinal } from "./forensic-audit-final.server";
import { runSaasHealthCheck } from "./saas-health-check.server";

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
    // Dynamic import to avoid circular dependencies
    const { generateAndPersistSystem } = await import("./system-spec.functions");

    // Pipeline Oficial de Evolução
    await (generateAndPersistSystem as any).handler({
      data: {
        projectId,
        prompt: userIntent,
        category: 'saas',
        evolution: true,
        benchmarkTraceId: traceId
      },
      context: { ...context, userId, supabase: supabaseAdmin }
    });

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
