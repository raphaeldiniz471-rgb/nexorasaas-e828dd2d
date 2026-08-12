import { describe, it, expect } from "vitest";
import { auditProjectContamination } from "../project-context-contamination-auditor.server";

describe("SaaS Contamination Auditor - Context Analysis", () => {
  it("TESTE 1: APPLICATION financeira com tokens isolados (SAFE)", async () => {
    const spec = {
      projectIntent: "application",
      entities: [
        { name: "billing", fields: ["amount", "status"] },
        { name: "subscription", fields: ["plan", "expires_at"] }
      ]
    };
    const result = await auditProjectContamination("application", spec);
    expect(result.level).not.toBe("CONTAMINATED");
    expect(result.ok).toBe(true);
  });

  it("TESTE 2: APPLICATION de cobrança com muitos tokens mas sem estrutura SaaS (WARNING/SAFE)", async () => {
    const spec = {
      projectIntent: "application",
      entities: [
        { name: "pricing", fields: [] },
        { name: "invoices", fields: [] },
        { name: "subscriptions", fields: [] },
        { name: "payments", fields: [] }
      ]
    };
    const result = await auditProjectContamination("application", spec);
    expect(result.level).toBe("SAFE");
    expect(result.ok).toBe(true);
  });

  it("TESTE 3: APPLICATION simples (SAFE)", async () => {
    const spec = {
      projectIntent: "application",
      entities: [{ name: "task" }]
    };
    const result = await auditProjectContamination("application", spec);
    expect(result.level).toBe("SAFE");
    expect(result.ok).toBe(true);
  });

  it("TESTE 4: APPLICATION contaminada com Landing Page + Componentes SAAS (BLOCK)", async () => {
    const spec = {
      projectIntent: "application",
      blueprint: {
        pages: [
          { slug: "home", type: "landing", sourcePipeline: "SAAS" },
          { 
            slug: "dashboard", 
            type: "dashboard",
            sections: [{ kind: "pricing_table", sourcePipeline: "SAAS" }]
          }
        ]
      }
    };
    const result = await auditProjectContamination("application", spec);
    expect(result.level).toBe("CONTAMINATED");
    expect(result.ok).toBe(false);
  });

  it("TESTE 5: APPLICATION com tokens em strings de usuário (SAFE/WARNING)", async () => {
    const spec = {
      projectIntent: "application",
      description: "Um sistema para gerenciar pricing e subscriptions de clientes."
    };
    const result = await auditProjectContamination("application", spec);
    expect(result.ok).toBe(true);
  });

  it("TESTE 6: APPLICATION com evidência direta de Pipeline SAAS (BLOCK)", async () => {
    const spec = {
      projectIntent: "application",
      meta: { sourcePipeline: "SAAS" }
    };
    const result = await auditProjectContamination("application", spec);
    expect(result.level).toBe("CONTAMINATED");
    expect(result.ok).toBe(false);
  });

  it("TESTE 7: APPLICATION limpa (SAFE)", async () => {
    const spec = { projectIntent: "application", entities: [] };
    const result = await auditProjectContamination("application", spec);
    expect(result.level).toBe("SAFE");
    expect(result.ok).toBe(true);
  });
});