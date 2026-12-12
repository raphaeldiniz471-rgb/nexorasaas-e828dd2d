import { describe, expect, it } from "vitest";
import { normalizeSemanticPlan, repairSemanticDraft, SEMANTIC_VERSION } from "./semantic-contract";

const prompt = "Crie um SaaS.\n1. Projetos de Vídeo (Título do Vídeo, Custo em Créditos, Status: Rascunho / Concluído)\n2. Biblioteca de Roteiros (Nome do Roteiro, Tom de Voz)\nAba Planos:\n- Creator por R$ 97/mês.";
const projetos = { label: "Projetos de Vídeo", singular: "Projeto de Vídeo", view: "table" as const, fields: [
  { label: "Título do Vídeo", type: "text" as const, required: true, options: null },
  { label: "Custo em Créditos", type: "number" as const, required: false, options: null },
  { label: "Status", type: "status" as const, required: false, options: ["Rascunho", "Concluído"] },
] };
const roteiros = { label: "Biblioteca de Roteiros", singular: "Roteiro", view: "table" as const, fields: [
  { label: "Nome do Roteiro", type: "text" as const, required: true, options: null },
  { label: "Tom de Voz", type: "text" as const, required: false, options: null },
] };
const list = (id: string, entity: string, fields: string[]) => ({ id, path: `/${id.replace(/_/g, "-")}`, label: entity, purpose: entity, kind: "list" as const, access: "authenticated" as const, entity, fields, blocks: [], actions: [] });
const draft = () => ({
  version: SEMANTIC_VERSION, intent: "saas" as const, questions: [],
  entities: [projetos, roteiros, { label: "Planos", singular: "Plano", view: "table" as const, fields: [
    { label: "Nome do Plano", type: "text" as const, required: true, options: null }, { label: "Valor", type: "money" as const, required: true, options: null }] }],
  dashboard: [{ entity: "Projetos de Vídeo", kind: "by_status" as const, title: "Por status" }, { entity: "Biblioteca de Roteiros", kind: "by_status" as const, title: "Roteiros" }],
  screens: [list("list_projetos", "Projetos de Vídeo", ["Título do Vídeo"]), list("list_roteiros", "Biblioteca de Roteiros", ["Nome do Roteiro"]),
    { ...list("list_planos", "Planos", ["Nome do Plano", "Valor"]), actions: [] }],
});

describe("reparo curativo: planos, métricas e tipos numéricos", () => {
  it("rejeita a leitura crua com entidade Planos e aceita depois do reparo", () => {
    expect(normalizeSemanticPlan(draft(), prompt).ok).toBe(false);
    const { raw, repairs } = repairSemanticDraft(draft(), prompt);
    expect(repairs).toEqual(expect.arrayContaining(["plans_native_page", "metric_without_source"]));
    const page = raw.screens.find((s) => s.id === "list_planos");
    expect(page).toMatchObject({ path: "/planos", kind: "presentation", access: "public", entity: null });
    const result = normalizeSemanticPlan(raw, prompt);
    if (!result.ok) throw new Error(result.issues.join("; "));
    expect(result.plan.requirements.entities.map((e) => e.label)).toEqual(["Projetos de Vídeo", "Biblioteca de Roteiros"]);
    expect(result.plan.requirements.dash).toEqual([{ entity: "projetos_de_video", kind: "by_status", title: "Por status" }]);
  });

  it("planos proibidos no pedido continuam rejeitados", () => {
    const banned = `${prompt}\nSem planos.`;
    expect(normalizeSemanticPlan(repairSemanticDraft(draft(), banned).raw, banned).ok).toBe(false);
  });

  it("campo explícito trocado por tipo não numérico continua rejeitado", () => {
    const d = draft();
    d.entities[0] = { ...projetos, fields: projetos.fields.map((f) => f.label === "Custo em Créditos" ? { ...f, type: "date" as never } : f) };
    expect(normalizeSemanticPlan(repairSemanticDraft(d, prompt).raw, prompt).ok).toBe(false);
  });
});

describe("reparo curativo: linhas de preço", () => {
  const bizPrompt = `${prompt}\n- Pro por R$ 247/mês: 4K.\nAlerta quando o Custo em Créditos passar de R$ 3.000.`;
  const withBiz = () => ({ ...draft(), business: { version: "nexora.business.v1", relations: [], checklists: [], attachments: [], rules: [],
    requirements: [{ id: "planos", evidence: "Aba Planos:", status: "specified", screens: ["list_planos"], fields: [], capabilities: [], question: null }] } } as never);
  it("cita na página de Planos só as linhas de preço mensal; o alerta em R$ continua exigindo leitura própria", () => {
    const evidence = repairSemanticDraft(withBiz(), bizPrompt).raw.business?.requirements.map((r) => [r.evidence, r.screens]);
    expect(evidence).toEqual(expect.arrayContaining([["Creator por R$ 97/mês.", ["list_planos"]], ["Pro por R$ 247/mês: 4K.", ["list_planos"]]]));
    const alert = repairSemanticDraft(withBiz(), bizPrompt).raw.business?.requirements.find((r) => r.evidence.includes("3.000"));
    expect(alert).toMatchObject({ status: "unsupported", capabilities: [], question: expect.stringContaining("não recebeu especificação validada") });
  });
});

describe("reparo curativo: identidade visual", () => {
  const marca = { label: "Marca", singular: "Marca", view: "table" as const, fields: [
    { label: "Nome", type: "text" as const, required: true, options: null }, { label: "Tema", type: "text" as const, required: false, options: null },
    { label: "Fundo", type: "text" as const, required: false, options: null }, { label: "Tipografia", type: "text" as const, required: false, options: null }] };
  it("entidade inventada com tema/fundo/tipografia vira identidade nativa quando o dono declarou os cadastros", () => {
    const d = { ...draft(), entities: [...draft().entities, marca], screens: [...draft().screens, list("list_marca", "Marca", ["Nome"])] };
    const result = normalizeSemanticPlan(repairSemanticDraft(d, prompt).raw, prompt);
    if (!result.ok) throw new Error(result.issues.join("; "));
    expect(result.plan.requirements.entities.map((e) => e.label)).not.toContain("Marca");
  });
  it("sem cadastros declarados, a entidade sugerida pela IA não é descartada", () => {
    const free = "Crie um SaaS para designers montarem paletas.";
    const d = { ...draft(), entities: [marca, roteiros], screens: [list("list_marca", "Marca", ["Nome"])] };
    expect(repairSemanticDraft(d, free).raw.entities.map((e) => e.label)).toContain("Marca");
  });
});

describe("reparo curativo: vínculo do checklist no singular/plural", () => {
  const business = (parentField: string) => ({
    requirements: [], relations: [], attachments: [], rules: [],
    checklists: [{ id: "checklist_producao", entity: "Itens de Produção", parentRelation: "rel_itens_projeto", itemField: "Item", checkedField: "Resultado", checkedValue: "conferido" }],
    _field: parentField,
  });
  const withItems = (parentField: string) => {
    const d = draft();
    const { _field, ...b } = business(parentField);
    return { ...d, entities: [...d.entities, { label: "Itens de Produção", singular: "Item de Produção", view: "table" as const, fields: [
      { label: "Item", type: "text" as const, required: true, options: null },
      { label: _field, type: "text" as const, required: true, options: null },
      { label: "Resultado", type: "status" as const, required: true, options: ["Pendente", "Conferido"] }] }], business: b } as never;
  };

  it("liga o item ao pai mesmo com o nome no singular e corrige a caixa do valor marcado", () => {
    const { raw } = repairSemanticDraft(withItems("Projeto de Vídeos"), prompt);
    expect(raw.business?.relations).toEqual([{ id: "checklist_producao_pai", from: { entity: "Itens de Produção", field: "Projeto de Vídeos" }, to: "Projetos de Vídeo", cardinality: "many_to_one", onDelete: "restrict" }]);
    expect(raw.business?.checklists[0]).toMatchObject({ parentRelation: "checklist_producao_pai", checkedValue: "Conferido" });
  });

  it("campo que não nomeia nenhum cadastro não inventa vínculo", () => {
    expect(repairSemanticDraft(withItems("Observação"), prompt).raw.business?.relations).toEqual([]);
  });
});
