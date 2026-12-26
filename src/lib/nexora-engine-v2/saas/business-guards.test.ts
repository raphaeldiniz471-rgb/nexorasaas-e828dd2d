import { describe, expect, it } from "vitest";
import type { Requirements } from "../structure";
import { parseRequirements } from "../structure";
import { nativeGuards, validateGuards, withGuards } from "./business-guards";
import { businessBindings, guardViolation } from "./business-execution";
import { nativeSemanticPlan } from "./semantic-contract";
import { withNativeBusiness } from "./native-business";
import { validateSemantic } from "./semantic-contract";

const PROMPT = `Crie o Caixa Certo: sistema de vendas.
Vendas (Cliente, Valor: dinheiro, Valor do desconto: dinheiro, Quantidade: número, Data do pedido: data, Data de entrega: data, Status: Aberto, Pago, Entregue, Cancelado).
O valor do desconto não pode ser maior que o valor.
A quantidade deve ser maior que zero.
A data de entrega não pode ser anterior à data do pedido.
Depois de entregue a venda não pode ser alterada nem excluída.
O status da venda não pode voltar de Pago para Aberto.
Clientes não podem ser excluídos.`;

const plan = () => withNativeBusiness(nativeSemanticPlan(parseRequirements(PROMPT), PROMPT), PROMPT);
const guards = (req: Requirements) => nativeGuards(req, PROMPT);

describe("regras de registro lidas do pedido", () => {
  it("lê limites entre campos, contra número, datas, trava e ordem de etapa", () => {
    const req = plan().requirements, read = guards(req);
    expect(read.guards.map((g) => g.kind)).toEqual(["check", "check", "check", "lock", "forward"]);
    expect(read.guards[0]).toMatchObject({ left: "Valor do desconto", operator: "lte", right: { field: "Valor", literal: null } });
    expect(read.guards[1]).toMatchObject({ left: "Quantidade", operator: "gt", right: { field: null, literal: 0 } });
    expect(read.guards[2]).toMatchObject({ left: "Data de entrega", operator: "gte", right: { field: "Data do pedido" } });
    expect(read.guards[3]).toMatchObject({ when: { field: "Status", value: "Entregue" }, edit: true, remove: true });
    expect(read.guards[4]).toMatchObject({ field: "Status", from: "Pago", to: "Aberto" });
    expect(read.unresolved.map((u) => u.clause)).toEqual(["Clientes não podem ser excluídos."]);
  });

  it("o contrato nativo passa pela validação e avisa a regra que não ativou", () => {
    const p = plan();
    expect(validateSemantic(p.semantic, p.requirements, PROMPT)).toEqual([]);
    expect(p.semantic.business?.guards).toHaveLength(5);
    expect(p.semantic.business?.requirements.some((r) => r.status === "unsupported" && /Regra não ativada/.test(r.question ?? ""))).toBe(true);
  });

  it("recusa ou aceita cada gravação como o pedido manda", () => {
    const p = plan(), g = businessBindings(p.semantic.business, p.requirements).guards;
    const base = { id: "1", cliente: "Ana", valor: 100, valor_do_desconto: 10, quantidade: 1, data_do_pedido: "2026-01-10", data_de_entrega: "2026-01-12", status: "Aberto" };
    const broken = (next: Record<string, unknown> | null, prev: Record<string, unknown> | null, op: "put" | "del" = "put") => g.filter((x) => guardViolation(x, op, next, prev)).map((x) => x.message);
    expect(Object.keys(base).every((k) => k === "id" || p.requirements.entities[0]?.fields.some((f) => f.name === k))).toBe(true);
    expect(broken(base, null)).toEqual([]);
    expect(broken({ ...base, valor_do_desconto: 100.01 }, null)).toEqual(["Valor do desconto não pode ser maior que Valor."]);
    expect(broken({ ...base, valor_do_desconto: 100 }, null)).toEqual([]);
    expect(broken({ ...base, quantidade: 0 }, null)).toEqual(["Quantidade deve ser maior que 0."]);
    expect(broken({ ...base, quantidade: "" }, null)).toEqual([]);
    expect(broken({ ...base, data_de_entrega: "2026-01-09" }, null)).toEqual(["Data de entrega não pode ser antes de Data do pedido."]);
    expect(broken({ ...base, status: "Aberto" }, { ...base, status: "Pago" })).toEqual(['Status não pode voltar de "Pago" para "Aberto".']);
    expect(broken({ ...base, status: "Aberto" }, { ...base, status: "Cancelado" })).toEqual([]);
    expect(broken({ ...base, status: "Entregue" }, { ...base, status: "Pago" })).toEqual([]);
    expect(broken({ ...base, cliente: "Bia", status: "Entregue" }, { ...base, status: "Entregue" })).toEqual(['Registro em "Entregue" não aceita mais alteração nem exclusão.']);
    expect(broken(null, { ...base, status: "Entregue" }, "del")).toHaveLength(1);
    expect(broken(null, base, "del")).toEqual([]);
    expect(broken({ ...base, status: "Entregue" }, { ...base, status: "Entregue" })).toEqual([]);
  });

  it("não lê regra de frase de layout, declaração ou comparação sem campo", () => {
    const req = plan().requirements;
    const none = (text: string) => nativeGuards(req, text);
    expect(none("O valor deve aparecer antes do cliente na lista.").guards).toEqual([]);
    expect(none("Vendas (Valor, Desconto não pode ser maior, Status: Aberto, Pago)").guards).toEqual([]);
    expect(none("O sistema deve ser maior que os concorrentes.")).toEqual({ guards: [], unresolved: [] });
    expect(none("O valor deve ser maior que o esperado.").unresolved).toHaveLength(1);
    expect(none("O status da venda não pode voltar de Aberto para Pago.").guards).toEqual([]);
    expect(none("O status da venda não pode voltar de Aberto para Pago.").unresolved).toHaveLength(1);
  });

  it("recusa regra adulterada no contrato", () => {
    const p = plan(), b = structuredClone(p.semantic.business!);
    const first = b.guards?.[0];
    if (first?.kind === "check") first.right = { field: "Cliente", literal: null };
    expect(validateGuards(b, p.requirements, PROMPT)).toContain("Limite entre campos inválido");
    expect(validateGuards({ ...b, guards: [{ id: "gd9", kind: "lock", entity: "Vendas", when: { field: "Status", value: "Inexistente" }, edit: true, remove: false, evidence: "O valor do desconto não pode ser maior que o valor." }] }, p.requirements, PROMPT)).toContain("Trava de etapa inválida");
    expect(withGuards(b, p.requirements, "Vendas simples.")).toBe(b);
  });
});
