import { describe, it, expect } from "bun:test";
import {
  runProductReasoning,
  auditProductBlueprint,
  assertComponentAllowed,
  filterJustifiedBlocks,
} from "../product-reasoning-engine.server";
import { buildProjectIntent } from "../ui-intent-composer.server";
import type { ProductBlueprintManifest } from "../product-blueprint.manifest";

const md = {
  identity: {
    name: "PetFlow",
    niche: "petshop",
    goal: "organizar agendamentos e controlar o financeiro do petshop",
    problem: "falta de controle financeiro; agenda em papel gera furos",
    audience: "donos de petshop de bairro",
    description: "Sistema de gestão para petshops",
    business: "petshop",
  },
  features: { modules: ["Agendamentos", "Financeiro", "Clientes"], custom: "" },
  rules: { automations: ["Lembrete de banho por WhatsApp"], ai: [] },
  integrations: [{ service: "WhatsApp" }],
  users: { profiles: ["Proprietário", "Atendente"] },
  dashboards: ["Proprietário"],
  landing: { enabled: true, pages: [], elements: [] },
  branding: { styles: ["moderno"], palette: "azul", typography: "Inter" },
};

describe("Product Reasoning Engine", () => {
  it("gera blueprint com decisões justificadas a partir do Documento Mestre", () => {
    const bp = runProductReasoning({ masterDocument: md })!;
    expect(bp.source).toBe("master_document");
    expect(bp.essentialModules.length).toBe(3);
    for (const m of bp.essentialModules) {
      expect(m.why.length).toBeGreaterThan(0);
      expect(m.evidence.length).toBeGreaterThan(0);
      expect(m.users.length).toBeGreaterThan(0);
      expect(m.pain.length).toBeGreaterThan(0);
    }
    expect(bp.criticalFlows.length).toBeGreaterThan(0);
    expect(bp.reasoningHistory.length).toBeGreaterThan(5);
  });

  it("retorna null sem Documento Mestre", () => {
    expect(runProductReasoning({})).toBeNull();
  });

  it("auditProductBlueprint aprova blueprint íntegro", () => {
    const audit = auditProductBlueprint(runProductReasoning({ masterDocument: md }));
    expect(audit.errors).toEqual([]);
    expect(audit.ok).toBe(true);
  });

  it("auditProductBlueprint bloqueia blueprint ausente", () => {
    const audit = auditProductBlueprint(null);
    expect(audit.ok).toBe(false);
    expect(audit.errors[0]).toContain("PRODUCT_BLUEPRINT_MISSING");
  });

  it("auditProductBlueprint bloqueia módulo sem evidence e fluxo sem why", () => {
    const bp = runProductReasoning({ masterDocument: md })! as ProductBlueprintManifest;
    bp.essentialModules[0].evidence = [];
    bp.criticalFlows[0].why = "";
    const audit = auditProductBlueprint(bp);
    expect(audit.ok).toBe(false);
    expect(audit.errors.some((e) => e.includes("falta why ou evidence"))).toBe(true);
  });

  it("bloqueia componente genérico sem why/evidence e módulo inexistente", () => {
    const bp = runProductReasoning({ masterDocument: md })!;
    expect(assertComponentAllowed({ kind: "hero" }, bp).allowed).toBe(false);
    expect(
      assertComponentAllowed({ kind: "crud", why: "x", evidence: ["y"], module: "Estoque" }, bp).allowed,
    ).toBe(false);
    expect(
      assertComponentAllowed({ kind: "crud", why: "x", evidence: ["y"], module: "Financeiro" }, bp).allowed,
    ).toBe(true);
  });

  it("filterJustifiedBlocks remove blocos sem justificativa", () => {
    const bp = runProductReasoning({ masterDocument: md })!;
    const r = filterJustifiedBlocks(
      [{ kind: "a" }, { kind: "b", why: "w", evidence: ["e"] }],
      bp,
    );
    expect(r.kept.length).toBe(1);
    expect(r.blocked.length).toBe(1);
  });

  it("UI Composer consome módulos do Blueprint, não do MD bruto", () => {
    const bp = runProductReasoning({ masterDocument: md })!;
    bp.essentialModules = bp.essentialModules.filter((m) => m.module !== "clientes");
    const intent = buildProjectIntent({ masterDocument: md, productBlueprint: bp })!;
    expect(intent.modules).toEqual(["Agendamentos", "Financeiro"]);
  });

  it("compatibilidade: sem blueprint, intent segue o Documento Mestre", () => {
    const intent = buildProjectIntent({ masterDocument: md })!;
    expect(intent.modules).toEqual(["Agendamentos", "Financeiro", "Clientes"]);
  });
});
