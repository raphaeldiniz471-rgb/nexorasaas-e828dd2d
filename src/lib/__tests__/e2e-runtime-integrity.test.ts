import { describe, it, expect } from "vitest";
import { evaluateProjectQualityGate } from "../project-quality-gate.server";
import { 
  incrementSystemSpecVersion, 
  isRuntimeConsistent, 
  setRuntimeSpecVersion, 
  getSystemSpecVersion,
  getRuntimeSpecVersion
} from "../system-spec-version-registry.server";
import { invalidateBusinessRuntimeCache } from "../business-runtime-factory.server";

describe("Nexora Production Flow E2E — Runtime Authority", () => {
  it("should maintain atomic consistency through multiple updates (V1 -> V2 -> V3)", async () => {
    // Usamos um ID real e garantimos que o gate o veja.
    const projectId = "atomic-test-" + Math.random().toString(36).substring(7); 
    const prompt = "Build a professional SaaS for finance management";
    
    const specV1 = {
      projectId: projectId, 
      intention: { niche: "finance" },
      systemType: "saas"
    };

    console.log("--- ETAPA 1: INITIAL STATE (V1) ---");
    setRuntimeSpecVersion(projectId, getSystemSpecVersion(projectId));
    expect(isRuntimeConsistent(projectId)).toBe(true);

    const resultV1 = await evaluateProjectQualityGate(prompt, specV1, "saas", undefined, projectId);
    console.log("Result V1 ErrorCode:", resultV1.errorCode);
    expect(resultV1.errorCode).not.toBe("RUNTIME_CACHE_INVALIDATION_MISSING");

    console.log("--- ETAPA 2: REQUIREMENT CHANGE (V2) ---");
    incrementSystemSpecVersion(projectId);
    expect(isRuntimeConsistent(projectId)).toBe(false);
    
    const resultV2 = await evaluateProjectQualityGate(prompt, specV1, "saas", undefined, projectId);
    console.log("Result V2 ErrorCode:", resultV2.errorCode);
    
    expect(resultV2.errorCode).toBe("RUNTIME_CACHE_INVALIDATION_MISSING");
    expect(resultV2.approved).toBe(false);

    console.log("--- ETAPA 3: RECOVERY & SYNC (V3) ---");
    setRuntimeSpecVersion(projectId, getSystemSpecVersion(projectId));
    expect(isRuntimeConsistent(projectId)).toBe(true);
    
    const resultV3 = await evaluateProjectQualityGate(prompt, specV1, "saas", undefined, projectId);
    console.log("Result V3 ErrorCode:", resultV3.errorCode);
    expect(resultV3.errorCode).not.toBe("RUNTIME_CACHE_INVALIDATION_MISSING");
  });
});
