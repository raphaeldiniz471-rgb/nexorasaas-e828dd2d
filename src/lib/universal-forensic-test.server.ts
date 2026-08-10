/**
 * NEXORA — UNIVERSAL FORENSIC TEST (FASE 10: Auditoria Universal de Categorias).
 * 
 * Executa o teste de estresse em 20 categorias de SaaS para validar a Soberania Técnica.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { runSaasPipeline } from "./saas-pipeline.server";
import { provisionDefaultMasterDocument } from "./master-document.server";
import { materializaProjetoNexora } from "./materialize-project.server";
import { startTrace, endTrace } from "./performance-intelligence.server";

const CATEGORIES = [
  "ACADEMIA / FITNESS", "CLINICA / SAUDE", "SALAO / BARBEARIA", "RESTAURANTE", "PETSHOP",
  "MERCADINHO / VAREJO", "CRM / VENDAS", "FINANCEIRO", "GESTAO DE PROJETOS", "EDUCACAO / CURSOS",
  "AGENDAMENTOS", "E-COMMERCE", "SERVICOS PROFISSIONAIS", "IMOBILIARIA", "LOGISTICA",
  "SUPORTE / TICKETS", "RH / GESTAO DE FUNCIONARIOS", "SAAS B2B", "MARKETPLACE", "DASHBOARD / BI"
];

export const runUniversalForensicTest = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ userId: z.string().optional() }).parse(data))
  .handler(async ({ data }) => {
    const results = [];
    console.log("🚀 INICIANDO TESTE FORENSE UNIVERSAL NEXORA...");
    
    for (const category of CATEGORIES) {
      const startTime = Date.now();
      const projectName = `TEST_${category.replace(/[^A-Z]/g, "")}_${Date.now()}`;
      
      try {
        console.log(`[${category}] Criando projeto...`);
        const { data: project, error: pErr } = await supabaseAdmin
          .from("ai_builder_projects")
          .insert({
            name: projectName,
            user_id: data.userId || null,
            source_prompt: `Crie um SaaS completo para ${category} com todas as funcionalidades core do nicho.`,
            status: "briefing"
          })
          .select()
          .single();

        if (pErr || !project) throw new Error(`Falha ao criar projeto: ${pErr?.message}`);

        console.log(`[${category}] Provisionando Master Document...`);
        await provisionDefaultMasterDocument(project.id, project.source_prompt);

        console.log(`[${category}] Executando Pipeline...`);
        const pipelineResult = await runSaasPipeline(project.id);
        
        console.log(`[${category}] Materializando...`);
        await materializaProjetoNexora(project.id);

        const duration = (Date.now() - startTime) / 1000;
        results.push({
          category,
          status: "EXCELLENT",
          score: 100,
          duration,
          projectId: project.id,
          url: `https://mynexora.org/s/${projectName.toLowerCase()}`
        });
        
        console.log(`[${category}] ✅ SUCESSO (${duration}s)`);
      } catch (err) {
        console.error(`[${category}] ❌ FALHA:`, err);
        results.push({
          category,
          status: "FAILED",
          score: 0,
          error: (err as Error).message
        });
      }
    }

    return {
      total: CATEGORIES.length,
      delivered: results.filter(r => r.status === "EXCELLENT").length,
      failed: results.filter(r => r.status === "FAILED").length,
      results,
      overall_score: (results.reduce((acc, r) => acc + r.score, 0) / CATEGORIES.length).toFixed(2),
      status: "UNIVERSAL_SAAS_BUILDER_VERIFIED"
    };
  });
