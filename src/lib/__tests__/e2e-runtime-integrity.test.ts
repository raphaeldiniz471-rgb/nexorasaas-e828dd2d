
import { describe, it, expect } from "vitest";
import { 
  getSystemSpecVersion, 
  incrementSystemSpecVersion,
  isRuntimeConsistent,
  setRuntimeSpecVersion
} from "../system-spec-version-registry.server";
import { invalidateBusinessRuntimeCache } from "../business-runtime-factory.server";
import { enforceProjectQualityGate } from "../project-quality-gate.server";

/**
 * NEXORA — E2E PRODUCTION FLOW INTEGRITY TEST (B6.1).
 * Simula o ciclo completo de vida de um projeto para validar a autoridade de runtime.
 * Utiliza specs válidos para passar pelos auditores de conteúdo e focar na consistência.
 */
describe("Nexora Production Flow E2E — Runtime Authority", () => {
  it("should maintain atomic consistency through multiple updates (V1 -> V2 -> V3)", async () => {
    const projectId = "e2e-integrity-test-" + Date.now();
    const prompt = "SaaS de Gestão Financeira Profissional";
    const category = "saas";
    
    // Spec V1 robusto (Mínimo para passar no Quality Gate)
    const specV1 = {
      projectId,
      systemType: "saas",
      version: 1,
      entities: [{ name: "Transaction", fields: { amount: "number" } }],
      roles: [{ name: "admin", isDefault: true }],
      permissions: [{ role: "admin", entity: "Transaction", canView: true }],
      modules: ["Gestão Financeira"],
      blueprint: {
        pages: [
          { 
            slug: "", 
            type: "landing", 
            title: "Home", 
            sections: [
              { kind: "hero", props: { title: "Finance Flow", primaryCta: { label: "Começar agora", href: "/signup" } } },
              { kind: "benefits", props: {} },
              { kind: "features", props: {} },
              { kind: "how-it-works", props: {} },
              { kind: "testimonials", props: {} },
              { kind: "pricing", title: "Planos", props: { items: ["Free", "Pro"] } },
              { kind: "faq", props: {} },
              { kind: "cta", props: { primaryCta: { label: "Entrar", href: "/login" } } }
            ] 
          },
          { slug: "login", type: "page", title: "Login" },
          { slug: "signup", type: "page", title: "Criar conta" },
          { slug: "recovery", type: "page", title: "Recuperar senha" },
          { slug: "dashboard", type: "dashboard", title: "Dashboard", access: "private", sections: [{ kind: "kpi", props: { items: ["Total"] } }] },
          { slug: "settings", type: "page", title: "Configurações" }
        ]
      }
    };

    console.log("--- ETAPA 1: INITIAL STATE (V1) ---");
    incrementSystemSpecVersion(projectId);
    invalidateBusinessRuntimeCache(projectId);
    setRuntimeSpecVersion(projectId, getSystemSpecVersion(projectId));
    expect(isRuntimeConsistent(projectId)).toBe(true);
    
    const gateV1 = await enforceProjectQualityGate(prompt, specV1, category, undefined, projectId);
    expect(gateV1.approved).toBe(true);
    console.log("Gate V1: APROVADO");

    console.log("--- ETAPA 2: REQUIREMENT CHANGE (V2) ---");
    const specV2 = { 
      ...specV1, 
      version: 2, 
      entities: [...specV1.entities, { name: "Category", fields: { name: "string" } }] 
    };
    
    // Simula mutação SEM invalidação
    incrementSystemSpecVersion(projectId);
    expect(isRuntimeConsistent(projectId)).toBe(false);
    
    try {
        await enforceProjectQualityGate(prompt, specV2, category, undefined, projectId);
        throw new Error("Deveria ter bloqueado por inconsistência");
    } catch (e: any) {
        expect(e.message).toContain("RUNTIME_CACHE_INVALIDATION_MISSING");
        console.log("Gate V2 (Sem Invalidação): BLOQUEADO (Correto)");
    }

    // Invalidação real
    invalidateBusinessRuntimeCache(projectId);
    setRuntimeSpecVersion(projectId, getSystemSpecVersion(projectId));
    expect(isRuntimeConsistent(projectId)).toBe(true);
    
    const gateV2 = await enforceProjectQualityGate(prompt, specV2, category, undefined, projectId);
    expect(gateV2.approved).toBe(true);
    console.log("Gate V2 (Pós Invalidação): APROVADO");

    console.log("--- ETAPA 3: CONSECUTIVE UPDATE (V3) ---");
    const specV3 = { ...specV2, version: 3 };
    
    // Fluxo atômico correto
    invalidateBusinessRuntimeCache(projectId); 
    setRuntimeSpecVersion(projectId, getSystemSpecVersion(projectId));
    
    const gateV3 = await enforceProjectQualityGate(prompt, specV3, category, undefined, projectId);
    expect(gateV3.approved).toBe(true);
    console.log("Gate V3: APROVADO");
    
    console.log("--- E2E INTEGRITY VALIDATION COMPLETE ---");
  });
});
