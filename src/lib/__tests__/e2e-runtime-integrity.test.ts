import { describe, it, expect } from "vitest";
import { evaluateProjectQualityGate } from "../project-quality-gate.server";
import { 
  incrementSystemSpecVersion, 
  isRuntimeConsistent, 
  setRuntimeSpecVersion, 
  getSystemSpecVersion 
} from "../system-spec-version-registry.server";
import { invalidateBusinessRuntimeCache } from "../business-runtime-factory.server";

describe("Nexora Production Flow E2E — Runtime Authority", () => {
  it("should maintain atomic consistency through multiple updates (V1 -> V2 -> V3)", async () => {
    // Usamos o GLOBAL_KEY explicitamente
    const projectId = null; 
    const prompt = "Build a professional SaaS for finance management";
    
    // Mock robusto que satisfaz as camadas SaaS mínimas para não travar no auditSaaSLayers
    const specV1 = {
      project_id: projectId,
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
    // Garante estado inicial consistente
    setRuntimeSpecVersion(projectId, getSystemSpecVersion(projectId));
    expect(isRuntimeConsistent(projectId)).toBe(true);

    const resultV1 = await evaluateProjectQualityGate(prompt, specV1, "saas", undefined, undefined);
    console.log("Result V1 ErrorCode:", resultV1.errorCode);
    
    // O erro de runtime NÃO deve estar presente
    expect(resultV1.errorCode).not.toBe("RUNTIME_CACHE_INVALIDATION_MISSING");
    console.log("Runtime Consistency V1: OK");

    console.log("--- ETAPA 2: REQUIREMENT CHANGE (V2) ---");
    // SIMULA INCREMENTO DE VERSÃO SEM INVALIDAÇÃO
    incrementSystemSpecVersion(projectId);
    console.log("Registry Version (Spec):", getSystemSpecVersion(projectId));
    console.log("Registry Version (Runtime):", getRuntimeSpecVersion(projectId));
    console.log("isRuntimeConsistent:", isRuntimeConsistent(projectId));
    
    expect(isRuntimeConsistent(projectId)).toBe(false);
    
    const resultV2 = await evaluateProjectQualityGate(prompt, specV1, "saas", undefined, undefined);
    console.log("Result V2 ErrorCode:", resultV2.errorCode);
    
    // Se o errorCode ainda for MISSING_SAAS_MARKETING_LAYER, significa que o check no topo não está interrompendo
    expect(resultV2.errorCode).toBe("RUNTIME_CACHE_INVALIDATION_MISSING");
    expect(resultV2.approved).toBe(false);
    console.log("Gate V2 (Sem Invalidação): BLOQUEADO POR INCONSISTÊNCIA (Correto)");

    console.log("--- ETAPA 3: RECOVERY & SYNC (V3) ---");
    // SIMULA AÇÃO DO SISTEMA: Invalida cache e sincroniza versão
    invalidateBusinessRuntimeCache(projectId); 
    setRuntimeSpecVersion(projectId, getSystemSpecVersion(projectId));
    expect(isRuntimeConsistent(projectId)).toBe(true);
    
    const resultV3 = await evaluateProjectQualityGate(prompt, specV1, "saas", undefined, undefined);
    console.log("Result V3 ErrorCode:", resultV3.errorCode);
    
    // Agora o erro de runtime desaparece
    expect(resultV3.errorCode).not.toBe("RUNTIME_CACHE_INVALIDATION_MISSING");
    console.log("Runtime Consistency V3: RESTORED");
  });
});

// Helper para expor versões
import { getRuntimeSpecVersion } from "../system-spec-version-registry.server";
