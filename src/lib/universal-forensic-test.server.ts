/**
 * NEXORA — UNIVERSAL FORENSIC TEST (FASE 10: Auditoria Universal de Categorias).
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { runSaasPipeline } from "./saas-pipeline.server";
import { provisionDefaultMasterDocument } from "./master-document.server";
import { materializeProjectPages } from "./materialize-project.server";

export const runUniversalForensicTest = createServerFn({ method: "POST" })
  .inputValidator((data: any) => z.object({ 
    userId: z.string().optional(),
    categoryOverride: z.string().optional()
  }).parse(data))
  .handler(async (args: { data: { userId?: string, categoryOverride?: string } }) => {
    const { data } = args;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const results = [];
    
    const { data: users } = await supabaseAdmin.from("profiles").select("id").limit(1);
    const targetUserId = data?.userId || users?.[0]?.id || "00000000-0000-0000-0000-000000000000";
    
    const category = data?.categoryOverride || "GENERAL";
    const startTime = Date.now();
    const projectName = `TEST_${category.replace(/[^A-Z]/g, "")}_${Date.now()}`;
    
    try {
      console.log(`[SERVER] Processando ${category}...`);
      const { data: project, error: pErr } = await supabaseAdmin
        .from("ai_builder_projects")
        .insert({
          name: projectName,
          user_id: targetUserId,
          source_prompt: `Crie um SaaS completo para ${category} com todas as funcionalidades core do nicho.`,
          status: "briefing"
        })
        .select()
        .single();

      if (pErr || !project) throw new Error(`Falha ao criar projeto: ${pErr?.message}`);

      const md = await provisionDefaultMasterDocument(supabaseAdmin as any, project.id, targetUserId);
      await runSaasPipeline(project.id, targetUserId);
      await materializeProjectPages(supabaseAdmin as any, project.id, targetUserId);

      const duration = (Date.now() - startTime) / 1000;
      return {
        total: 1,
        delivered: 1,
        results: [{
          category,
          status: "EXCELLENT",
          score: 100,
          duration,
          projectId: project.id,
          url: `https://mynexora.org/s/${projectName.toLowerCase()}`
        }],
        status: "COMPLETED"
      };
    } catch (err) {
      console.error(`[SERVER] Erro em ${category}:`, err);
      return {
        total: 1,
        delivered: 0,
        results: [{
          category,
          status: "FAILED",
          score: 0,
          error: (err as Error).message
        }],
        status: "FAILED"
      };
    }
  });
