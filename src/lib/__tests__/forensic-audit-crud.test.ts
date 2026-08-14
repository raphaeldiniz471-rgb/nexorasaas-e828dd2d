
import { describe, it, expect } from "vitest";
import { auditProjectCompleteness } from "../project-completeness-auditor.server";

/**
 * Mocks e Helpers para os Testes da Auditoria Forense
 */
const mockPage = (slug: string, kind: string, entity?: string) => ({
  slug,
  title: slug,
  entity,
  sections: [{ kind, entity }]
});

describe("AUDITORIA FORENSE — ENTITY_WITHOUT_CRUD", () => {

  // TESTE 1: Entidades de Negócio Reais
  it("TESTE 1 — Customer, Product, Order (REQUIRED CRUD)", () => {
    const spec = {
      projectIntent: "saas",
      entities: [
        { name: "Customer" },
        { name: "Product" },
        { name: "Order" }
      ],
      pages: [
        mockPage("customers", "table", "customer"),
        // Product e Order sem páginas propositalmente
      ]
    };
    const r = auditProjectCompleteness(spec, { intent: "saas" });
    const findings = r.findings.filter(f => f.code === "ENTITY_WITHOUT_CRUD");
    
    // Esperado: Product e Order devem falhar se não houver página
    expect(findings.some(f => f.entity === "product")).toBe(true);
    expect(findings.some(f => f.entity === "order")).toBe(true);
    // Customer deve passar pois tem uma "table"
    expect(findings.some(f => f.entity === "customer")).toBe(false);
  });

  // TESTE 2: Entidades de Sistema/Configuração
  it("TESTE 2 — Settings, AuditLog, SystemConfig (NON-CRUD)", () => {
    const spec = {
      projectIntent: "saas",
      entities: [
        { name: "Settings" },
        { name: "AuditLog" },
        { name: "SystemConfig" }
      ],
      pages: [] // Sem páginas
    };
    const r = auditProjectCompleteness(spec, { intent: "saas" });
    const findings = r.findings.filter(f => f.code === "ENTITY_WITHOUT_CRUD");

    // AuditLog (AUDIT_ENTITY) e SystemConfig (SYSTEM_ENTITY) não devem exigir CRUD
    expect(findings.some(f => f.entity === "auditlog")).toBe(false);
    expect(findings.some(f => f.entity === "systemconfig")).toBe(false);
    
    // Settings (CONFIG_ENTITY) EXIGE CRUD (settings-form) conforme entity-semantics.ts:125
    // requiresCrudScreen = userFacing && mutable && (semantic === "BUSINESS_ENTITY" || semantic === "CONFIG_ENTITY");
    expect(findings.some(f => f.entity === "settings")).toBe(true);
  });

  // TESTE 3: Entidades Somente Leitura
  it("TESTE 3 — Analytics, Reports (READ ONLY)", () => {
    const spec = {
      projectIntent: "saas",
      entities: [
        { name: "Analytics", readOnly: true },
        { name: "Reports", semantic: "READ_ONLY_ENTITY" }
      ],
      pages: []
    };
    const r = auditProjectCompleteness(spec, { intent: "saas" });
    const findings = r.findings.filter(f => f.code === "ENTITY_WITHOUT_CRUD");
    
    expect(findings.some(f => f.entity === "analytics")).toBe(false);
    expect(findings.some(f => f.entity === "reports")).toBe(false);
  });

  // TESTE 4: Entidades Derivadas / Métricas
  it("TESTE 4 — RevenueSummary (ANALYTICS)", () => {
    const spec = {
      projectIntent: "saas",
      entities: [
        { name: "RevenueSummary" } // Deve cair no NAME_RULES de ANALYTICS
      ],
      pages: []
    };
    const r = auditProjectCompleteness(spec, { intent: "saas" });
    const findings = r.findings.filter(f => f.code === "ENTITY_WITHOUT_CRUD");
    
    expect(findings.some(f => f.entity === "revenuesummary")).toBe(false);
  });

  // TESTE 5: Configurações com UI Específica
  it("TESTE 5 — ThemeSettings (UI Específica)", () => {
    const spec = {
      projectIntent: "saas",
      entities: [
        { name: "ThemeSettings" }
      ],
      pages: [
        { 
          slug: "config", 
          sections: [{ kind: "settings-form", entity: "themesettings" }] 
        }
      ]
    };
    const r = auditProjectCompleteness(spec, { intent: "saas" });
    const findings = r.findings.filter(f => f.code === "ENTITY_WITHOUT_CRUD");
    
    // Deve passar pois settings-form é reconhecido como CRUD para CONFIG_ENTITY
    expect(findings.some(f => f.entity === "themesettings")).toBe(false);
  });

  // TESTE 10: Falso Positivo Identificado
  it("TESTE 10 — Falso Positivo: deals, datasets", () => {
    const spec = {
      projectIntent: "saas",
      entities: [
        { name: "deals" },    // Negócio real, mas muitas vezes interpretado como "transacional/auxiliar"
        { name: "datasets" }  // Pode ser CONFIG ou SYSTEM dependendo do contexto
      ],
      pages: []
    };
    const r = auditProjectCompleteness(spec, { intent: "saas" });
    const findings = r.findings.filter(f => f.code === "ENTITY_WITHOUT_CRUD");

    // Ambos falham hoje porque não batem em nenhuma regra de exclusão
    expect(findings.some(f => f.entity === "deals")).toBe(true);
    expect(findings.some(f => f.entity === "datasets")).toBe(true);
  });
});
