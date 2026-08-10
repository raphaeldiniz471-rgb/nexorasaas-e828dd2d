import { supabaseAdmin } from "./src/integrations/supabase/client.server";
import { 
    getSystemSpecVersion, 
    getRuntimeSpecVersion, 
    incrementSystemSpecVersion,
    isRuntimeConsistent 
} from "./src/lib/system-spec-version-registry.server";
import { evaluateProjectQualityGate } from "./src/lib/project-quality-gate.server";
import { invalidateBusinessRuntimeCache } from "./src/lib/business-runtime-factory.server";

async function audit() {
    const testProjectId = "forensic-fitcore-" + Date.now();
    const testUserId = "00000000-0000-0000-0000-000000000000";
    const testTenantId = testProjectId;

    console.log(`[AUDIT] Iniciando Auditoria Forense | Projeto: ${testProjectId}`);

    try {
        // 1. ESTADO INICIAL
        console.log("[AUDIT] 1. Definindo estado inicial sincronizado...");
        await supabaseAdmin.from("project_runtime_states").upsert({
            project_id: testProjectId,
            tenant_id: testTenantId,
            spec_version: 1,
            runtime_spec_version: 1,
            runtime_status: 'synchronized',
            updated_at: new Date().toISOString()
        }, { onConflict: 'project_id' });

        let specV = await getSystemSpecVersion(testProjectId);
        let runtimeV = await getRuntimeSpecVersion(testProjectId);
        let consistent = await isRuntimeConsistent(testProjectId);
        console.log(`[AUDIT] Sincronizado: Spec=${specV}, Runtime=${runtimeV}, Consistent=${consistent}`);

        // 2. DIVERGÊNCIA (CAUSA RAIZ DO BLOCK_DELIVERY)
        console.log("[AUDIT] 2. Simulando atualização de Spec sem sincronização imediata...");
        // incrementSystemSpecVersion é chamado por generateAndPersistSystem, edit-orchestrator, etc.
        const nextSpecV = await incrementSystemSpecVersion(testProjectId, testTenantId);
        
        runtimeV = await getRuntimeSpecVersion(testProjectId);
        consistent = await isRuntimeConsistent(testProjectId);
        console.log(`[AUDIT] DIVERGENTE: Spec=${nextSpecV}, Runtime=${runtimeV}, Consistent=${consistent}`);

        // 3. QUALITY GATE TEST
        console.log("[AUDIT] 3. Executando evaluateProjectQualityGate em estado divergente...");
        const mockSpec = { 
            systemType: 'saas', 
            entities: [], 
            modules: [],
            pages: [{ name: 'Login' }, { name: 'Dashboard' }, { name: 'Planos' }],
            blueprint: {
                marketing: { sections: [{ kind: 'hero' }, { kind: 'pricing' }] }
            }
        };

        const gateResult = await evaluateProjectQualityGate(
            "FITCORE", 
            mockSpec, 
            "saas", 
            { userId: testUserId, tenantId: testTenantId } as any,
            testProjectId
        );

        console.log(`[AUDIT] Quality Gate Aprovado: ${gateResult.approved}`);
        if (!gateResult.approved) {
            console.log(`[AUDIT] Bloqueado por: ${gateResult.blockedBy} | Erro: ${gateResult.errorCode}`);
            console.log(`[AUDIT] Motivos: ${gateResult.reasons.join(' | ')}`);
        }

        // 4. RECUPERAÇÃO (FIX)
        console.log("[AUDIT] 4. Executando invalidateBusinessRuntimeCache (Correção)...");
        await invalidateBusinessRuntimeCache(testProjectId, testTenantId);
        
        // Simula o factory carregando o runtime e sincronizando a versão
        const { setRuntimeSpecVersion } = await import("./src/lib/system-spec-version-registry.server");
        await setRuntimeSpecVersion(testProjectId, nextSpecV);

        specV = await getSystemSpecVersion(testProjectId);
        runtimeV = await getRuntimeSpecVersion(testProjectId);
        consistent = await isRuntimeConsistent(testProjectId);
        console.log(`[AUDIT] RECUPERADO: Spec=${specV}, Runtime=${runtimeV}, Consistent=${consistent}`);

        const gateResultFinal = await evaluateProjectQualityGate(
            "FITCORE", 
            mockSpec, 
            "saas", 
            { userId: testUserId, tenantId: testTenantId } as any,
            testProjectId
        );
        console.log(`[AUDIT] Quality Gate Final Aprovado: ${gateResultFinal.approved}`);

    } finally {
        await supabaseAdmin.from("project_runtime_states").delete().eq("project_id", testProjectId);
    }
}

audit().catch(console.error);
