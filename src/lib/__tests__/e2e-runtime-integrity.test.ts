
import { describe, it, expect } from "vitest";
import { 
  getSystemSpecVersion, 
  incrementSystemSpecVersion,
  isRuntimeConsistent,
  setRuntimeSpecVersion
} from "../system-spec-version-registry.server";
import { invalidateBusinessRuntimeCache } from "../business-runtime-factory.server";
import { evaluateProjectQualityGate } from "../project-quality-gate.server";

/**
 * NEXORA — E2E PRODUCTION FLOW INTEGRITY TEST (B6.1).
 * Foca exclusivamente na validação da autoridade de runtime e consistência.
 */
describe("Nexora Production Flow E2E — Runtime Authority", () => {
  it("should maintain atomic consistency through multiple updates (V1 -> V2 -> V3)", async () => {
    const projectId = "e2e-integrity-test-" + Date.now();
    const prompt = "SaaS de Gestão Financeira";
    const category = "saas";
    
    const specV1 = {
      projectId,
      systemType: "saas",
      version: 1,
      entities: [{ name: "transaction", label: "Transação" }],
      blueprint: { pages: [] }
    };

    console.log("--- ETAPA 1: INITIAL STATE (V1) ---");
    incrementSystemSpecVersion(projectId);
    invalidateBusinessRuntimeCache(projectId);
    setRuntimeSpecVersion(projectId, getSystemSpecVersion(projectId));
    expect(isRuntimeConsistent(projectId)).toBe(true);
    
    const resultV1 = await evaluateProjectQualityGate(prompt, specV1, category, undefined, projectId);
    expect(resultV1.errorCode).not.toBe("RUNTIME_CACHE_INVALIDATION_MISSING");
    console.log("Runtime Consistency V1: OK");

    console.log("--- ETAPA 2: REQUIREMENT CHANGE (V2) ---");
    incrementSystemSpecVersion(projectId);
    expect(isRuntimeConsistent(projectId)).toBe(false);
    
    const resultV2 = await evaluateProjectQualityGate(prompt, specV1, category, undefined, projectId);
    expect(resultV2.approved).toBe(false);
    expect(resultV2.errorCode).toBe("RUNTIME_CACHE_INVALIDATION_MISSING");
    console.log("Gate V2 (Sem Invalidação): BLOQUEADO POR INCONSISTÊNCIA (Correto)");

    invalidateBusinessRuntimeCache(projectId);
    setRuntimeSpecVersion(projectId, getSystemSpecVersion(projectId));
    expect(isRuntimeConsistent(projectId)).toBe(true);
    
    const resultV2Post = await evaluateProjectQualityGate(prompt, specV1, category, undefined, projectId);
    expect(resultV2Post.errorCode).not.toBe("RUNTIME_CACHE_INVALIDATION_MISSING");
    console.log("Runtime Consistency V2 (Pós Invalidação): OK");

    console.log("--- ETAPA 3: CONSECUTIVE UPDATE (V3) ---");
    invalidateBusinessRuntimeCache(projectId); 
    setRuntimeSpecVersion(projectId, getSystemSpecVersion(projectId));
    
    const resultV3 = await evaluateProjectQualityGate(prompt, specV1, category, undefined, projectId);
    expect(resultV3.errorCode).not.toBe("RUNTIME_CACHE_INVALIDATION_MISSING");
    console.log("Runtime Consistency V3: OK");
    
    console.log("--- E2E INTEGRITY VALIDATION COMPLETE ---");
  });
});
