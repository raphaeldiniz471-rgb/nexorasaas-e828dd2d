import { sourceClauses, type BusinessContract } from "./business-contract";
import { SEMANTIC_VERSION } from "./semantic-contract";
export const prompt = "LocaMaq Elite. Máquinas com horímetro e próxima revisão. Contratos ligados à máquina. Vistorias com checklist e fotos. Alertar quando horímetro atingir próxima revisão.";
export const entities = [
  { label: "Máquinas", singular: "Máquina", view: "table", fields: [
    { label: "Nome", type: "text", required: true, options: null },
    { label: "Horímetro", type: "number", required: false, options: null },
    { label: "Próxima revisão", type: "number", required: false, options: null },
  ] },
  { label: "Contratos", singular: "Contrato", view: "table", fields: [
    { label: "Título", type: "text", required: true, options: null },
    { label: "Máquina", type: "text", required: true, options: null },
  ] },
  { label: "Vistorias", singular: "Vistoria", view: "table", fields: [
    { label: "Título", type: "text", required: true, options: null },
    { label: "Máquina", type: "text", required: true, options: null },
  ] },
  { label: "Itens de vistoria", singular: "Item de vistoria", view: "table", fields: [
    { label: "Item", type: "text", required: true, options: null },
    { label: "Vistoria", type: "text", required: true, options: null },
    { label: "Conferido", type: "status", required: true, options: ["Pendente", "Sim"] },
  ] },
];
export function manifest() {
  const b: BusinessContract = {
    version: "nexora.business.v1",
    requirements: sourceClauses(prompt).map((evidence, n) => ({ id: `req_${n}`, evidence, status: "specified", screens: ["maquinas"], fields: [], capabilities: n === 0 ? ["contrato_maquina", "vistoria_maquina", "item_vistoria", "inspecao", "fotos", "revisao"] : [], question: null })),
    relations: [
      { id: "contrato_maquina", from: { entity: "Contratos", field: "Máquina" }, to: "Máquinas", cardinality: "many_to_one", onDelete: "restrict" },
      { id: "vistoria_maquina", from: { entity: "Vistorias", field: "Máquina" }, to: "Máquinas", cardinality: "many_to_one", onDelete: "restrict" },
      { id: "item_vistoria", from: { entity: "Itens de vistoria", field: "Vistoria" }, to: "Vistorias", cardinality: "many_to_one", onDelete: "restrict" },
    ],
    checklists: [{ id: "inspecao", entity: "Itens de vistoria", parentRelation: "item_vistoria", itemField: "Item", checkedField: "Conferido", checkedValue: "Sim" }],
    attachments: [{ id: "fotos", entity: "Vistorias", label: "Fotos da vistoria", media: "image" }],
    rules: [{ id: "revisao", entity: "Máquinas", when: "record_change", left: "Horímetro", operator: "gte", right: { field: "Próxima revisão", literal: null, evidence: null }, effect: "alert", message: "Revisão necessária" }],
  };
  return {
    version: SEMANTIC_VERSION, intent: "saas", entities: structuredClone(entities), dashboard: [], questions: [], business: b,
    screens: entities.map((e, n) => ({
      id: ["maquinas", "contratos", "vistorias", "itens"][n] ?? "cadastro", path: `/tela_${n}`, label: e.label, purpose: e.label,
      kind: "list", access: "authenticated", entity: e.label, fields: e.fields.map((f) => f.label), blocks: [], actions: [],
      composition: { version: "nexora.composition.v1", topology: `Operação ${e.label}`, density: "compact", zones: [
        { id: "root", parent: null, layout: "grid", columns: 1, span: 1, content: "container" },
        { id: "registros", parent: "root", layout: "flow", columns: 1, span: 1, content: "records" },
      ], metrics: [], facets: [], inspector: null },
    })),
  };
}
