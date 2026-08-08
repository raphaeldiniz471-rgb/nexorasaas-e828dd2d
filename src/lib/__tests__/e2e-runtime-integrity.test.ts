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
      systemType: "saas",
      entities: [
        { 
          name: "transaction", 
          schema: { fields: [{ name: "amount", label: "Valor", type: "number" }] } 
        }
      ],
      blueprint: {
        pages: [
          { title: "Home", slug: "home", sections: [{ kind: "hero" }, { kind: "features" }, { kind: "pricing" }, { kind: "footer" }] },
          { title: "Login", slug: "auth/login" },
          { title: "Cadastro", slug: "auth/signup" },
          { title: "Dash", slug: "dashboard", sections: [{ kind: "dashboard" }] }
        ]
      },
      pages: [],
      sections: ["hero", "features", "pricing", "footer", "dashboard"],
      primaryCta: "Get Started",
      signupCtaHref: "/auth/signup",
      loginCtaHref: "/auth/login"
    };

    console.log("--- ETAPA 1: INITIAL STATE (V1) ---");
    // Sincroniza estado para o projectId específico
    setRuntimeSpecVersion(projectId, getSystemSpecVersion(projectId));
    expect(isRuntimeConsistent(projectId)).toBe(true);

    // Passamos o projectId explicitamente para o gate
    const resultV1 = await evaluateProjectQualityGate(prompt, specV1, "saas", undefined, projectId);
    console.log("Result V1 ErrorCode:", resultV1.errorCode);
    
    expect(resultV1.errorCode).not.toBe("RUNTIME_CACHE_INVALIDATION_MISSING");

    console.log("--- ETAPA 2: REQUIREMENT CHANGE (V2) ---");
    // Incrementa versão no registry
    incrementSystemSpecVersion(projectId);
    console.log("Spec Version V2:", getSystemSpecVersion(projectId));
    console.log("Runtime Version V2:", getRuntimeSpecVersion(projectId));
    console.log("isConsistent V2:", isRuntimeConsistent(projectId));
    
    expect(isRuntimeConsistent(projectId)).toBe(false);
    
    // O gate DEVE ver o registry e bloquear.
    const resultV2 = await evaluateProjectQualityGate(prompt, specV1, "saas", undefined, projectId);
    console.log("Result V2 ErrorCode:", resultV2.errorCode);
    
    expect(resultV2.errorCode).toBe("RUNTIME_CACHE_INVALIDATION_MISSING");
    expect(resultV2.approved).toBe(false);

    console.log("--- ETAPA 3: RECOVERY & SYNC (V3) ---");
    // Sincroniza (simula sucesso do worker/materialização)
    setRuntimeSpecVersion(projectId, getSystemSpecVersion(projectId));
    expect(isRuntimeConsistent(projectId)).toBe(true);
    
    const resultV3 = await evaluateProjectQualityGate(prompt, specV1, "saas", undefined, projectId);
    console.log("Result V3 ErrorCode:", resultV3.errorCode);
    
    expect(resultV3.errorCode).not.toBe("RUNTIME_CACHE_INVALIDATION_MISSING");
  });
});
