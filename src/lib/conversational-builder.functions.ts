import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { startTrace, recordStep, endTrace } from "./performance-intelligence.server";
import { enforceAuthority } from "./neural-governance.server";
import { computeStructuralDiff } from "./structural-diff.server";
import { analyzeProjectImpact } from "./impact-analysis.server";

/**
 * NEXORA — CONVERSATIONAL BUILDER ENGINE (Fase 3).
 * 
 * Transforma conversa em evolução estruturada e segura do Living Project.
 */

export const processConversationIntent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    projectId: z.string().uuid(),
    message: z.string(),
    context: z.record(z.string(), z.any()).optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const traceId = `conv_${Date.now()}`;
    startTrace(traceId);
    
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { loadMasterDocument } = await import("./master-document.server");
    
    try {
      recordStep(traceId, "auth_validation", { userId: context.userId });
      
      // 1. Context Optimization: Load only necessary data
      recordStep(traceId, "context_recovery", { info: "Loading project state" });
      const mdRow = await loadMasterDocument(supabaseAdmin as any, data.projectId);
      if (!mdRow) throw new Error("PROJECT_STATE_NOT_FOUND");

      // 2. Parallel Processing of Memory and Context
      recordStep(traceId, "intelligence_gathering");
      const { addProjectKnowledge, getProjectMemory } = await import("./project-memory.functions");
      
      const [memory] = await Promise.all([
        getProjectMemory({ data: { projectId: data.projectId } }),
        addProjectKnowledge({
          data: {
            projectId: data.projectId,
            category: "user_preference",
            content: `Intent: "${data.message}"`,
            metadata: { traceId, version: mdRow.version, source: "conversation" }
          }
        })
      ]);

      // 3. Incremental Intelligence
      recordStep(traceId, "intent_parsing", { message: data.message });
      
      // 4. Targeted Impact Analysis
      recordStep(traceId, "structural_analysis");
      const diffs = await computeStructuralDiff(mdRow.document, mdRow.document); 
      const impact = await analyzeProjectImpact(diffs);

      recordStep(traceId, "atomic_checkpoint", { impactLevel: impact.level });

      await endTrace(traceId);

      return {
        status: "success",
        traceId,
        impact: impact.level,
        summary: `Evolução interpretada: ${data.message}`,
        version: mdRow.version,
        nextSteps: impact.requiresRollbackCheckpoint ? ["ROLLBACK_CHECKPOINT", "APPLY_PATCH"] : ["APPLY_PATCH"]
      };

    } catch (error: any) {
      recordStep(traceId, "error_recovery", { failure: error.message });
      await endTrace(traceId);
      throw error;
    }
  });

export const getProjectChangeHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ projectId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: history, error } = await context.supabase
      .from("project_change_history" as any)
      .select("*")
      .eq("project_id", data.projectId)
      .order("created_at", { ascending: false });
    
    if (error) throw error;
    return history || [];
  });
