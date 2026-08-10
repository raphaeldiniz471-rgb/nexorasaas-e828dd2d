
import { runSaasPipeline } from "./saas-pipeline.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export async function regressionTestFitcore() {
  console.log("[TEST] Iniciando Regressão FITCORE...");
  
  // 1. Setup: Pegamos um projeto FITCORE existente
  const { data: proj } = await supabaseAdmin
    .from("ai_builder_projects")
    .select("id, user_id, name")
    .ilike("name", "%FITCORE%")
    .limit(1)
    .single();

  if (!proj) throw new Error("Projeto FITCORE não encontrado para regressão.");

  // 2. Simulação de Pipeline
  const prompt = "Crie um SaaS de gestão de academias chamado FITCORE com dashboard de membros e controle de pagamentos.";
  const mockSpec = {
    projectId: "515d88b2-47e8-4a45-9714-f765b463ecf1",
    userId: "676be207-a3ee-4205-8ba5-f1f93474b40c",
    intention: { niche: "fitness", source: "forensic_test" },
    version: 2
  };

  const result = await runSaasPipeline(prompt, mockSpec);
  
  console.log(`[TEST] Resultado Pipeline: status=${result.status}`);
  
  // 3. Verificação de Persistência
  const { data: site } = await supabaseAdmin
    .from("published_sites")
    .select("slug, is_published")
    .eq("project_id", "515d88b2-47e8-4a45-9714-f765b463ecf1")
    .maybeSingle();

  console.log(`[TEST] Persistência em published_sites: ${site ? `SIM (slug=${site.slug})` : "NÃO"}`);
  
  return {
    pipeline: result.status,
    published: !!site,
    slug: site?.slug,
    reports: result.reports.map(r => ({ agent: r.agent, ok: r.ok }))
  };
}
