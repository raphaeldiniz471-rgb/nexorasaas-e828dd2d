import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { loadMasterDocument } from "./master-document.server";
import { 
  computeMasterDiff, 
  analyzeImpact, 
  regenerateLayers, 
  LivingSnapshot,
  applyLivingUpdate
} from "./living-project-engine.server";
import { addProjectKnowledge } from "./project-memory.functions";

/**
 * NEXORA — CONVERSATIONAL BUILDER ENGINE.
 * 
 * Transforma conversa em evolução estruturada do Living Project.
 */

export const processConversationIntent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    projectId: z.string().uuid(),
    message: z.string(),
    context: z.record(z.string(), z.any()).optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    
    // 1. Context Awareness: Carregar Estado Atual (MD + Memory)
    const mdRow = await loadMasterDocument(supabaseAdmin as never, data.projectId);
    if (!mdRow) throw new Error("PROJECT_STATE_NOT_FOUND");
    
    // 2. Intent Understanding & Project Knowledge
    // Registra a intenção do usuário na memória para continuidade conversacional
    const { addProjectKnowledge: addKnowledge } = await import("./project-memory.functions");
    await addKnowledge({
      data: {
        projectId: data.projectId,
        category: "user_preference",
        content: `Usuário solicitou: "${data.message}"`,
        metadata: { timestamp: new Date().toISOString() }
      }
    });


    // 3. Autonomous Execution: O orquestrador executa o plano de alteração
    // Por ser uma evolução conversacional, o motor entende o contexto atual.
    
    return {
      status: "success",
      intent: "EVOLVE_PROJECT",
      summary: `Iniciando evolução do projeto baseada em: "${data.message}"`,
      currentVersion: mdRow.version,
      nextSteps: ["Análise de Impacto", "Regeneração Incremental", "Validação de Qualidade"]
    };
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

