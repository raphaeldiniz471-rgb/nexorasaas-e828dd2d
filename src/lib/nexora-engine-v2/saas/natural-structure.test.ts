import { describe, it, expect } from "vitest";
import { parseRequirements } from "../structure";
import { withNativeBusiness } from "./native-business";
import { nativeSemanticPlan, validateSemantic } from "./semantic-contract";
import { planningHold, planningWarnings } from "./business-contract";
import { businessBindings } from "./business-execution";
import { auditCompiledApp, compileSemanticApp } from "./visual-compiler";

const read = (p: string) => withNativeBusiness(nativeSemanticPlan(parseRequirements(p), p), p);

describe("Bloco 2: texto leigo com evidência literal", () => {
  const realty = "Quero um SaaS pra minha imobiliária. O corretor cadastra os imóveis com fotos, valor de aluguel ou venda, bairro e se já tá alugado ou disponível. Os clientes marcam visitas escolhendo o imóvel, com data e horário.";
  it("não transforma menção a venda em pedidos nem ator em cadastro", () => {
    expect(parseRequirements(realty).entities.map((e) => e.label)).toEqual(["Visitas", "Imóveis"]);
  });
  it("tipa dinheiro, opções literais e data/horário sem inventar status", () => {
    const p = read(realty), e = p.requirements.entities.find((e) => e.label === "Imóveis");
    expect(e?.fields.find((f) => f.label === "Valor de aluguel ou venda")?.type).toBe("money");
    expect(e?.fields.find((f) => f.label === "Status")?.options).toEqual(["Alugado", "Disponível"]);
    expect(p.requirements.entities.find((e) => e.label === "Visitas")?.fields.find((f) => f.label === "Data e hora")?.type).toBe("datetime");
    expect(p.semantic.business?.attachments.map((a) => [a.entity, a.media])).toEqual([["Imóveis", "image"]]);
  });
  it("seleção do imóvel liga visita ao pai real e chega aos vínculos executáveis", () => {
    const p = read(realty);
    expect(p.semantic.business?.relations.map((r) => [r.from.entity, r.from.field, r.to])).toEqual([["Visitas", "Imóvel", "Imóveis"]]);
    expect(businessBindings(p.semantic.business, p.requirements).relations).toHaveLength(1);
  });
  it("cada ordem tem cliente: remove artigos, conserva nome composto e etapas", () => {
    const p = read("SaaS de oficina. Cadastro os clientes com nome e telefone. Cada ordem de serviço tem o cliente, o carro, a placa, o valor e se está aberta, em andamento ou entregue.");
    expect(p.requirements.entities.map((e) => e.label)).toEqual(["Clientes", "Ordens de serviço"]);
    expect(p.semantic.business?.relations.map((r) => [r.from.field, r.to])).toEqual([["Cliente", "Clientes"]]);
    expect(p.requirements.entities.find((e) => e.label === "Ordens de serviço")?.fields.find((f) => f.label === "Status")?.options).toEqual(["Aberta", "Em andamento", "Entregue"]);
  });
  it("declaração explícita prevalece sobre sugestões em texto", () => {
    expect(parseRequirements("SaaS com Clientes (Nome, CPF). Cadastro clientes com nome e telefone.").entities.find((e) => e.label === "Clientes")?.fields.map((f) => f.label)).toEqual(["Nome", "CPF"]);
  });
  it("não aceita decoração como entidade nem cria vínculo sem pai", () => {
    const p = read("SaaS. Cada tela tem cor e fonte. Registro visitas com data e horário.");
    expect(p.requirements.entities.map((e) => e.label)).toEqual(["Visitas"]);
    expect(p.semantic.business?.relations).toEqual([]);
  });
  it("quem age não vira cadastro; módulo citado fora da frase lida continua", () => {
    expect(parseRequirements("SaaS com agenda e financeiro. Cadastro pacientes com nome e telefone.").entities.map((e) => e.label)).toEqual(["Pacientes", "Agendamentos", "Financeiro"]);
    expect(parseRequirements("SaaS pra barbearia. Os clientes agendam horários escolhendo o barbeiro e o serviço.").entities.map((e) => e.label)).toEqual(["Horários"]);
  });
  it("duas ações na mesma frase viram dois cadastros, sem misturar campos nem destinatário", () => {
    const e = parseRequirements("SaaS B2B: tenho produtos com nome, preço e estoque, e faço orçamentos pros clientes com o produto, a quantidade e o valor.").entities;
    expect(e.map((x) => [x.label, x.fields.map((f) => f.label)])).toEqual([["Produtos", ["Nome", "Preço", "Estoque"]], ["Orçamentos", ["Produto", "Quantidade", "Valor"]]]);
  });
  it("'todo dia' não cria Tarefas e 'se foi X ou Y' vira opções literais", () => {
    const e = parseRequirements("SaaS pra clínica. Registro consultas com data e horário e se foi realizada ou cancelada. Me avise todo dia.").entities;
    expect(e.map((x) => x.label)).toEqual(["Consultas"]);
    expect(e[0]?.fields.find((f) => f.label === "Status")?.options).toEqual(["Realizada", "Cancelada"]);
  });
  it("intenção no fim da lista não vira campo", () => {
    expect(parseRequirements("SaaS de vídeos. Quero gerar vídeos escolhendo formato e resolução e ver os vídeos criados.").entities.map((x) => [x.label, x.fields.map((f) => f.label)])).toEqual([["Vídeos", ["Formato", "Resolução"]]]);
  });
  it.each([
    realty,
    "SaaS clínico. Cadastro pacientes com nome e telefone. Registro consultas com paciente, data e horário, observações. Envie lembrete por WhatsApp todo dia.",
    "SaaS de produção. Registro roteiros com título e descrição. Cada vídeo tem título, roteiro e resolução.",
    "SaaS B2B. Cadastro produtos com nome, preço e estoque. Registro orçamentos com produto, quantidade e valor.",
  ])("atravessa validação e compilação sem IA: %s", (prompt) => {
    const p = read(prompt);
    expect(validateSemantic(p.semantic, p.requirements, prompt)).toEqual([]);
    expect(planningHold(p.semantic)).toBeNull();
    const html = compileSemanticApp({ brand: "Teste de leitura", prompt, plan: p });
    expect(html).not.toBeNull();
    if (!html) throw new Error("Não compilou");
    expect(auditCompiledApp(html, p, prompt)).toEqual([]);
    if (prompt.includes("WhatsApp")) expect(planningWarnings(p.semantic)).toHaveLength(1);
  });
});