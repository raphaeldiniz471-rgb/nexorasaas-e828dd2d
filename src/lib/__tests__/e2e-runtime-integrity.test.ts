import { describe, it, expect } from "vitest";
import { evaluateProjectQualityGate } from "../project-quality-gate.server";
import { 
  incrementSystemSpecVersion, 
  setRuntimeSpecVersion,
  isRuntimeConsistent,
  getSystemSpecVersion,
  getRuntimeSpecVersion
} from "../system-spec-version-registry.server";

describe("Nexora Production Flow E2E — Runtime Authority", () => {
  it("should maintain atomic consistency through multiple updates (V1 -> V2 -> V3)", async () => {
    const projectId = `test-e2e-${Math.random().toString(36).substring(7)}`;
    const prompt = "Build a professional SaaS for finance management";
    const baseSpec = { 
      projectId, 
      name: "Nexora Finance", 
      type: "saas", 
      entities: [{ name: "transaction" }],
      pages: [{ path: "/", type: "marketing" }]
    };

    console.log("--- ETAPA 1: INITIAL STATE (V1) ---");
    incrementSystemSpecVersion(projectId);
    const v1 = getSystemSpecVersion(projectId);
    setRuntimeSpecVersion(projectId, v1);
    
    console.log(`[test] V1 consistent? ${isRuntimeConsistent(projectId)} (spec=${v1}, runtime=${getRuntimeSpecVersion(projectId)})`);

    const resultV1 = await evaluateProjectQualityGate(prompt, baseSpec, "saas", undefined, projectId);
    console.log("Result V1 ErrorCode:", resultV1.errorCode);
    // Deve falhar por conteúdo (saas layers), mas NÃO por runtime.
    expect(resultV1.errorCode).not.toBe("RUNTIME_CACHE_INVALIDATION_MISSING");

    console.log("--- ETAPA 2: REQUIREMENT CHANGE (V2) ---");
    // Simulamos uma atualização da Spec que ainda não refletiu no Runtime
    incrementSystemSpecVersion(projectId);
    const v2 = getSystemSpecVersion(projectId);
    
    console.log(`[test] V2 consistent? ${isRuntimeConsistent(projectId)} (spec=${v2}, runtime=${getRuntimeSpecVersion(projectId)})`);

    const resultV2 = await evaluateProjectQualityGate(prompt, baseSpec, "saas", undefined, projectId);
    console.log("Result V2 ErrorCode:", resultV2.errorCode);
    
    // O Quality Gate DEVE interromper imediatamente aqui.
    expect(resultV2.errorCode).toBe("RUNTIME_CACHE_INVALIDATION_MISSING");
    expect(resultV2.approved).toBe(false);

    console.log("--- ETAPA 3: RUNTIME CATCHUP (V3) ---");
    // Runtime é atualizado para V2
    setRuntimeSpecVersion(projectId, v2);
    
    console.log(`[test] V3 consistent? ${isRuntimeConsistent(projectId)} (spec=${v2}, runtime=${getRuntimeSpecVersion(projectId)})`);

    const resultV3 = await evaluateProjectQualityGate(prompt, baseSpec, "saas", undefined, projectId);
    console.log("Result V3 ErrorCode:", resultV3.errorCode);
    
    // Volta a falhar por conteúdo, não por runtime
    expect(resultV3.errorCode).not.toBe("RUNTIME_CACHE_INVALIDATION_MISSING");
  });
});
