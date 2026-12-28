import { describe, expect, it } from "vitest";
import { screenCompositionSchema, nativeSemanticPlan, normalizeSemanticPlan } from "./semantic-contract";
import { compileSemanticApp } from "./visual-compiler";
import { parseRequirements } from "../structure";
import type { z } from "zod";

const prompt = "LocaMaq Elite. Equipamentos (Nome, Horímetro, Status).";
function composition(): z.infer<typeof screenCompositionSchema> {
  return {
    version: "nexora.composition.v1", topology: "Mesa de operação da frota", density: "compact",
    zones: [
      { id: "root", parent: null, layout: "split", columns: 3, span: 1, content: "container" },
      { id: "frota", parent: "root", layout: "flow", columns: 1, span: 2, content: "records" },
      { id: "leituras", parent: "root", layout: "grid", columns: 1, span: 1, content: "metrics" },
    ],
    metrics: [{ id: "horimetro_medio", entity: "Equipamentos", title: "Horímetro médio", unit: "h", numerator: { operation: "average", field: "Horímetro" }, denominator: null }],
    facets: [{ field: "Status", values: ["Disponível"] }], inspector: { fields: ["Nome", "Horímetro"] },
  };
}
function manifest(c: unknown = composition()) {
  const native = nativeSemanticPlan(parseRequirements(prompt), prompt).semantic;
  return {
    ...native,
    entities: [{ label: "Equipamentos", singular: "Equipamento", view: "table", fields: [
      { label: "Nome", type: "text", required: true, options: null },
      { label: "Horímetro", type: "number", required: false, options: null },
      { label: "Status", type: "status", required: false, options: ["Disponível", "Locado"] },
    ] }], dashboard: [],
    screens: native.screens.map((s) => s.entity ? { ...s, entity: "Equipamentos", composition: c } : s),
  };
}

describe("contrato composicional aditivo", () => {
  it("preserva horímetro numérico e composição contextual até o HTML salvo", () => {
    const r = normalizeSemanticPlan(manifest(), prompt);
    if (!r.ok) throw new Error(r.issues.join("; "));
    expect(r.plan.requirements.entities[0]?.fields.find((f) => f.name === "horimetro")?.type).toBe("number");
    const html = compileSemanticApp({ brand: "LocaMaq Elite", prompt, plan: r.plan });
    const data = html?.match(/id="nx-data">([\s\S]*?)<\/script>/)?.[1];
    if (!data) throw new Error("Contrato não persistido");
    expect(JSON.parse(data).semantic.screens.find((s: { entity: string | null }) => s.entity)?.composition).toEqual(composition());
  });
  it("aceita contratos antigos sem composição", () => {
    const m = manifest();
    m.screens = m.screens.map(({ composition: _c, ...s }) => s);
    expect(normalizeSemanticPlan(m, prompt).ok).toBe(true);
  });
  it("recusa métricas de campo inexistente", () => {
    const c = composition(); const m = c.metrics[0]; if (!m) throw new Error("Métrica ausente");
    m.numerator.field = "Combustível";
    expect(normalizeSemanticPlan(manifest(c), prompt).ok).toBe(false);
  });
  it("recusa agregação numérica de texto", () => {
    const c = composition(); const m = c.metrics[0]; if (!m) throw new Error("Métrica ausente");
    m.numerator.field = "Nome";
    expect(normalizeSemanticPlan(manifest(c), prompt).ok).toBe(false);
  });
  it("aceita razão de agregações tipadas sem expressão executável", () => {
    const c = composition(); const m = c.metrics[0]; if (!m) throw new Error("Métrica ausente");
    m.numerator = { operation: "sum", field: "Horímetro" };
    m.denominator = { operation: "count", field: null };
    expect(normalizeSemanticPlan(manifest(c), prompt).ok).toBe(true);
  });
  it("recusa ciclos e zonas órfãs", () => {
    const c = composition(); const z = c.zones[0]; if (!z) throw new Error("Raiz ausente");
    z.parent = "root";
    expect(normalizeSemanticPlan(manifest(c), prompt).ok).toBe(false);
    z.parent = "ausente";
    expect(normalizeSemanticPlan(manifest(c), prompt).ok).toBe(false);
  });
  it("recusa duas raízes e largura acima do pai", () => {
    const c = composition(); const z = c.zones[1]; if (!z) throw new Error("Zona ausente");
    z.parent = null;
    expect(normalizeSemanticPlan(manifest(c), prompt).ok).toBe(false);
    z.parent = "root"; z.span = 4;
    expect(normalizeSemanticPlan(manifest(c), prompt).ok).toBe(false);
  });
  it("recusa opções de filtro não existentes", () => {
    const c = composition(); const f = c.facets[0]; if (!f) throw new Error("Filtro ausente");
    f.values = ["Inventado"];
    expect(normalizeSemanticPlan(manifest(c), prompt).ok).toBe(false);
  });
  it("recusa ficha com campo inexistente", () => {
    const c = composition(); c.inspector = { fields: ["Senha"] };
    expect(normalizeSemanticPlan(manifest(c), prompt).ok).toBe(false);
  });
  it("recusa composição de dados em tela pública", () => {
    const m = manifest(); const s = m.screens.find((s) => s.access === "public");
    if (!s) throw new Error("Tela pública ausente");
    s.composition = composition();
    expect(normalizeSemanticPlan(m, prompt).ok).toBe(false);
  });
  it("recusa código, constantes de cálculo e árvore acima do limite", () => {
    expect(screenCompositionSchema.safeParse({ ...composition(), topology: "<script>alert(1)</script>" }).success).toBe(false);
    expect(screenCompositionSchema.safeParse({ ...composition(), formula: "eval(1)" }).success).toBe(false);
    const c = composition(); c.zones = Array.from({ length: 25 }, (_, n) => ({ id: `zone_${n}`, parent: null, layout: "grid", columns: 1, span: 1, content: "container" }));
    expect(screenCompositionSchema.safeParse(c).success).toBe(false);
  });
});