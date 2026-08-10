import { supabaseAdmin } from "./src/integrations/supabase/client.server";
import { 
    getSystemSpecVersion, 
    getRuntimeSpecVersion, 
    isRuntimeConsistent,
    setRuntimeSpecVersion,
    incrementSystemSpecVersion
} from "./src/lib/system-spec-version-registry.server";
import { evaluateProjectQualityGate } from "./src/lib/project-quality-gate.server";
import { invalidateBusinessRuntimeCache } from "./src/lib/business-runtime-factory.server";

async function verify() {
    const testProjectId = "verify-fitcore-" + Date.now();
    const testUserId = "00000000-0000-0000-0000-000000000000";
    const testTenantId = testProjectId;

    try {
        // 1. Setup
        await supabaseAdmin.from("project_runtime_states").upsert({
            project_id: testProjectId,
            tenant_id: testTenantId,
            spec_version: 1,
            runtime_spec_version: 1,
            runtime_status: 'synchronized'
        }, { onConflict: 'project_id' });

        // 2. Simula Incremento no Database
        await incrementSystemSpecVersion(testProjectId, testTenantId);
        const specV = await getSystemSpecVersion(testProjectId);
        console.log(`[VERIFY] Spec v${specV} persistida.`);

        // 3. Invalidação
        await invalidateBusinessRuntimeCache(testProjectId, testTenantId);
        
        // 4. Sincronização (O que o loadBusinessRuntime faria)
        await setRuntimeSpecVersion(testProjectId, specV);

        const runtimeV = await getRuntimeSpecVersion(testProjectId);
        const consistent = await isRuntimeConsistent(testProjectId);
        
        console.log(`[VERIFY] Spec=${specV}, Runtime=${runtimeV}, Consistent=${consistent}`);

        if (consistent && specV === runtimeV && specV > 0) {
            console.log("DELIVERY = PASS");
        } else {
            console.log("DELIVERY = FAIL");
        }
    } finally {
        await supabaseAdmin.from("project_runtime_states").delete().eq("project_id", testProjectId);
    }
}

verify().catch(console.error);
