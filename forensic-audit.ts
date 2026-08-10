import { supabaseAdmin } from "./src/integrations/supabase/client.server";
import { generateAndPersistSystem } from "./src/lib/system-spec.functions";
import { getSystemSpecVersion, getRuntimeSpecVersion } from "./src/lib/system-spec-version-registry.server";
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
        // generateAndPersistSystem
        const v1Result = await generateAndPersistSystem({
            data: {
                projectId: testProjectId,
                prompt: "FITCORE: Sistema completo de academia com alunos, treinos e pagamentos.",
                category: "saas"
            },
            context: { userId: testUserId, supabase: supabaseAdmin }
        } as any);

        const specV1 = await getSystemSpecVersion(testProjectId);
        const runtimeV1 = await getRuntimeSpecVersion(testProjectId);
        
        console.log(`[AUDIT] V1 - Spec: ${specV1}, Runtime: ${runtimeV1}`);

        // 2. Evolução
        console.log("[AUDIT] Passo 2: Evolução Silenciosa (Simulando desvio)");
        
        const { data: specRow } = await supabaseAdmin
            .from("system_specs")
            .select("*")
            .eq("project_id", testProjectId)
            .order("version", { ascending: false })
            .limit(1)
            .single();

        const newManifest = { ...specRow.manifest, evolution: "added loyalty module" };
        
        // Simula o erro: Atualiza a spec mas não chama incrementSystemSpecVersion no Registry
        // OU chama increment mas não invalida o Runtime.
        await supabaseAdmin.from("system_specs").update({
            manifest: newManifest
        }).eq("id", specRow.id);
        
        // Vamos forçar o desvio manual para testar a sensibilidade do Gate
        const { incrementSystemSpecVersion } = await import("./src/lib/system-spec-version-registry.server");
        const specV2 = await incrementSystemSpecVersion(testProjectId, testTenantId);
        
        console.log(`[AUDIT] V2 Provocada - Spec: ${specV2}, Runtime: ${runtimeV1}`);

        console.log("[AUDIT] Executando Quality Gate...");
        try {
            const gateResult = await evaluateProjectQualityGate(
                "FITCORE", 
                newManifest, 
                "saas", 
                { userId: testUserId, tenantId: testTenantId } as any,
                testProjectId
            );
            console.log(`[AUDIT] Quality Gate Result: ${gateResult.approved ? "PASS" : "BLOCK"}`);
        } catch (e: any) {
            console.log(`[AUDIT] Quality Gate BLOQUEOU: ${e.message}`);
        }

    } finally {
        console.log("[AUDIT] Limpando ambiente...");
        await supabaseAdmin.from("project_runtime_states").delete().eq("project_id", testProjectId);
        await supabaseAdmin.from("system_specs").delete().eq("project_id", testProjectId);
        await supabaseAdmin.from("ai_builder_projects").delete().eq("id", testProjectId);
    }
}

audit().catch(console.error);
