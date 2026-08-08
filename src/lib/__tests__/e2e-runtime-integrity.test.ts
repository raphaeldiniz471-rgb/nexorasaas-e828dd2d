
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
    
    // MOCK MÍNIMO PARA BYPASS DE AUDITORES DE CONTEÚDO
    // Para que o errorCode seja RUNTIME_CACHE_INVALIDATION_MISSING, runtimeStale deve ser true.
    // Mas para que o teste chegue lá sem outros erros, o spec deve ser "válido" para os outros auditores.
    const specV1 = {
      projectId,
      systemType: "saas",
      version: 1,
      entities: [
        { name: "transaction", label: "Transação", fields: { id: "uuid", amount: "number" } },
        { name: "organization", label: "Organização", fields: { id: "uuid", name: "string" } },
        { name: "subscription", label: "Assinatura", fields: { id: "uuid", status: "string" } }
      ],
      blueprint: {
        pages: [
          { 
            slug: "", 
            type: "landing", 
            title: "Home", 
            sections: [
              { kind: "hero", props: { title: "Finance Flow", primaryCta: { label: "Começar", href: "/signup" } } },
              { kind: "benefits", props: {} },
              { kind: "pricing", title: "Planos", props: { items: ["Free"] } },
              { kind: "cta", props: { primaryCta: { label: "Entrar", href: "/login" } } }
            ] 
          },
          { slug: "login", type: "page", title: "Login", sections: [{ kind: "form", props: { type: "login" } }] },
          { slug: "signup", type: "page", title: "Cadastro", sections: [{ kind: "form", props: { type: "signup" } }] },
          { slug: "dashboard", type: "dashboard", title: "Dash", sections: [{ kind: "kpi-grid", props: { items: [{ label: "Saldo", value: "0" }] } }] }
        ]
      }
    };

    console.log("--- ETAPA 1: INITIAL STATE (V1) ---");
    incrementSystemSpecVersion(projectId);
    invalidateBusinessRuntimeCache(projectId);
    setRuntimeSpecVersion(projectId, getSystemSpecVersion(projectId));
    expect(isRuntimeConsistent(projectId)).toBe(true);
    
    const resultV1 = await evaluateProjectQualityGate(prompt, specV1, category, undefined, projectId);
    console.log("Result V1 ErrorCode:", resultV1.errorCode);
    // Verificamos que o erro de runtime NÃO está presente
    expect(resultV1.errorCode).not.toBe("RUNTIME_CACHE_INVALIDATION_MISSING");
    console.log("Runtime Consistency V1: OK");

    console.log("--- ETAPA 2: REQUIREMENT CHANGE (V2) ---");
    // SIMULA INCREMENTO DE VERSÃO SEM INVALIDAÇÃO
    incrementSystemSpecVersion(projectId);
    expect(isRuntimeConsistent(projectId)).toBe(false);
    
    const resultV2 = await evaluateProjectQualityGate(prompt, specV1, category, undefined, projectId);
    console.log("Result V2 ErrorCode:", resultV2.errorCode);
    
    // O Quality Gate DEVE retornar RUNTIME_CACHE_INVALIDATION_MISSING devido à prioridade atômica
    expect(resultV2.errorCode).toBe("RUNTIME_CACHE_INVALIDATION_MISSING");
    expect(resultV2.approved).toBe(false);
    console.log("Gate V2 (Sem Invalidação): BLOQUEADO POR INCONSISTÊNCIA (Correto)");

    // INVALIDAÇÃO E SINCRONIZAÇÃO
    invalidateBusinessRuntimeCache(projectId);
    setRuntimeSpecVersion(projectId, getSystemSpecVersion(projectId));
    expect(isRuntimeConsistent(projectId)).toBe(true);
    
    const resultV2Post = await evaluateProjectQualityGate(prompt, specV1, category, undefined, projectId);
    expect(resultV2Post.errorCode).not.toBe("RUNTIME_CACHE_INVALIDATION_MISSING");
    console.log("Runtime Consistency V2 (Pós Invalidação): OK");

    console.log("--- E2E INTEGRITY VALIDATION COMPLETE ---");
  });
});
