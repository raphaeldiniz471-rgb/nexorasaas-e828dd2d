import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { SaasPipeline } from "./saas-pipeline.server";
import { loadMasterDocument } from "./master-document.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

// Helper para serializar com segurança para o TanStack Start
function safeSerialize(obj: any): any {
  return JSON.parse(JSON.stringify(obj || null));
}

export const runAuditTest = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ 
    prompt: z.string(),
    name: z.string(),
    niche: z.string()
  }).parse(data))
  .handler(async ({ data }) => {
    try {
      // Usamos o pipeline real para gerar o projeto baseado no prompt
      const result = await SaasPipeline.runSaasPipeline(data.prompt, {
        projectId: `audit-${Date.now()}`,
        name: data.name,
        niche: data.niche
      });

      if (result.status === "BLOCK_DELIVERY") {
        return safeSerialize({ 
          success: false, 
          error: `BLOCK_DELIVERY: ${result.errorCode}`, 
          gate: result.gate 
        });
      }

      const projectId = (result.blueprint as any)?.projectId;
      let md = null;
      if (projectId) {
        md = await loadMasterDocument(supabaseAdmin as any, projectId);
      }
      
      return safeSerialize({
        success: true,
        projectId,
        masterDocument: md?.document,
        reports: result.reports
      });
    } catch (error) {
      console.error("Audit test failure:", error);
      return safeSerialize({ success: false, error: String(error) });
    }
  });
