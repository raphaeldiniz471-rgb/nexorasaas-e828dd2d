import { describe, expect, it } from "bun:test";
import { requiresDiscoveryInterview, classifyProjectIntent } from "../project-intent-classifier";
import { buildSiteMasterAnswers, detectSiteKind } from "../site-auto-master.server";
import { buildMasterDocumentFromAnswers, auditMasterDocument } from "../master-document.server";

describe("site flow — sem entrevista", () => {
  const sites = [
    "Crie um site institucional para uma clínica odontológica em Curitiba",
    "Landing page para captura de leads de uma academia",
    "Quero um portfólio de fotógrafo",
    "Crie um blog de receitas",
    "Página de vendas de um ebook de finanças",
    "Site para meu restaurante italiano",
  ];
  for (const p of sites) {
    it(`site direto: "${p}"`, () => {
      expect(requiresDiscoveryInterview(p)).toBe(false);
    });
  }

  const systems = [
    "Crie um SaaS de gestão para clínicas",
    "CRM de vendas com funil e permissões",
    "ERP para indústria",
    "Marketplace de prestadores de serviço",
    "Aplicativo para alunos de academia",
  ];
  for (const p of systems) {
    it(`entrevista obrigatória: "${p}"`, () => {
      expect(requiresDiscoveryInterview(p)).toBe(true);
    });
  }

  it("e-commerce simples não entrevista; complexo entrevista", () => {
    expect(requiresDiscoveryInterview("Loja online de camisetas com carrinho e checkout")).toBe(false);
    expect(requiresDiscoveryInterview("E-commerce multi-tenant com assinaturas e permissões")).toBe(true);
  });

  it("detecta subtipo do site", () => {
    expect(detectSiteKind("Crie um blog de tecnologia")).toBe("blog");
    expect(detectSiteKind("portfólio de designer")).toBe("portfolio");
    expect(detectSiteKind("landing page de captura")).toBe("landing");
  });

  it("Documento Mestre automático é válido para site", () => {
    const answers = buildSiteMasterAnswers("Crie um site institucional para a clínica OdontoVida em Curitiba");
    const doc = buildMasterDocumentFromAnswers(answers);
    const audit = auditMasterDocument(doc);
    expect(audit.valid).toBe(true);
    expect(doc.landing.enabled).toBe(true);
    expect(doc.landing.pages.length).toBeGreaterThan(2);
    expect(doc.users.profiles.length).toBeGreaterThan(0);
    expect(classifyProjectIntent("Crie um site institucional")).toBe("web");
  });
});
