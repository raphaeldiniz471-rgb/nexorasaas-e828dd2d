import { describe, it, expect, vi } from "vitest";
import { 
  getSystemSpecVersion, 
  incrementSystemSpecVersion, 
  getRuntimeSpecVersion,
  setRuntimeSpecVersion,
  isRuntimeConsistent 
} from "../system-spec-version-registry.server";
import { evaluateProjectQualityGate } from "../project-quality-gate.server";
import { invalidateBusinessRuntimeCache } from "../business-runtime-factory.server";

describe("Root-Cause Invalidation & Delivery Gate Consistency", () => {
  it("should block delivery when runtime is stale (missing invalidation)", async () => {
    const projectId = "delivery-block-test";
    const prompt = "test prompt";
    const spec = { projectId, entities: [], pages: [], systemType: "saas" };
    
    // 1. Estado consistente inicial
    incrementSystemSpecVersion(projectId);
    setRuntimeSpecVersion(projectId, getSystemSpecVersion(projectId));
    expect(isRuntimeConsistent(projectId)).toBe(true);
    
    // 2. Simular update de spec SEM invalidar runtime
    incrementSystemSpecVersion(projectId);
    expect(isRuntimeConsistent(projectId)).toBe(false);
    
    // 3. O Quality Gate deve detectar a inconsistência e bloquear
    const result = await evaluateProjectQualityGate(prompt, spec, "saas", undefined, projectId);
    expect(result.approved).toBe(false);
    expect(result.errorCode).toBe("RUNTIME_CACHE_INVALIDATION_MISSING");
  });

  it("should allow delivery after proper factory invalidation", async () => {
    const projectId = "delivery-pass-test";
    const prompt = "test prompt";
    const spec = { projectId, entities: [], pages: [], systemType: "saas" };
    
    // 1. Update + Invalidação via Autoridade Real (Factory)
    incrementSystemSpecVersion(projectId);
    invalidateBusinessRuntimeCache(projectId); 
    
    // 2. Simular o rebuild do runtime que a factory faz ao carregar
    setRuntimeSpecVersion(projectId, getSystemSpecVersion(projectId));
    expect(isRuntimeConsistent(projectId)).toBe(true);
    
    // 3. O Quality Gate deve aprovar
    const result = await evaluateProjectQualityGate(prompt, spec, "saas", undefined, projectId);
    expect(result.approved).toBe(true);
  });
});

