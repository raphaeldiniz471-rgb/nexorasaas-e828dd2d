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
        { name: "transactions" }
      ],
      blueprint: {
        pages: [{ title: "Dashboard", slug: "dashboard" }]
      }
    };

    const result = await evaluateProjectQualityGate(prompt, spec, "application");
    
    // Deve ser aprovado porque requisitos de marketing são ignorados para application
    expect(result.approved).toBe(true);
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
      pages: [
        { title: "Dashboard", slug: "dashboard", type: "dashboard" }
      ]
    };

    const result = await evaluateProjectQualityGate(prompt, spec, "saas");
    
    expect(result.approved).toBe(false);
    expect(result.errorCode).toContain("MISSING_SAAS_MARKETING_LAYER");
  });
});
