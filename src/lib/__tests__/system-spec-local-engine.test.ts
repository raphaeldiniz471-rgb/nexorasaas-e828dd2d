/// <reference types="bun-types" />
// @ts-ignore - bun:test resolved at runtime by bun test
import { describe, it, expect } from "bun:test";
import { generateSystemSpecLocal } from "../system-spec-local-engine.server";
import { validateSystemSpec } from "../system-spec-validator.server";
import { SystemSpecSchema } from "../system-spec.server";

const CATEGORIES = ["saas", "ecommerce", "dashboard", "marketplace", "internal"] as const;

describe("system-spec-local-engine", () => {
  for (const cat of CATEGORIES) {
    it(`gera spec válido para ${cat}`, () => {
      const spec = generateSystemSpecLocal("teste", cat);
      expect(SystemSpecSchema.safeParse(spec).success).toBe(true);
      expect(spec.entities.length).toBeGreaterThan(0);
      expect(spec.flows.length).toBeGreaterThan(0);
      for (const e of spec.entities) expect(e.fields.length).toBeGreaterThan(0);
      expect(validateSystemSpec(spec).ok).toBe(true);
    });
  }

  it("fallback para SaaS quando categoria é desconhecida", () => {
    const spec = generateSystemSpecLocal("x", "categoria_inexistente");
    expect(spec.systemType).toBe("saas");
    expect(validateSystemSpec(spec).ok).toBe(true);
  });

  it("fallback para SaaS quando categoria é undefined", () => {
    const spec = generateSystemSpecLocal("x");
    expect(spec.systemType).toBe("saas");
    expect(spec.entities.length).toBeGreaterThan(0);
  });

  it("nunca retorna spec vazio mesmo com prompt vazio", () => {
    for (const cat of CATEGORIES) {
      const spec = generateSystemSpecLocal("", cat);
      expect(spec.entities.length).toBeGreaterThan(0);
      expect(spec.states.length).toBeGreaterThan(0);
    }
  });

  it("não reutiliza o prompt como conteúdo final do sistema", () => {
    const prompt = "Criar um SaaS de gestão de clientes com login, usuários e planos";
    const spec = generateSystemSpecLocal(prompt, "saas");
    expect(spec.intention.summary).not.toContain(prompt);
    expect(spec.intention.business).not.toContain("Criar um SaaS");
    expect(JSON.stringify(spec)).not.toContain(`\"${prompt}\"`);
  });

  it("ecommerce tem entidades de domínio obrigatórias", () => {
    const spec = generateSystemSpecLocal("loja", "ecommerce");
    const names = spec.entities.map((e) => e.name);
    expect(names).toContain("products");
    expect(names).toContain("orders");
  });

  it("saas genérico não injeta assinaturas/planos/faturamento", () => {
    const spec = generateSystemSpecLocal("app", "saas");
    const names = spec.entities.map((e) => e.name);
    expect(names).not.toContain("subscriptions");
    expect(names).not.toContain("plans");
    expect(names).not.toContain("invoices");
  });

  it("saas veterinário: nicho é detectado (entidades clínicas vêm via ProjectBlueprint)", () => {
    const spec = generateSystemSpecLocal("Criar SaaS para clínica veterinária com pets, tutores, consultas, vacinas", "saas");
    expect(spec.intention.niche).toBe("veterinária");
    const names = spec.entities.map((e) => e.name);
    // Sem blueprint, engine local só injeta módulos SaaS base — nunca templates
    // hardcoded (VetFlow Pro). Domínio clínico entra via resolveBlueprint → generateSystemSpecLocal(prompt, cat, blueprint).
    expect(names).not.toContain("subscriptions");
    expect(names).not.toContain("plans");
  });

});
