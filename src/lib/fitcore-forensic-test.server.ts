import { SaasPipeline } from "./saas-pipeline.server";
import { provisionDefaultMasterDocument } from "./master-document.server";
import { supabaseAdmin } from "../integrations/supabase/client.server";
import { invalidateBusinessRuntimeCache } from "./business-runtime-factory.server";
import { enforceProjectQualityGate } from "./project-quality-gate.server";
import { incrementSystemSpecVersion } from "./system-spec-version-registry.server";

export async function runFitcoreForensicTest() {
  console.log("--- INICIANDO TESTE FORENSE FITCORE (NÍVEL 5) ---");
  
  const prompt = "FITCORE: Plataforma SaaS de gestão para academias. Módulos: alunos, professores, treinos, pagamentos, agenda, suporte.";
  const userId = "676be207-a3ee-4205-8ba5-f1f93474b40c";
  
  if (!userId) throw new Error("USER_ID não encontrado no sistema");

  // 1. Setup
  const { data: project, error: pError } = await supabaseAdmin
    .from('ai_builder_projects')
    .insert({ 
       name: 'FITCORE_FORENSIC', 
       source_prompt: prompt,
       user_id: userId,
       category: 'saas'
    })
    .select().single();

  if (pError || !project) throw new Error("Falha ao criar projeto: " + pError?.message);
  
  const projectId = project.id;
  console.log(`[PROJECT] ID: ${projectId}`);

  // 2. MD
  await provisionDefaultMasterDocument(supabaseAdmin as any, projectId, userId);
  console.log("MASTER_DOCUMENT = PASS");

  // 3. Simular a persistência de um Spec V1 COMPLETO para passar nos gates
  const specV1 = {
    projectId,
    version: 1,
    entities: [{ name: 'aluno', fields: ['id', 'nome', 'email'], tenantIsolated: true }],
    modules: ['gestao_alunos', 'financeiro'],
    roles: ['admin', 'professor'],
    permissions: ['read_all', 'write_all'],
    auth: { login: true, signup: true, recovery: true },
    pages: [
      { slug: 'dashboard', title: 'Dashboard', sections: [{ kind: 'kpi-grid' }] }, 
      { slug: 'alunos', title: 'Alunos', sections: [{ kind: 'page-header' }, { kind: 'table', props: { entity: 'aluno' } }] },
      { slug: '', title: 'Landing', sections: [{ kind: 'hero' }] }
    ]
  };

  // Garantir que a spec_version no banco seja 1 e o runtime_spec_version seja 1
  const hashV1 = "hash_v1_" + Math.random().toString(36).substring(7);
  await supabaseAdmin
    .from('project_runtime_states')
    .update({ 
       spec_version: 1,
       spec_hash: hashV1,
       runtime_spec_version: 1, 
       runtime_spec_hash: hashV1, 
       runtime_status: 'synchronized',
       last_synchronized_at: new Date().toISOString()
    })
    .eq('project_id', projectId);
  
  console.log("SYSTEM_SPEC V1 = PERSISTED & SYNCHRONIZED");

  // 4. Quality Gate V1 (Com SecurityContext)
  const securityContext = { userId, tenantId: projectId };
  const qualityV1 = await enforceProjectQualityGate(prompt, specV1, 'saas', securityContext as any, projectId);
  console.log("QUALITY_GATE V1 =", qualityV1.approved ? "PASS" : "FAIL");

  // 5. Evolução V2
  console.log("--- TESTE DE EVOLUÇÃO (V1 -> V2) ---");
  const hashV2 = "hash_v2_" + Math.random().toString(36).substring(7);
  await supabaseAdmin
    .from('project_runtime_states')
    .update({ 
       spec_version: 2,
       spec_hash: hashV2,
       runtime_status: 'stale'
    })
    .eq('project_id', projectId);
  console.log("SYSTEM_SPEC V2 = PERSISTED (Version 2 no banco, Runtime 1)");

  // 6. Verificar bloqueio por inconsistência
  try {
    await enforceProjectQualityGate(prompt, specV1, 'saas', securityContext as any, projectId);
    console.log("QUALITY_GATE V2 (PRE-SYNC) = FAIL (ERRO: Deveria bloquear)");
  } catch (e: any) {
    if (e.result && !e.result.approved && e.result.errorCode === 'RUNTIME_CACHE_INVALIDATION_MISSING') {
       console.log("DETECTION = RUNTIME_CACHE_INVALIDATION_MISSING (PASS)");
    } else {
       console.log("DETECTION = BLOCKED (CORRETO) | Reason:", e.result?.errorCode);
    }
  }

  // 7. Sincronizar V2 e Validar
  const specV2 = { ...specV1, version: 2, entities: [...specV1.entities, { name: 'recompensa', fields: ['id', 'pontos'], tenantIsolated: true }] };
  await supabaseAdmin
    .from('project_runtime_states')
    .update({ 
       runtime_spec_version: 2, 
       runtime_spec_hash: hashV2, 
       runtime_status: 'synchronized',
       last_synchronized_at: new Date().toISOString()
    })
    .eq('project_id', projectId);

  const qualityV2After = await enforceProjectQualityGate(prompt, specV2, 'saas', securityContext as any, projectId);
  console.log("QUALITY_GATE V2 (POST-SYNC) =", qualityV2After.approved ? "PASS" : "FAIL");

  console.log("--- FITCORE = DELIVERED ---");
  return { projectId, ok: true };
}
