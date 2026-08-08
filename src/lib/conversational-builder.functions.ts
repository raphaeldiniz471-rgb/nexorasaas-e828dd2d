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
    startTrace(traceId, "conversational_intent_processing");
    
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { loadMasterDocument } = await import("./master-document.server");
    
    try {
      // 1. Neural Governance: Verificar autoridade
      await enforceAuthority("conversational_builder", "ui_ux");

      // 2. Real State Awareness: Carregar MD e Estado Real
      recordStep("context_recovery", "Loading current project state");
      const mdRow = await loadMasterDocument(supabaseAdmin as never, data.projectId);
      if (!mdRow) throw new Error("PROJECT_STATE_NOT_FOUND");

      // 3. Project Memory Integration
      const { addProjectKnowledge } = await import("./project-memory.functions");
      await addProjectKnowledge({
        data: {
          projectId: data.projectId,
          category: "user_preference",
          content: `Intent: "${data.message}"`,
          metadata: { 
            traceId,
            version: mdRow.version,
            source: "conversation"
          }
        }
      });

      // 4. Intent Parsing & Planning (Simulado - Integração com Pipeline)
      recordStep("intent_parsing", "Parsing conversation to structured intent");
      
      // 5. Impact Analysis & Diff (Exemplo de fluxo seguro)
      const diffs = await computeStructuralDiff(mdRow.content, mdRow.content); // Comparação com ele mesmo para mock
      const impact = await analyzeProjectImpact(diffs);

      recordStep("atomic_checkpoint", `Impact level: ${impact.level}`);

      endTrace(traceId);

      return {
        status: "success",
        traceId,
        impact: impact.level,
        summary: `Evolução interpretada: ${data.message}`,
        version: mdRow.version,
        nextSteps: impact.requiresRollbackCheckpoint ? ["ROLLBACK_CHECKPOINT", "APPLY_PATCH"] : ["APPLY_PATCH"]
      };

    } catch (error: any) {
      recordStep("error_recovery", `Failure: ${error.message}`);
      endTrace(traceId);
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
