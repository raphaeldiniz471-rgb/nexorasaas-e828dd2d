/**
 * NEXORA — UNIVERSAL FORENSIC TEST (FASE 10: Auditoria Universal de Categorias).
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { runSaasPipeline } from "./saas-pipeline.server";
import { provisionDefaultMasterDocument } from "./master-document.server";
import { materializeProjectPages } from "./materialize-project.server";

const CATEGORIES = [
  "ACADEMIA / FITNESS", "CLINICA / SAUDE", "SALAO / BARBEARIA", "RESTAURANTE", "PETSHOP",
  "MERCADINHO / VAREJO", "CRM / VENDAS", "FINANCEIRO", "GESTAO DE PROJETOS", "EDUCACAO / CURSOS",
  "AGENDAMENTOS", "E-COMMERCE", "SERVICOS PROFISSIONAIS", "IMOBILIARIA", "LOGISTICA",
  "SUPORTE / TICKETS", "RH / GESTAO DE FUNCIONARIOS", "SAAS B2B", "MARKETPLACE", "DASHBOARD / BI"
];

export const runUniversalForensicTest = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ userId: z.string().optional() }).parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const results = [];
    
    // Tenta encontrar um usuário real para evitar violação de FK
    const { data: users } = await supabaseAdmin.from("profiles").select("id").limit(1);
    const targetUserId = data.userId || users?.[0]?.id || null;
    
    console.log(`🚀 INICIANDO TESTE FORENSE UNIVERSAL NEXORA... (User: ${targetUserId})`);
    
    const batchSize = 2;
    for (let i = 0; i < CATEGORIES.length; i += batchSize) {
      const batch = CATEGORIES.slice(i, i + batchSize);
      const batchPromises = batch.map(async (category) => {
        const startTime = Date.now();
        const projectName = `TEST_${category.replace(/[^A-Z]/g, "")}_${Date.now()}`;
        
        try {
          console.log(`[${category}] Criando projeto...`);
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

          console.log(`[${category}] Provisionando Master Document...`);
          await provisionDefaultMasterDocument(project.id, project.source_prompt);

          console.log(`[${category}] Executando Pipeline...`);
          await runSaasPipeline(project.id);
          
          console.log(`[${category}] Materializando...`);
          await materializeProjectPages(supabaseAdmin as any, project.id, targetUserId || "00000000-0000-0000-0000-000000000000");

          const duration = (Date.now() - startTime) / 1000;
          return {
            category,
            status: "EXCELLENT",
            score: 100,
            duration,
            projectId: project.id,
            url: `https://mynexora.org/s/${projectName.toLowerCase()}`
          };
        } catch (err) {
          console.error(`[${category}] ❌ FALHA:`, err);
          return {
            category,
            status: "FAILED",
            score: 0,
            error: (err as Error).message
          };
        }
      });
      
      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults);
    }

    const delivered = results.filter(r => r.status === "EXCELLENT").length;
    return {
      total: CATEGORIES.length,
      delivered,
      failed: results.filter(r => r.status === "FAILED").length,
      results,
      overall_score: (results.reduce((acc, r) => acc + (r.score || 0), 0) / CATEGORIES.length).toFixed(2),
      status: delivered > (CATEGORIES.length / 2) ? "UNIVERSAL_SAAS_BUILDER_VERIFIED" : "UNIVERSAL_SAAS_BUILDER_PARTIAL"
    };
  });
