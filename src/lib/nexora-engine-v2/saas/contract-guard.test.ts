import { describe, it, expect } from "vitest";
import { guardRequirements, guardSchemaSql, repairPrompt } from "./contract-guard";
import { compileEntitySchema, parseRequirements } from "../structure";

const good = { entities: [{ slug: "clientes", label: "Clientes", singular: "Cliente", fields: [
  { name: "nome", label: "Nome", type: "text" as const, required: true },
  { name: "valor", label: "Valor", type: "money" as const, required: false },
  { name: "etapa", label: "Etapa", type: "status" as const, required: false, options: ["Lead", "Fechado"] },
] }], routes: [{ path: "clientes", view: "entity:clientes", label: "Clientes", auth: true }] };

describe("guardião de contrato SaaS", () => {
  it("aprova planta válida e o SQL compilado dela", () => {
    expect(guardRequirements(good).ok).toBe(true);
    expect(guardSchemaSql(compileEntitySchema("crm", good.entities)).ok).toBe(true);
  });
  it("reprova dinheiro como texto", () => {
    const bad = structuredClone(good); bad.entities[0].fields[1].type = "text" as never;
    expect(guardRequirements(bad).issues.map((i) => i.code)).toContain("MONEY_AS_TEXT");
  });
  it("reprova status sem etapas e rota órfã", () => {
    const bad = structuredClone(good); delete (bad.entities[0].fields[2] as { options?: string[] }).options;
    bad.routes.push({ path: "x", view: "entity:faturas", label: "X", auth: true });
    const codes = guardRequirements(bad).issues.map((i) => i.code);
    expect(codes).toEqual(expect.arrayContaining(["STATUS_NO_OPTIONS", "ROUTE_NO_ENTITY"]));
  });
  it("reprova tabela sem RLS e SQL destrutivo", () => {
    const sql = compileEntitySchema("crm", good.entities).replace(/alter table [^;]+;/, "") + "\ndrop table public.x;";
    const codes = guardSchemaSql(sql).issues.map((i) => i.code);
    expect(codes).toEqual(expect.arrayContaining(["NO_RLS", "FORBIDDEN_SQL"]));
  });
  it("planta lida de prompt real passa no guardião de SQL", () => {
    const r = parseRequirements("SaaS de CRM com Clientes (nome, email, valor) e Faturas (cliente, total, vencimento)");
    if (r.entities.length) expect(guardSchemaSql(compileEntitySchema("crm", r.entities)).ok).toBe(true);
  });
  it("gera reparo cirúrgico", () => {
    expect(repairPrompt([{ code: "NO_RLS", where: "t", fix: "Ative RLS." }])).toBe("- [NO_RLS] t: Ative RLS.");
  });
});
