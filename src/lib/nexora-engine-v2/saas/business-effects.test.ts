import { describe, expect, it } from "vitest";
import { parseRequirements } from "../structure";
import { runEngineV2 } from "../index";
import { nativeSemanticPlan, validateSemantic } from "./semantic-contract";
import { withNativeBusiness } from "./native-business";
import { businessBindings } from "./business-execution";
import { planningWarnings } from "./business-contract";

const BASE = `Sistema PetVenda para pet shop.
Produtos (nome, preço: dinheiro, estoque: número)
Vendas (produto, quantidade: número, valor: dinheiro, status: Aberta, Paga, Cancelada)
Financeiro (descrição, valor: dinheiro, tipo: Receita, Despesa, data: data)`;
const read = (prompt: string) => withNativeBusiness(nativeSemanticPlan(parseRequirements(prompt), prompt), prompt);

describe("Bloco 2: automações entre cadastros vêm só de frases literais do pedido", () => {
  it("venda baixa estoque, cancelamento devolve e venda paga gera receita", () => {
    const prompt = `${BASE}\nAo registrar uma venda, baixa o estoque do produto.\nQuando a venda for cancelada, devolve o estoque do produto.\nQuando a venda for paga, gera uma receita no financeiro.`;
    const plan = read(prompt);
    expect(validateSemantic(plan.semantic, plan.requirements, prompt)).toEqual([]);
    const fx = businessBindings(plan.semantic.business, plan.requirements).effects;
    expect(fx.map((e) => [e.kind, e.entity, e.to, e.when?.value ?? null])).toEqual([["adjust", "vendas", "produtos", null], ["adjust", "vendas", "produtos", "Cancelada"], ["create", "vendas", "lancamentos", "Paga"]]);
    expect(fx[0]).toMatchObject({ field: "produto", quantity: "quantidade", target: "estoque", sign: -1 });
    expect(fx[1]).toMatchObject({ sign: 1 });
    expect(fx[2]).toMatchObject({ set: [{ field: "descricao", from: "literal", value: "Venda Paga" }, { field: "valor", from: "field", value: "valor" }, { field: "tipo", from: "literal", value: "Receita" }, { field: "data", from: "today", value: null }] });
  });
  it("total de painel e declaração de campos nunca viram automação", () => {
    const plan = read(`${BASE}\nPainel com soma do valor das vendas.\nCompras (produto, quantidade: número, desconto: dinheiro)`);
    expect(plan.semantic.business?.effects).toBeUndefined();
    expect(planningWarnings(plan.semantic)).toEqual([]);
  });
  it("frase sem dizer quem dispara é avisada, não adivinhada", () => {
    const prompt = `${BASE}\nCompras (produto, quantidade: número)\nBaixa o estoque do produto automaticamente.`;
    const plan = read(prompt);
    expect(plan.semantic.business?.effects).toBeUndefined();
    expect(planningWarnings(plan.semantic).join(" ")).toContain("Automação não ativada");
    expect(validateSemantic(plan.semantic, plan.requirements, prompt)).toEqual([]);
  });
  it("campo obrigatório sem origem impede a criação automática e avisa", () => {
    const prompt = `Sistema.\nPedidos (cliente, status: Aberto, Entregue)\nEntregas (endereço, data: data)\nQuando o pedido for entregue, gera uma entrega.`;
    const plan = read(prompt);
    expect(plan.requirements.entities[1]?.fields[0]).toMatchObject({ label: "Endereço", required: true });
    expect(plan.semantic.business?.effects ?? []).toEqual([]);
    expect(planningWarnings(plan.semantic).join(" ")).toContain("campo obrigatório Endereço");
  });
  it("contrato adulterado sem evidência literal é recusado", () => {
    const prompt = `${BASE}\nAo registrar uma venda, baixa o estoque do produto.`;
    const plan = read(prompt), b = plan.semantic.business!;
    const fake = { ...plan.semantic, business: { ...b, effects: b.effects!.map((e) => ({ ...e, evidence: "Sempre baixa tudo." })) } };
    expect(validateSemantic(fake, plan.requirements, prompt)).toContain("Automação sem evidência literal");
  });
  it("tela privada do cadastro que dispara explica a automação e contratos antigos seguem válidos", () => {
    const prompt = `${BASE}\nAo registrar uma venda, baixa o estoque do produto.`;
    const result = runEngineV2({ prompt: `Crie um SaaS chamado PetVenda. ${prompt}` });
    expect(result.ok && result.html).toContain("desconta Quantidade em Estoque de Produtos");
    const old = read(BASE);
    expect(businessBindings(old.semantic.business, old.requirements).effects).toEqual([]);
  });
});
