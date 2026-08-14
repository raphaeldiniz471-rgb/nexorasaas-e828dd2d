
import { describe, it, expect } from "vitest";
import { auditProjectCompleteness } from "../project-completeness-auditor.server";

describe("INTEGRATION TEST: Semantic Contextual ENTITY_WITHOUT_CRUD", () => {

  // TESTE A: Business Entity real sem UI
  it("TESTE A — Customer sem UI (BLOCK)", () => {
    const spec = {
      projectIntent: "saas",
      entities: [{ name: "Customer" }],
      pages: []
    };
    const r = auditProjectCompleteness(spec, { intent: "saas" });
    expect(r.findings.some(f => f.entity === "customer" && f.code === "ENTITY_WITHOUT_CRUD")).toBe(true);
  });

  // TESTE B: Business Entity com UI
  it("TESTE B — Customer com CRUD (PASS)", () => {
    const spec = {
      projectIntent: "saas",
      entities: [{ name: "Customer" }],
      pages: [{
        slug: "any-slug",
        sections: [{ kind: "table", entity: "Customer" }]
      }]
    };
    const r = auditProjectCompleteness(spec, { intent: "saas" });
    expect(r.findings.some(f => f.entity === "customer")).toBe(false);
  });

  // TESTE C: Entidade Analítica em Chart
  it("TESTE C — RevenueSummary em chart (PASS/ANALYTICS)", () => {
    const spec = {
      projectIntent: "saas",
      entities: [{ name: "RevenueSummary" }], // "Summary" expandido no regex
      pages: [{
        slug: "dash",
        sections: [{ kind: "chart-line", props: { dataSource: "RevenueSummary" } }]
      }]
    };
    const r = auditProjectCompleteness(spec, { intent: "saas" });
    expect(r.findings.some(f => f.entity === "revenuesummary")).toBe(false);
  });

  // TESTE D: Settings com UI Contextual
  it("TESTE D — ThemeSettings em Config com settings-form (PASS)", () => {
    const spec = {
      projectIntent: "saas",
      entities: [{ name: "ThemeSettings" }],
      pages: [{
        slug: "configuracoes",
        sections: [{ kind: "settings-form", entity: "ThemeSettings" }]
      }]
    };
    const r = auditProjectCompleteness(spec, { intent: "saas" });
    expect(r.findings.some(f => f.entity === "themesettings")).toBe(false);
  });

  // TESTE F: Analytics Somente Leitura
  it("TESTE F — Analytics somente leitura (PASS)", () => {
    const spec = {
      projectIntent: "saas",
      entities: [{ name: "MonthlyAnalytics" }],
      pages: []
    };
    const r = auditProjectCompleteness(spec, { intent: "saas" });
    expect(r.findings.some(f => f.entity === "monthlyanalytics")).toBe(false);
  });

  // TESTE L: Entidade Programática em Application
  it("TESTE L — Entidade com ServerFunction vinculada em Application (PASS)", () => {
    const spec = {
      projectIntent: "application",
      entities: [{ name: "JobQueue" }],
      backend: {
        serverFunctions: [{ name: "processJobQueue", description: "Processes entries in JobQueue" }]
      },
      pages: []
    };
    const r = auditProjectCompleteness(spec, { intent: "application" });
    expect(r.findings.some(f => f.entity === "jobqueue")).toBe(false);
  });

  // TESTE M: ServerFunction genérica (FAIL/BLOCK)
  it("TESTE M — ServerFunction genérica sem relação (BLOCK)", () => {
    const spec = {
      projectIntent: "application",
      entities: [{ name: "Customer" }],
      backend: {
        serverFunctions: [{ name: "sendEmail", description: "Sends a generic email" }]
      },
      pages: []
    };
    const r = auditProjectCompleteness(spec, { intent: "application" });
    expect(r.findings.some(f => f.entity === "customer")).toBe(true);
  });
});
