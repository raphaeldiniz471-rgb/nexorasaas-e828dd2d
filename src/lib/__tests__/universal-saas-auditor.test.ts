import { describe, it, expect } from "bun:test";
import {
  AUDIT_CLIENTS,
  runClientPipeline,
  runUniversalSaasAudit,
  renderUniversalSaasQualityReport,
} from "../universal-saas-auditor.server";
import { allAuditTests, jaccard } from "../universal-saas-audit.manifest";

const audit = runUniversalSaasAudit();

describe("UNIVERSAL_SAAS_AUDITOR — execução real do pipeline", () => {
  it("gera um produto por cliente simulado, com QA aprovado", () => {
    expect(audit.generatedProducts.length).toBe(AUDIT_CLIENTS.length);
    for (const p of audit.generatedProducts) {
      expect(p.entities.length).toBeGreaterThan(0);
      expect(p.tables.length).toBeGreaterThan(0);
      expect(p.qaStatus).toBe("APPROVED");
    }
  });

  it("todo teste tem cenário, comportamento esperado/obtido, evidência e agente", () => {
    const tests = allAuditTests(audit);
    expect(tests.length).toBeGreaterThan(50);
    for (const t of tests) {
      expect(t.scenario.length).toBeGreaterThan(5);
      expect(t.expectedBehavior.length).toBeGreaterThan(5);
      expect(t.actualBehavior.length).toBeGreaterThan(1);
      expect(t.responsibleAgent.length).toBeGreaterThan(3);
    }
  });
});

describe("Personalização entre clientes do mesmo nicho", () => {
  const premium = runClientPipeline(AUDIT_CLIENTS.find((c) => c.id === "academia-premium")!);
  const bairro = runClientPipeline(AUDIT_CLIENTS.find((c) => c.id === "academia-bairro")!);

  it("duas academias com necessidades diferentes recebem estruturas diferentes", () => {
    expect(jaccard(premium.product.entities, bairro.product.entities)).toBeLessThan(0.6);
    expect(jaccard(premium.product.tables, bairro.product.tables)).toBeLessThan(0.6);
  });

  it("dashboards, fluxos e textos diferem", () => {
    expect(premium.product.dashboardWidgets.join()).not.toBe(bairro.product.dashboardWidgets.join());
    expect(premium.product.workflows.join()).not.toBe(bairro.product.workflows.join());
    expect(premium.product.landingHeadline).not.toBe(bairro.product.landingHeadline);
  });

  it("nenhum teste de personalização falha", () => {
    expect(audit.personalizationTests.filter((t) => t.status === "failed")).toEqual([]);
  });
});

describe("Anti-template fixo e estrutura dinâmica de páginas", () => {
  it("a sequência de blocos da landing muda conforme o produto", () => {
    const seqs = new Set(audit.generatedProducts.map((p) => p.landingBlocks.join(">")));
    expect(seqs.size).toBeGreaterThanOrEqual(Math.ceil(audit.generatedProducts.length * 0.5));
  });

  it("cada SaaS tem assinatura estrutural única", () => {
    const fps = new Set(audit.generatedProducts.map((p) => p.fingerprint));
    expect(fps.size).toBe(audit.generatedProducts.length);
  });

  it("todo bloco de página tem justificativa e evidência", () => {
    const failed = audit.pageStructureTests.filter((t) => t.status === "failed");
    expect(failed).toEqual([]);
  });
});

describe("Negócio, banco e segurança dos SaaS gerados", () => {
  it("nenhuma falha crítica de segurança/multi-tenant", () => {
    expect(audit.securityTests.filter((t) => t.status === "failed")).toEqual([]);
  });

  it("regras de negócio e QA validados por cliente", () => {
    expect(audit.businessTests.filter((t) => t.status === "failed")).toEqual([]);
  });
});

describe("Relatório final", () => {
  it("gera o UNIVERSAL SAAS QUALITY REPORT com notas e veredito", () => {
    const report = renderUniversalSaasQualityReport(audit);
    expect(report).toContain("UNIVERSAL SAAS QUALITY REPORT");
    expect(report).toContain("Personalização:");
    expect(report).toContain(audit.approved ? "APROVADO" : "REPROVADO");
  });

  it("aprova o Nexora somente sem bloqueadores e com nota >= 7", () => {
    expect(audit.blockers).toEqual([]);
    expect(audit.finalScore.overall).toBeGreaterThanOrEqual(7);
    expect(audit.approved).toBe(true);
  });
});
