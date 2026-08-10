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

    console.log(`[AUDIT] Iniciando Reprodução Temporal | Projeto: ${testProjectId}`);

    try {
        // 1. ESTADO SINCRONIZADO (V1)
        console.log("[AUDIT] 1. Sincronizando V1...");
        await supabaseAdmin.from("project_runtime_states").upsert({
            project_id: testProjectId,
            tenant_id: testTenantId,
            spec_version: 1,
            runtime_spec_version: 1,
            runtime_status: 'synchronized',
            updated_at: new Date().toISOString()
        }, { onConflict: 'project_id' });

        // 2. INCREMENTO DE SPEC SEM INVALIDAÇÃO (SIMULANDO BUG)
        console.log("[AUDIT] 2. Incrementando Spec Version (V2)...");
        await incrementSystemSpecVersion(testProjectId, testTenantId);
        
        const specV = await getSystemSpecVersion(testProjectId);
        const runtimeV = await getRuntimeSpecVersion(testProjectId);
        console.log(`[AUDIT] Estado Crítico: Spec=${specV}, Runtime=${runtimeV} (DIVERGENTE)`);

        // 3. QUALITY GATE EM ESTADO DIVERGENTE
        console.log("[AUDIT] 3. Verificando bloqueio do Quality Gate...");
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

        if (!gateResult.approved && gateResult.errorCode === "RUNTIME_CACHE_INVALIDATION_MISSING") {
            console.log("[AUDIT] SUCESSO: O Gate BLOQUEOU a entrega por falta de sincronização.");
        } else {
            console.log("[AUDIT] FALHA: O Gate permitiu a entrega ou falhou por outro motivo:", gateResult.errorCode);
        }

        // 4. CORREÇÃO (INVALIDAÇÃO + SYNC)
        console.log("[AUDIT] 4. Executando Invalidação e Sincronização...");
        await invalidateBusinessRuntimeCache(testProjectId, testTenantId);
        
        // Simula o carregamento final do factory que atualiza o runtime_spec_version no banco
        const nextV = await getSystemSpecVersion(testProjectId);
        const { setRuntimeSpecVersion } = await import("./src/lib/system-spec-version-registry.server");
        await setRuntimeSpecVersion(testProjectId, nextV);

        const specFinal = await getSystemSpecVersion(testProjectId);
        const runtimeFinal = await getRuntimeSpecVersion(testProjectId);
        console.log(`[AUDIT] Estado Final: Spec=${specFinal}, Runtime=${runtimeFinal} (SINCRONIZADO)`);

        const gateResultFinal = await evaluateProjectQualityGate(
            "FITCORE", 
            mockSpec, 
            "saas", 
            { userId: testUserId, tenantId: testTenantId } as any,
            testProjectId
        );
        console.log(`[AUDIT] Quality Gate Final: ${gateResultFinal.approved ? "PASS" : "BLOCK"}`);

    } finally {
        await supabaseAdmin.from("project_runtime_states").delete().eq("project_id", testProjectId);
    }
}

audit().catch(console.error);
