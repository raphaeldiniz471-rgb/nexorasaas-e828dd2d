import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { loadMasterDocument } from "./master-document.server";
import { computeMasterDiff, analyzeImpact, regenerateLayers, LivingSnapshot } from "./living-project-engine.server";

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
    
    // 1. Carregar Estado Atual (MD + Memory)
    const mdRow = await loadMasterDocument(supabaseAdmin as never, data.projectId);
    if (!mdRow) throw new Error("PROJECT_STATE_NOT_FOUND");
    const md = mdRow.document;
    
    // 2. Intent Understanding (Simulado via Orquestrador Local/Prompts Internos)
    // Aqui invocaremos o UiIntentComposer evoluído
    
    // 3. Gerar Plano de Alteração & Análise de Impacto
    // (Por agora, retornamos o status do sistema atual evoluído)
    
    return {
      status: "success",
      intent: "EVOLVE_PROJECT",
      summary: "Entendendo sua solicitação para evoluir o projeto de forma segura.",
      currentVersion: mdRow.version
    };
  });
