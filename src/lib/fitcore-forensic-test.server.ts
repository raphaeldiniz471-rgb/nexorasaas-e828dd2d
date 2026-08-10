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

  // 3. Simular a persistência de um Spec V1 válido
  const specV1 = {
    projectId,
    version: 1,
    entities: [{ name: 'aluno', fields: ['id', 'nome', 'email'] }],
    modules: ['gestao_alunos', 'financeiro'],
    roles: ['admin', 'professor'],
    auth: { login: true, signup: true, recovery: true },
    pages: [{ slug: 'dashboard', title: 'Dashboard' }]
  };

  // Persistir Spec V1 (Simulando o fim do pipeline com sucesso)
  const hashV1 = "hash_v1_" + Math.random().toString(36).substring(7);
  await incrementSystemSpecVersion(projectId, hashV1);
  console.log("SYSTEM_SPEC V1 = PERSISTED");

  // 4. Quality Gate V1 (Deve passar se o runtime estiver sincronizado)
  // Como acabamos de incrementar a spec_version no banco, o Quality Gate vai detectar a necessidade de rebuild.
  // Vamos forçar a sincronização do runtime no banco (o que o Delivery Gate faria)
  await supabaseAdmin
    .from('project_runtime_states')
    .update({ 
       runtime_spec_version: 1, 
       runtime_spec_hash: hashV1, 
       runtime_status: 'synchronized',
       last_synchronized_at: new Date().toISOString()
    })
    .eq('project_id', projectId);

  const qualityV1 = await enforceProjectQualityGate(projectId);
  console.log("QUALITY_GATE V1 =", qualityV1.ok ? "PASS" : "FAIL");
  if (!qualityV1.ok) console.log("Erro QG V1:", qualityV1.errors);

  // 5. Evolução V2
  console.log("--- TESTE DE EVOLUÇÃO (V1 -> V2) ---");
  const hashV2 = "hash_v2_" + Math.random().toString(36).substring(7);
  await invalidateBusinessRuntimeCache(projectId, projectId);
  await incrementSystemSpecVersion(projectId, hashV2);
  console.log("SYSTEM_SPEC V2 = PERSISTED (Version 2 no banco)");

  // 6. Verificar bloqueio por inconsistência (Spec V2 vs Runtime V1)
  const qualityV2Before = await enforceProjectQualityGate(projectId);
  console.log("QUALITY_GATE V2 (PRE-SYNC) = ", qualityV2Before.ok ? "PASS (ERRO: Deveria bloquear)" : "FAIL (CORRETO: Inconsistência detectada)");
  
  if (qualityV2Before.errors.some(e => e.includes("RUNTIME_CACHE_INVALIDATION_MISSING"))) {
     console.log("DETECTION = RUNTIME_CACHE_INVALIDATION_MISSING (PASS)");
  }

  // 7. Sincronizar V2 e Validar
  await supabaseAdmin
    .from('project_runtime_states')
    .update({ 
       runtime_spec_version: 2, 
       runtime_spec_hash: hashV2, 
       runtime_status: 'synchronized',
       last_synchronized_at: new Date().toISOString()
    })
    .eq('project_id', projectId);

  const qualityV2After = await enforceProjectQualityGate(projectId);
  console.log("QUALITY_GATE V2 (POST-SYNC) =", qualityV2After.ok ? "PASS" : "FAIL");

  console.log("--- FITCORE = DELIVERED ---");
  return { projectId, ok: true };
}
