import { describe, it, expect, vi } from "vitest";
import { evaluateProjectQualityGate } from "../project-quality-gate.server";

describe("NEXORA — FASE 10: QUALITY GATE ISOLATION", () => {
  it("APPLICATION: deve ignorar falhas exclusivas de SaaS (ex: MISSING_SAAS_MARKETING_LAYER)", async () => {
    // Mock de um projeto APPLICATION sem landing page
    const prompt = "Crie um aplicativo de gestão financeira";
    const spec = {
      projectIntent: "application",
      systemType: "application",
      pages: [
        { title: "Dashboard", slug: "dashboard", type: "dashboard" }
      ],
      entities: [
        { name: "transactions", schema: { fields: [{ name: "amount", type: "number" }] } }
      ],
      permissions: [{ role: "user", actions: ["read"] }],
      blueprint: {
        pages: [{ title: "Dashboard", slug: "dashboard", sections: [{ kind: "page-header" }, { kind: "kpi-grid" }] }]
      }
    };

    const result = await evaluateProjectQualityGate(prompt, spec, "application");
    
    // Filtramos erros que não são críticos para o teste de isolamento
    const hasSaaSMarketingError = result.reasons.some(r => r.includes("MISSING_SAAS_MARKETING_LAYER"));
    expect(hasSaaSMarketingError).toBe(false);

    // Verificamos logs internos ou comportamento do orquestrador se necessário
  });

  it("APPLICATION: deve BLOQUEAR falhas críticas compartilhadas (ex: STALE_SHADOW_ARTIFACT)", async () => {
    // Para testar isso de forma determinística, precisamos de um erro que o decision engine considere crítico
    // O STALE_SHADOW_ARTIFACT é checado antes do Decision Engine no código atual.
    // Vamos testar uma falha que passe pelo Decision Engine como CRITICAL.
    
    // Simulamos um erro de RLS ou Build (que são SHARED_CRITICAL)
    // No mock, vamos usar um errorCode que o Taxonomy classifica como SHARED_CRITICAL
    // mas que venha de um auditor real. auditNicheLibrary pode retornar NICHE_LIBRARY_INCOMPLETE
    
    const prompt = "Crie algo inexistente 123456";
    const spec = { projectIntent: "application" };
    
    const result = await evaluateProjectQualityGate(prompt, spec, "application");
    
    // Se o nicho não for encontrado, deve bloquear (SHARED_CRITICAL por padrão na taxonomia ou via NICHE_LIBRARY_INCOMPLETE)
    expect(result.approved).toBe(false);
    expect(result.errorCode).toBeDefined();
  });

  it("SAAS: deve BLOQUEAR falhas exclusivas de SaaS", async () => {
    const prompt = "Crie um SaaS de CRM";
    const spec = {
      projectIntent: "saas",
      systemType: "saas",
      entities: [{ name: "leads", schema: { fields: [{ name: "email", type: "text" }] } }],
      permissions: [{ role: "admin", actions: ["all"] }],
      pages: [
        { title: "Dashboard", slug: "dashboard", type: "dashboard" }
      ],
      blueprint: {
        categoria: "saas",
        layers: ["marketing", "auth", "product"],
        pages: [{ title: "Dashboard", slug: "dashboard", sections: [{ kind: "page-header" }] }]
      }
    };


    const result = await evaluateProjectQualityGate(prompt, spec, "saas");
    
    // Como é SaaS, deve conter erros de marketing/camadas
    const hasSaaSMarketingError = result.reasons.some(r => r.includes("MISSING_SAAS_MARKETING_LAYER"));
    const hasSaaSAuthError = result.reasons.some(r => r.includes("MISSING_SAAS_AUTH_LAYER"));
    
    expect(hasSaaSMarketingError || hasSaaSAuthError).toBe(true);
    expect(result.approved).toBe(false);
  });
});


