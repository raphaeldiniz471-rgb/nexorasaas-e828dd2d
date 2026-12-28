import { describe, expect, it } from "vitest";
import { compileEntitySchema, parseRequirements } from "../structure";
import { nativeSemanticPlan } from "./semantic-contract";
import { withNativeBusiness } from "./native-business";
import { deliveryChecks, deliveryReport, readDeliverySemantic, type DeliveryInput } from "./delivery-report";

const P = `SaaS PetNexus para pet shop.
Tutores (Nome, Telefone)
Pets (Nome, Espécie, Tutor responsável)
Consultas (Pet atendido, Data, Status: Agendada, Realizada)
Envie um WhatsApp automático ao tutor um dia antes da consulta.
Telas: Tutores, Pets, Consultas`;
const input = (p = P, over: Partial<DeliveryInput> = {}): DeliveryInput => {
  const plan = withNativeBusiness(nativeSemanticPlan(parseRequirements(p), p), p);
  return { brand: "PetNexus", prompt: p, requirements: plan.requirements, semantic: plan.semantic, sql: compileEntitySchema("pet", plan.requirements.entities), planner: "native", tables: null, ...over };
};

describe("Bloco 3: conferência e relatório de entrega", () => {
  it("lista cadastros, vínculos e telas que o contrato realmente contém", () => {
    const r = deliveryReport(input());
    expect(r.text).toContain("Cadastros criados (3)");
    expect(r.text).toContain("Pets → Tutores (campo Tutor responsável)");
    expect(r.text).toContain("Consultas → Pets (campo Pet atendido)");
    expect(r.text).toMatch(/Consultas — 3 campos · calendário/);
    expect(r.failed).toBe(0);
  });
  it("recurso pedido e não instalado aparece como não ativado, nunca como entregue", () => {
    const r = deliveryReport(input());
    expect(r.text).toContain("Pedido, mas não ativado");
    expect(r.text).not.toContain("Automações entre cadastros");
  });
  it("nunca declara testes executados e marca o banco como não conferido sem projeto", () => {
    const r = deliveryReport(input());
    expect(r.text).toContain("Nenhum registro de teste foi gravado");
    expect(r.checks.find((c) => c.label === "Tabelas no banco")?.ok).toBeNull();
  });
  it("tabela sem proteção por dono reprova a conferência", () => {
    const d = input();
    const c = deliveryChecks({ ...d, sql: d.sql.replace(/alter table \S+ enable row level security;?/, "") });
    expect(c[0]?.ok).toBe(false);
  });
  it("cadastro sem tela e tela pedida ausente são apontados pelo nome", () => {
    const d = input();
    const semantic = { ...d.semantic, screens: d.semantic.screens.filter((s) => s.entity !== "pets") };
    const c = deliveryChecks({ ...d, semantic });
    expect(c.find((x) => x.label === "Todo cadastro tem tela")?.detail).toContain("Pets");
    expect(c.find((x) => x.label.startsWith("Telas listadas"))?.detail).toContain("Pets");
  });
  it("tabela esperada fora do registro de criação reprova; todas registradas aprovam", () => {
    const d = input();
    expect(deliveryChecks({ ...d, tables: { expected: ["sx_a_pets", "sx_a_tutores"], applied: ["sx_a_pets"] } }).at(-1)?.ok).toBe(false);
    expect(deliveryChecks({ ...d, tables: { expected: ["sx_a_pets"], applied: ["sx_a_pets", "sx_a_x"] } }).at(-1)?.ok).toBe(true);
  });
  it("contrato salvo fora do formato ainda gera relatório, avisando o que ficou sem conferência", () => {
    const d = input(), b = d.semantic.business;
    for (const raw of [{ ...d.semantic, business: { ...b, requirements: undefined } }, { ...d.semantic, extra: 1 }, { screens: [{ label: "Pets", access: "authenticated", entity: "pets" }, null, 7] }, null, "x"]) {
      const read = readDeliverySemantic(raw);
      expect(read.partial).toBe(true);
      const r = deliveryReport({ ...d, semantic: read.semantic, partial: true });
      expect(r.text).toContain("Cadastros criados (3)");
      expect(r.text).toContain("não pôde ser lido por inteiro");
      expect(r.text).not.toContain("Vínculos entre cadastros (2)");
      expect(r.checks.find((c) => c.label === "Vínculos e automações")?.ok).toBeNull();
    }
    expect(readDeliverySemantic(d.semantic)).toEqual({ semantic: d.semantic, partial: false });
  });
  it("vínculo para cadastro ou campo inexistente, ou do cadastro com ele mesmo, reprova", () => {
    const d = input(), b = d.semantic.business;
    if (!b) throw new Error("sem contrato");
    const first = b.relations[0];
    if (!first) throw new Error("sem vínculo");
    const swap = (r: typeof first) => ({ ...d, semantic: { ...d.semantic, business: { ...b, relations: [r, ...b.relations.slice(1)] } } });
    for (const r of [{ ...first, to: "Fantasma" }, { ...first, from: { ...first.from, field: "Fantasma" } }, { ...first, to: first.from.entity }])
      expect(deliveryChecks(swap(r)).find((c) => c.label.startsWith("Vínculos"))?.ok).toBe(false);
  });
});
