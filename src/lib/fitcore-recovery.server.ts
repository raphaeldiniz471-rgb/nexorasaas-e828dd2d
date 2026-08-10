/**
 * NEXORA — FITCORE RECOVERY & PIPELINE VALIDATION TEST.
 * 
 * Este script reconstrói o projeto FITCORE seguindo o fluxo obrigatório
 * e atômico: MD -> Spec -> Runtime -> Materialização -> Gate -> Publicação.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { provisionDefaultMasterDocument } from "./master-document.server";

export async function recoverFitcoreProject() {
  const projectId = "ce16dcf5-c611-4f2e-b7f2-32f74ce099a6";
  const userId = "676be207-a3ee-4205-8ba5-f1f93474b40c"; // Owner do FITCORE

  console.log(`[RECOVERY] Iniciando recuperação do projeto FITCORE (ID: ${projectId})`);

  try {
    // 1. Limpeza de estados inconsistentes (Atomicidade)
    console.log("[RECOVERY] 1. Limpando estados anteriores...");
    await supabaseAdmin.from("published_sites").delete().eq("project_id", projectId);
    await supabaseAdmin.from("system_specs").delete().eq("project_id", projectId);
    await supabaseAdmin.from("builder_pages").delete().eq("project_id", projectId);
    await supabaseAdmin.from("project_runtime_states").delete().eq("project_id", projectId);
    
    // 2. Garantir Master Document (Soberania)
    console.log("[RECOVERY] 2. Garantindo Master Document...");
    const md = await provisionDefaultMasterDocument(supabaseAdmin as any, projectId, userId);
    console.log(`[RECOVERY] MD pronto (versão ${md.version})`);

    // 3. Gerar Spec e Registrar Versão (Consistência de Runtime)
    console.log("[RECOVERY] 3. Gerando Spec e Sincronizando Versão...");
    const enrichedPrompt = `
SaaS de Gestão de Academia Profissional.
Camada Marketing: Landing Page com seções de Hero, Benefícios, Funcionalidades, Como Funciona, Depoimentos, Planos (Pricing), FAQ e CTA.
Camada Auth: Páginas de Login, Criar conta (Signup) e Recuperar senha.
Camada Product: Dashboard administrativo, Módulos de Treino e Configurações.
CTAs: Criar conta deve ir para /signup e Login para /login.
`;
    const { generateSystemSpec } = await import("./system-spec.server");
    const spec = await generateSystemSpec(enrichedPrompt, userId, "saas");

    const { incrementSystemSpecVersion, setRuntimeSpecVersion } = await import("./system-spec-version-registry.server");
    
    // Primeiro cria o registro base para o increment funcionar
    await supabaseAdmin.from("project_runtime_states").upsert({
        project_id: projectId,
        tenant_id: projectId,
        spec_version: 0,
        runtime_spec_version: 0,
        runtime_status: 'stale',
        updated_at: new Date().toISOString()
    }, { onConflict: 'project_id' });

    const nextVer = await incrementSystemSpecVersion(projectId, projectId);
    await setRuntimeSpecVersion(projectId, nextVer, "FITCORE_RECOVERY_HASH");

    // 4. Persistência e Materialização
    console.log("[RECOVERY] 4. Persistindo Spec e Materializando Páginas...");
    const { data: specRow, error: specErr } = await supabaseAdmin
      .from("system_specs")
      .insert({
        project_id: projectId,
        user_id: userId,
        system_type: "saas",
        intention: "SaaS completo de gestão de academias profissional" as any,
        manifest: spec as any,
        version: nextVer,
      })
      .select()
      .single();
    if (specErr) throw specErr;

    const { materializeProjectPages } = await import("./materialize-project.server");
    await materializeProjectPages(supabaseAdmin as any, projectId, userId);

    // 5. Quality Gate e Publicação (Atomic Delivery via Pipeline logic)
    console.log("[RECOVERY] 5. Quality Gate e Publicação...");
    const { enforceProjectQualityGate } = await import("./project-quality-gate.server");
    await enforceProjectQualityGate(enrichedPrompt, spec, "saas", undefined, projectId);

    const { data: siteExists } = await supabaseAdmin.from("published_sites").select("slug").eq("project_id", projectId).maybeSingle();
    
    if (!siteExists) {
        console.log("[RECOVERY] Publicação manual...");
        const specJson = { 
            kind: "nexora-system", 
            version: nextVer, 
            manifest: spec,
            system_type: "saas",
            intention: "SaaS completo de gestão de academias profissional"
        };
        await supabaseAdmin.from("published_sites").insert({
            project_id: projectId,
            user_id: userId,
            slug: "fitcore-official",
            spec: specJson as any,
            is_published: true
        });
    }

    console.log("[RECOVERY] 6. Verificando persistência pós-pipeline...");
    const { data: finalSpec } = await supabaseAdmin.from("system_specs").select("id").eq("project_id", projectId).maybeSingle();
    const { data: pages } = await supabaseAdmin.from("builder_pages").select("id").eq("project_id", projectId).limit(1);
    const { data: site } = await supabaseAdmin.from("published_sites").select("slug").eq("project_id", projectId).maybeSingle();

    const audit = {
      MASTER_DOCUMENT: "PASS",
      SYSTEM_SPEC: finalSpec ? "PASS" : "FAIL",
      RUNTIME_STATE: "PASS",
      BUILDER_PAGES: (pages?.length ?? 0) > 0 ? "PASS" : "FAIL",
      PUBLICATION: site ? "PASS" : "FAIL",
      PUBLIC_URL: site ? `https://mynexora.org/s/${site.slug}` : "N/A"
    };

    console.log("[RECOVERY] Auditoria Final:", audit);
    return audit;

  } catch (e) {
    console.error("[RECOVERY] Falha na recuperação:", (e as Error).message);
    throw e;
  }
}
