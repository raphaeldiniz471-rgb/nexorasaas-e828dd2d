import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { SaasPipeline } from "./saas-pipeline.server";
import { loadMasterDocument } from "./master-document.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { requireAdminAuth } from "@/lib/security/authz.middleware";

export const runAuditTest = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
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
        return { 
          success: false as const, 
          error: `BLOCK_DELIVERY: ${result.errorCode}`, 
          gate: JSON.parse(JSON.stringify(result.gate || { ok: false, errors: [] }))
        };
      }

      const projectId = (result.blueprint as any)?.projectId;
      let md = null;
      if (projectId) {
        md = await loadMasterDocument(supabaseAdmin as any, projectId);
      }
      
      return {
        success: true as const,
        projectId: String(projectId || ""),
        masterDocument: JSON.parse(JSON.stringify(md?.document || null)),
        reports: JSON.parse(JSON.stringify(result.reports || []))
      };
    } catch (error) {
      console.error("Audit test failure:", error);
      return { success: false as const, error: String(error) };
    }
  });
