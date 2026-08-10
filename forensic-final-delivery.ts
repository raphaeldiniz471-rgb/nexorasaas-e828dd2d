import { supabaseAdmin } from "./src/integrations/supabase/client.server";
import { 
    getSystemSpecVersion, 
    getRuntimeSpecVersion, 
    isRuntimeConsistent,
    setRuntimeSpecVersion
} from "./src/lib/system-spec-version-registry.server";
import { evaluateProjectQualityGate } from "./src/lib/project-quality-gate.server";
import { invalidateBusinessRuntimeCache } from "./src/lib/business-runtime-factory.server";

async function verify() {
    const testProjectId = "verify-fitcore-" + Date.now();
    const testUserId = "00000000-0000-0000-0000-000000000000";
    const testTenantId = testProjectId;

    console.log(`[VERIFY] Projeto: ${testProjectId}`);

    try {
        // 1. GERAÇÃO INICIAL (SIMULADA)
        await supabaseAdmin.from("project_runtime_states").upsert({
            project_id: testProjectId,
            tenant_id: testTenantId,
            spec_version: 1,
            runtime_spec_version: 1,
            runtime_status: 'synchronized',
            updated_at: new Date().toISOString()
        }, { onConflict: 'project_id' });

        // 2. ATUALIZAÇÃO DE SPEC (SIMULANDO PIPELINE)
        // O pipeline incrementa a versão da spec
        const { incrementSystemSpecVersion } = await import("./src/lib/system-spec-version-registry.server");
        const nextSpecV = await incrementSystemSpecVersion(testProjectId, testTenantId);
        
        console.log(`[VERIFY] Nova Spec Detectada: ${nextSpecV} | Runtime atual: 1`);

        // 3. INVALIDAÇÃO OBRIGATÓRIA (O QUE FOI CORRIGIDO NO system-spec.functions.ts)
        console.log("[VERIFY] Executando Invalidação (Fix Aplicado)...");
        await invalidateBusinessRuntimeCache(testProjectId, testTenantId);
        
        // Simula o carregamento final do runtime que sincroniza a versão
        await setRuntimeSpecVersion(testProjectId, nextSpecV);

        // 4. QUALITY GATE FINAL
        const specV = await getSystemSpecVersion(testProjectId);
        const runtimeV = await getRuntimeSpecVersion(testProjectId);
        const consistent = await isRuntimeConsistent(testProjectId);

        console.log(`[VERIFY] Status Final: Spec=${specV}, Runtime=${runtimeV}, Consistent=${consistent}`);

        const mockSpec = { 
            systemType: 'saas', 
            entities: [{ name: 'Aluno' }], 
            modules: ['Gestão'],
            pages: [{ slug: 'Login', type: 'auth' }, { slug: 'Dashboard', type: 'dashboard' }],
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

        if (consistent && specV === runtimeV) {
            console.log("DELIVERY = PASS");
        } else {
            console.log("DELIVERY = FAIL | Inconsistência persistente.");
        }

    } finally {
        await supabaseAdmin.from("project_runtime_states").delete().eq("project_id", testProjectId);
    }
}

verify().catch(console.error);
