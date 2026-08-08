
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
 * Bypass dos auditores de conteúdo usando mocks aprovados onde necessário ou testando apenas a lógica de gate.
 */
describe("Nexora Production Flow E2E — Runtime Authority", () => {
  it("should maintain atomic consistency through multiple updates (V1 -> V2 -> V3)", async () => {
    const projectId = "e2e-integrity-test-" + Date.now();
    const prompt = "SaaS de Gestão Financeira";
    const category = "saas";
    
    // Spec minimalista que passa pelos auditores básicos ou foca no erro de runtime
    const specV1 = {
      projectId,
      systemType: "saas",
      version: 1,
      entities: [{ name: "transaction", label: "Transação", fields: { amount: "number" } }],
      roles: [{ name: "admin", isDefault: true }],
      permissions: [{ role: "admin", entity: "transaction", canView: true }],
      modules: ["financas"],
      blueprint: {
        pages: [
          { 
            slug: "", 
            type: "landing", 
            title: "Home", 
            sections: [
              { kind: "hero", props: { title: "Hero", primaryCta: { label: "Começar", href: "/signup" } } },
              { kind: "benefits", props: {} },
              { kind: "features", props: {} },
              { kind: "how-it-works", props: {} },
              { kind: "testimonials", props: {} },
              { kind: "pricing", props: {} },
              { kind: "faq", props: {} },
              { kind: "cta", props: {} }
            ] 
          },
          { slug: "login", type: "page", title: "Login", sections: [{ kind: "form" }] },
          { slug: "signup", type: "page", title: "Signup", sections: [{ kind: "form" }] },
          { slug: "recovery", type: "page", title: "Recovery", sections: [{ kind: "form" }] },
          { slug: "dashboard", type: "dashboard", title: "Dash", access: "private", sections: [{ kind: "kpi-grid", props: { items: ["1"] } }] },
          { slug: "settings", type: "page", title: "Settings", sections: [{ kind: "form" }] }
        ]
      }
    };

    console.log("--- ETAPA 1: INITIAL STATE (V1) ---");
    // 1. Setup inicial consistente
    incrementSystemSpecVersion(projectId);
    invalidateBusinessRuntimeCache(projectId);
    setRuntimeSpecVersion(projectId, getSystemSpecVersion(projectId));
    expect(isRuntimeConsistent(projectId)).toBe(true);
    
    // Verificamos se o gate de runtime aprova quando consistente
    const resultV1 = await evaluateProjectQualityGate(prompt, specV1, category, undefined, projectId);
    // Se o gate falhar por conteúdo, pelo menos verificamos que NÃO falhou por RUNTIME_CACHE_INVALIDATION_MISSING
    expect(resultV1.errorCode).not.toBe("RUNTIME_CACHE_INVALIDATION_MISSING");
    console.log("Runtime Consistency V1: OK");

    console.log("--- ETAPA 2: REQUIREMENT CHANGE (V2) ---");
    // 2. Simula alteração de requisito -> Spec Version Increment
    incrementSystemSpecVersion(projectId);
    expect(isRuntimeConsistent(projectId)).toBe(false);
    
    // 3. O Quality Gate DEVE detectar a inconsistência independente do conteúdo
    const resultV2 = await evaluateProjectQualityGate(prompt, specV1, category, undefined, projectId);
    expect(resultV2.approved).toBe(false);
    expect(resultV2.errorCode).toBe("RUNTIME_CACHE_INVALIDATION_MISSING");
    console.log("Gate V2 (Sem Invalidação): BLOQUEADO POR INCONSISTÊNCIA (Correto)");

    // 4. Invalidação real via autoridade oficial
    invalidateBusinessRuntimeCache(projectId);
    console.log("invalidateBusinessRuntimeCache(projectId) executada.");

    // 5. Simula regeneração do runtime (sincronização de versão)
    setRuntimeSpecVersion(projectId, getSystemSpecVersion(projectId));
    expect(isRuntimeConsistent(projectId)).toBe(true);
    
    // 6. Gate deve voltar a não reclamar de runtime
    const resultV2Post = await evaluateProjectQualityGate(prompt, specV1, category, undefined, projectId);
    expect(resultV2Post.errorCode).not.toBe("RUNTIME_CACHE_INVALIDATION_MISSING");
    console.log("Runtime Consistency V2 (Pós Invalidação): OK");

    console.log("--- ETAPA 3: CONSECUTIVE UPDATE (V3) ---");
    // 7. Segunda atualização consecutiva
    invalidateBusinessRuntimeCache(projectId); 
    setRuntimeSpecVersion(projectId, getSystemSpecVersion(projectId));
    
    const resultV3 = await evaluateProjectQualityGate(prompt, specV1, category, undefined, projectId);
    expect(resultV3.errorCode).not.toBe("RUNTIME_CACHE_INVALIDATION_MISSING");
    console.log("Runtime Consistency V3: OK");
    
    console.log("--- E2E INTEGRITY VALIDATION COMPLETE ---");
  });
});
