import { supabaseAdmin } from "./src/integrations/supabase/client.server";
import { generateAndPersistSystem } from "./src/lib/system-spec.functions";
import { getSystemSpecVersion, getRuntimeSpecVersion, incrementSystemSpecVersion } from "./src/lib/system-spec-version-registry.server";
import { evaluateProjectQualityGate } from "./src/lib/project-quality-gate.server";
import { invalidateBusinessRuntimeCache } from "./src/lib/business-runtime-factory.server";

async function audit() {
    const testProjectId = "forensic-fitcore-" + Date.now();
    const testUserId = "00000000-0000-0000-0000-000000000000";
    const testTenantId = testProjectId;

    console.log(`[AUDIT] Projeto ID: ${testProjectId}`);

    try {
        // 1. Setup inicial
        await supabaseAdmin.from("ai_builder_projects").insert({
            id: testProjectId,
            user_id: testUserId,
            name: "FITCORE Forensic",
            source_prompt: "SaaS de gestão para academias complexas",
            category: "saas"
        });

        console.log("[AUDIT] Passo 1: Geração Inicial");
        
        // Emulando a estrutura que o serverFn espera para evitar falhas de contexto do tanstack
        const mockContext = { 
            userId: testUserId, 
            supabase: supabaseAdmin, 
            request: { headers: new Headers() } 
        };
        
        // Chamamos o handler diretamente se possível, mas como é um serverFn, vamos mockar a chamada final
        const v1Result = await (generateAndPersistSystem as any).handler({
            data: {
                projectId: testProjectId,
                prompt: "FITCORE: Sistema completo de academia com alunos, treinos e pagamentos.",
                category: "saas"
            },
            context: mockContext
        });

        const specV1 = await getSystemSpecVersion(testProjectId);
        const runtimeV1 = await getRuntimeSpecVersion(testProjectId);
        
        console.log(`[AUDIT] V1 - Spec: ${specV1}, Runtime: ${runtimeV1}`);

        // 2. Evolução Silenciosa
        console.log("[AUDIT] Passo 2: Evolução Silenciosa (Provocando RUNTIME_CACHE_INVALIDATION_MISSING)");
        
        const { data: specRow } = await supabaseAdmin
            .from("system_specs")
            .select("*")
            .eq("project_id", testProjectId)
            .order("version", { ascending: false })
            .limit(1)
            .single();

        // Incrementamos a spec version no banco mas NÃO invalidamos o runtime no registry persistente
        const nextSpecVersion = await incrementSystemSpecVersion(testProjectId, testTenantId);
        
        console.log(`[AUDIT] Status Temporal - Spec: ${nextSpecVersion}, Runtime: ${runtimeV1}`);

        console.log("[AUDIT] Executando Quality Gate pós-desvio...");
        try {
            const gateResult = await evaluateProjectQualityGate(
                "FITCORE", 
                specRow.manifest, 
                "saas", 
                { userId: testUserId, tenantId: testTenantId } as any,
                testProjectId
            );
            console.log(`[AUDIT] Quality Gate Result: ${gateResult.approved ? "PASS" : "BLOCK"}`);
        } catch (e: any) {
            console.log(`[AUDIT] Quality Gate BLOQUEOU (ESPERADO): ${e.message}`);
        }

        // 3. Fix e Recuperação
        console.log("[AUDIT] Passo 3: Invalidação Manual e Rebuild");
        await invalidateBusinessRuntimeCache(testProjectId, testTenantId);
        
        const runtimeV2 = await getRuntimeSpecVersion(testProjectId);
        console.log(`[AUDIT] Status Pós-Fix - Spec: ${nextSpecVersion}, Runtime: ${runtimeV2}`);

        const finalGate = await evaluateProjectQualityGate(
            "FITCORE", 
            specRow.manifest, 
            "saas", 
            { userId: testUserId, tenantId: testTenantId } as any,
            testProjectId
        );
        console.log(`[AUDIT] Quality Gate Final: ${finalGate.approved ? "PASS" : "BLOCK"}`);

    } finally {
        console.log("[AUDIT] Limpando ambiente...");
        await supabaseAdmin.from("project_runtime_states").delete().eq("project_id", testProjectId);
        await supabaseAdmin.from("system_specs").delete().eq("project_id", testProjectId);
        await supabaseAdmin.from("ai_builder_projects").delete().eq("id", testProjectId);
    }
}

audit().catch(console.error);
