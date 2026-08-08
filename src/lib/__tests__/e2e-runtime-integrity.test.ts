
import { describe, it, expect } from "vitest";
import { 
  getSystemSpecVersion, 
  incrementSystemSpecVersion,
  isRuntimeConsistent,
  setRuntimeSpecVersion
} from "../system-spec-version-registry.server";
import { invalidateBusinessRuntimeCache, loadBusinessRuntime } from "../business-runtime-factory.server";
import { enforceProjectQualityGate } from "../project-quality-gate.server";

/**
 * NEXORA — E2E PRODUCTION FLOW INTEGRITY TEST (B6.1).
 * Simula o ciclo completo de vida de um projeto para validar a autoridade de runtime.
 */
describe("Nexora Production Flow E2E — Runtime Authority", () => {
  it("should maintain atomic consistency through multiple updates (V1 -> V2 -> V3)", async () => {
    const projectId = "e2e-integrity-test-" + Date.now();
    const prompt = "Build a Fintech SaaS";
    const category = "saas";
    const specV1 = { projectId, entities: [], pages: [], systemType: "saas", version: 1 };

    console.log("--- ETAPA 1: INITIAL STATE (V1) ---");
    // 1. Inicializa o Spec e o Runtime
    incrementSystemSpecVersion(projectId);
    invalidateBusinessRuntimeCache(projectId);
    
    // Simula o carregamento que sincroniza a versão
    setRuntimeSpecVersion(projectId, getSystemSpecVersion(projectId));
    expect(isRuntimeConsistent(projectId)).toBe(true);
    
    // Delivery Gate V1
    const gateV1 = await enforceProjectQualityGate(prompt, specV1, category, undefined, projectId);
    expect(gateV1.approved).toBe(true);
    console.log("Gate V1: APROVADO");

    console.log("--- ETAPA 2: REQUIREMENT CHANGE (V2) ---");
    // 2. Simula alteração de requisito -> Update Spec
    const specV2 = { ...specV1, version: 2, pages: [{ id: 'dashboard', type: 'page' }] };
    
    // Causa Raiz: Se apenas incrementarmos a Spec sem invalidar o cache, o Gate deve bloquear
    incrementSystemSpecVersion(projectId);
    expect(isRuntimeConsistent(projectId)).toBe(false);
    
    try {
        await enforceProjectQualityGate(prompt, specV2, category, undefined, projectId);
        throw new Error("Deveria ter bloqueado por inconsistência");
    } catch (e: any) {
        expect(e.message).toContain("RUNTIME_CACHE_INVALIDATION_MISSING");
        console.log("Gate V2 (Sem Invalidação): BLOQUEADO (Correto)");
    }

    // 3. Executa a Invalidação Real via Autoridade da Factory
    invalidateBusinessRuntimeCache(projectId);
    console.log("Invalidação real executada.");

    // 4. Simula a regeneração do runtime (o que acontece no loadBusinessRuntime)
    setRuntimeSpecVersion(projectId, getSystemSpecVersion(projectId));
    expect(isRuntimeConsistent(projectId)).toBe(true);
    
    // 5. Delivery Gate V2
    const gateV2 = await enforceProjectQualityGate(prompt, specV2, category, undefined, projectId);
    expect(gateV2.approved).toBe(true);
    console.log("Gate V2 (Pós Invalidação): APROVADO");

    console.log("--- ETAPA 3: CONSECUTIVE UPDATE (V3) ---");
    // 6. Segunda alteração consecutiva para garantir não-regressão
    const specV3 = { ...specV2, version: 3, entities: [{ name: 'User' }] };
    
    // Invalidação atômica (fluxo correto)
    invalidateBusinessRuntimeCache(projectId); 
    setRuntimeSpecVersion(projectId, getSystemSpecVersion(projectId));
    
    const gateV3 = await enforceProjectQualityGate(prompt, specV3, category, undefined, projectId);
    expect(gateV3.approved).toBe(true);
    console.log("Gate V3: APROVADO");
    
    console.log("--- E2E INTEGRITY VALIDATION COMPLETE ---");
  });
});
