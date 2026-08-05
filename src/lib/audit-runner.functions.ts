import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { runProjectPipeline } from "../saas-pipeline.server";
import { getMasterDocument } from "../master-document.server";

export const runAuditTest = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ 
    prompt: z.string(),
    name: z.string(),
    niche: z.string()
  }).parse(data))
  .handler(async ({ data }) => {
    try {
      // Usamos o pipeline real para gerar o projeto baseado no prompt
      const result = await runProjectPipeline({
        prompt: data.prompt,
        name: data.name,
        niche: data.niche,
        options: { forceFull: true }
      });

      // Recuperamos o MasterDocument materializado para auditoria
      const md = await getMasterDocument(result.projectId);
      
      return {
        success: true,
        projectId: result.projectId,
        masterDocument: md,
        visualIntent: md.ui?.intent
      };
    } catch (error) {
      console.error("Audit test failure:", error);
      return { success: false, error: String(error) };
    }
  });
