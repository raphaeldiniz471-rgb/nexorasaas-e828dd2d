import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { SaasPipeline } from "./saas-pipeline.server";
import { loadMasterDocument } from "./master-document.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const runAuditTest = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ 
    prompt: z.string(),
    name: z.string(),
    niche: z.string()
  }).parse(data))
  .handler(async ({ data }) => {
    try {
      // Usamos o pipeline real para gerar o projeto baseado no prompt
      const result = await SaasPipeline.runSaasPipeline({
        prompt: data.prompt,
        name: data.name,
        niche: data.niche,
        options: { forceFull: true }
      });

      if (result.status === "BLOCK_DELIVERY") {
        return { success: false, error: `BLOCK_DELIVERY: ${result.errorCode}`, gate: result.gate };
      }

      // Recuperamos o MasterDocument materializado para auditoria
      // Nota: O pipeline pode não retornar o projectId diretamente se for uma simulação pura, 
      // mas aqui assumimos que ele persistiu ou gerou um identificador no blueprint.
      const projectId = result.blueprint?.projectId;
      
      let md = null;
      if (projectId) {
        md = await loadMasterDocument(supabaseAdmin, projectId);
      }
      
      return {
        success: true,
        projectId,
        masterDocument: md?.document,
        visualIntent: md?.document?.ui?.intent,
        reports: result.reports
      };
    } catch (error) {
      console.error("Audit test failure:", error);
      return { success: false, error: String(error) };
    }
  });
