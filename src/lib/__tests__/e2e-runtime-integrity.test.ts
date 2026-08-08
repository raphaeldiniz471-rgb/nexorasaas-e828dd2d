import { describe, it, expect } from "vitest";
import { evaluateProjectQualityGate } from "../project-quality-gate.server";
import { 
  incrementSystemSpecVersion, 
  isRuntimeConsistent, 
  setRuntimeSpecVersion, 
  getSystemSpecVersion,
  getRuntimeSpecVersion,
  GLOBAL_KEY
} from "../system-spec-version-registry.server";
import { invalidateBusinessRuntimeCache } from "../business-runtime-factory.server";

describe("Nexora Production Flow E2E — Runtime Authority", () => {
  it("should maintain atomic consistency through multiple updates (V1 -> V2 -> V3)", async () => {
    // Usamos um ID real para forçar o targetProjectId a bater com o registro
    const projectId = "atomic-test-" + Date.now(); 
    const prompt = "Build a professional SaaS for finance management";
    
    const specV1 = {
      projectId: projectId, // CAMPO CRÍTICO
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
    // Garante estado inicial consistente para o projectId
    setRuntimeSpecVersion(projectId, getSystemSpecVersion(projectId));
    expect(isRuntimeConsistent(projectId)).toBe(true);

    const resultV1 = await evaluateProjectQualityGate(prompt, specV1, "saas", undefined, projectId);
    console.log("Result V1 ErrorCode:", resultV1.errorCode);
    console.log("isConsistent V1:", isRuntimeConsistent(projectId));
    
    expect(resultV1.errorCode).not.toBe("RUNTIME_CACHE_INVALIDATION_MISSING");

    console.log("--- ETAPA 2: REQUIREMENT CHANGE (V2) ---");
    // SIMULA INCREMENTO DE VERSÃO SEM INVALIDAÇÃO
    incrementSystemSpecVersion(projectId);
    console.log("Spec Version:", getSystemSpecVersion(projectId));
    console.log("Runtime Version:", getRuntimeSpecVersion(projectId));
    console.log("isConsistent V2:", isRuntimeConsistent(projectId));
    
    expect(isRuntimeConsistent(projectId)).toBe(false);
    
    // Passamos o projectId explicitamente para garantir que targetProjectId seja resolvido corretamente
    const resultV2 = await evaluateProjectQualityGate(prompt, specV1, "saas", undefined, projectId);
    console.log("Result V2 ErrorCode:", resultV2.errorCode);
    
    expect(resultV2.errorCode).toBe("RUNTIME_CACHE_INVALIDATION_MISSING");
    expect(resultV2.approved).toBe(false);
    console.log("Gate V2 (Sem Invalidação): BLOQUEADO POR INCONSISTÊNCIA (Correto)");

    console.log("--- ETAPA 3: RECOVERY & SYNC (V3) ---");
    // SIMULA AÇÃO DO SISTEMA: Invalida cache e sincroniza versão
    invalidateBusinessRuntimeCache(projectId); 
    setRuntimeSpecVersion(projectId, getSystemSpecVersion(projectId));
    expect(isRuntimeConsistent(projectId)).toBe(true);
    
    const resultV3 = await evaluateProjectQualityGate(prompt, specV1, "saas", undefined, projectId);
    console.log("Result V3 ErrorCode:", resultV3.errorCode);
    
    expect(resultV3.errorCode).not.toBe("RUNTIME_CACHE_INVALIDATION_MISSING");
    console.log("Runtime Consistency V3: RESTORED");
  });
});
