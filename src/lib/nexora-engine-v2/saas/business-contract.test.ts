import { describe, expect, it, vi } from "vitest";
import { businessSchema, planningHold, sourceClauses, validateBusiness, type BusinessContract } from "./business-contract";
import { normalizeSemanticPlan, repairSemanticDraft, semanticPlanSchema, SEMANTIC_VERSION } from "./semantic-contract";
import { advanceJob, newJob } from "./jobs";
import { saasStepRunner } from "./jobs.functions";
import { normalizeAiEntities } from "./planner";

const prompt = "LocaMaq Elite. Máquinas com horímetro e próxima revisão. Contratos ligados à máquina. Vistorias com checklist e fotos. Alertar quando horímetro atingir próxima revisão.";
const entities = [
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
function manifest() {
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
function issues(b: BusinessContract) {
  const req = normalizeAiEntities(entities, "");
  if (!req) throw new Error("Fixture sem entidades");
  return validateBusiness(b, req, manifest().screens, prompt);
}

describe("Bloco 1: especificação fiel sem confundir plano e execução", () => {
  it("preserva vínculo, itens conferíveis, fotos e alerta comparando horímetro com revisão", () => {
    const r = normalizeSemanticPlan(manifest(), prompt);
    if (!r.ok) throw new Error(r.issues.join("; "));
    expect(r.plan.semantic.business).toEqual(manifest().business);
    expect(r.plan.semantic.screens.filter((s) => s.composition)).toHaveLength(4);
  });
  it("rejeita omitir uma cláusula, inclusive o último requisito", () => {
    const b = manifest().business; b.requirements.pop();
    expect(issues(b)).toContain("Trecho do pedido sem cobertura");
  });
  it("rejeita evidência não escrita pelo usuário", () => {
    const b = manifest().business; const r = b.requirements[0]; if (!r) throw new Error("Fixture inválida"); r.evidence = "Fabricado";
    expect(issues(b)).toContain("Requisito sem evidência literal");
  });
  it("não aceita requisito declarado especificado sem campos, telas ou capacidades", () => {
    const b = manifest().business; const r = b.requirements[1]; if (!r) throw new Error("Fixture inválida"); r.screens = [];
    expect(issues(b)).toContain("Requisito sem especificação");
  });
  it("rejeita vínculo para entidade inexistente", () => {
    const b = manifest().business; const r = b.relations[0]; if (!r) throw new Error("Fixture inválida"); r.to = "Ausente";
    expect(issues(b)).toContain("Relação inválida");
  });
  it("rejeita relações duplicadas do mesmo campo", () => {
    const b = manifest().business; const r = b.relations[0]; if (!r) throw new Error("Fixture inválida"); b.relations.push({ ...r, id: "outro" });
    expect(issues(b)).toContain("Vínculo de campo repetido");
  });
  it("checklist deve apontar para campo checável e sua opção real", () => {
    const b = manifest().business; const c = b.checklists[0]; if (!c) throw new Error("Fixture inválida"); c.checkedValue = "Inventado";
    expect(issues(b)).toContain("Checklist inválido");
  });
  it("fotos devem pertencer a entidade real", () => {
    const b = manifest().business; const a = b.attachments[0]; if (!a) throw new Error("Fixture inválida"); a.entity = "Ausente";
    expect(issues(b)).toContain("Anexo sem entidade");
  });
  it("recusa limiar numérico inventado", () => {
    const b = manifest().business; const r = b.rules[0]; if (!r) throw new Error("Fixture inválida"); r.right = { field: null, literal: 500, evidence: null };
    expect(issues(b)).toContain("Limiar sem evidência literal");
  });
  it("recusa comparação de horímetro com nome", () => {
    const b = manifest().business; const r = b.rules[0]; if (!r) throw new Error("Fixture inválida"); r.right.field = "Nome";
    expect(issues(b)).toContain("Operandos de regra incompatíveis");
  });
  it("recusa regra com campo e literal simultâneos", () => {
    const b = manifest().business; const r = b.rules[0]; if (!r) throw new Error("Fixture inválida"); r.right.literal = 500;
    expect(issues(b)).toContain("Regra inválida");
  });
  it("código não entra como nome de capacidade", () => {
    const b = manifest().business; const a = b.attachments[0]; if (!a) throw new Error("Fixture inválida"); a.label = "<script>alert(1)</script>";
    expect(businessSchema.safeParse(b).success).toBe(false);
  });
  it("não aceita composição nula numa tela operacional nova", () => {
    const m = manifest();
    expect(normalizeSemanticPlan({ ...m, screens: m.screens.map((s) => ({ ...s, composition: null })) }, prompt)).toMatchObject({ ok: false, issues: expect.arrayContaining(["Composição operacional ausente: maquinas"]) });
  });
  it("não transforma especificação de fotos e relações em execução instalada", () => {
    const m = manifest(); const hold = planningHold(m);
    expect(hold?.kind).toBe("unsupported");
    expect(hold?.reasons).toEqual(expect.arrayContaining(["Anexos especificados; envio seguro ainda não instalado neste fluxo.", "Vínculos especificados; execução relacional depende dos próximos blocos."]));
  });
  it("composição já sintetizada não bloqueia sozinha; fotos e regras continuam bloqueadas", () => {
    const m = manifest();
    m.business = { ...m.business, relations: [], checklists: [], attachments: [], rules: [], requirements: m.business.requirements.map((r) => ({ ...r, capabilities: [] })) };
    expect(planningHold(m)).toBeNull();
    m.business.attachments = manifest().business.attachments;
    expect(planningHold(m)?.reasons).toEqual(["Anexos especificados; envio seguro ainda não instalado neste fluxo."]);
    m.business.attachments = []; m.business.rules = manifest().business.rules;
    expect(planningHold(m)?.reasons).toEqual(["Alertas especificados; execução ainda não instalada neste fluxo."]);
  });
  it("pendências reais têm pergunta obrigatória e pausam antes de migrar", async () => {
    const m = manifest(); const r = m.business.requirements[0]; if (!r) throw new Error("Fixture inválida");
    r.status = "needs_input"; r.question = "Qual o critério de revisão?";
    expect(planningHold(m)).toEqual({ kind: "needs_input", questions: ["Qual o critério de revisão?"], reasons: [] });
    r.question = null;
    expect(issues(m.business)).toContain("Pendência sem pergunta");
  });
  it.each(["guard", "schema", "migrate", "screens", "deliver"] as const)("%s não contorna pendências nem capacidades não instaladas", async (step) => {
    const normalized = normalizeSemanticPlan(manifest(), prompt);
    if (!normalized.ok) throw new Error(normalized.issues.join("; "));
    const result = await saasStepRunner(step, newJob("hold", 0, { prompt, req: normalized.plan.requirements, semantic: normalized.plan.semantic, planningVersion: 2 }));
    expect(result).toMatchObject({ ok: false, hold: true, data: { planningHold: { kind: "unsupported" } } });
  });
  it("uma pausa não gasta reparos nem repete etapas no polling", async () => {
    const run = vi.fn(async () => ({ ok: false as const, hold: true as const, issues: ["Pendente"], data: { planningHold: { kind: "needs_input", questions: ["Qual regra?"], reasons: [] } } }));
    const job = await advanceJob(newJob("a", 0), run, () => 0);
    expect(job.repairs).toBe(0); expect(run).toHaveBeenCalledTimes(1);
    expect(await advanceJob(job, run, () => 0)).toBe(job);
    expect(run).toHaveBeenCalledTimes(1);
  });
  it("rejeita normalização que truncaria nomes", () => {
    const m = manifest(); const e = m.entities[0]; if (!e) throw new Error("Fixture inválida"); e.label = "Máquinas com nome muito longo que não pode ser cortado";
    expect(normalizeSemanticPlan(m, prompt).ok).toBe(false);
  });
  it("repara destino de formulário explicitamente referenciado sem inventar entidade ou campo", () => {
    const m = semanticPlanSchema.parse(manifest());
    const s = m.screens[0]; if (!s) throw new Error("Fixture inválida");
    s.id = "list_maquinas"; s.actions.push({ kind: "navigate", label: "Cadastrar", target: "form_maquinas" });
    const repaired = repairSemanticDraft(m, prompt);
    expect(repaired.raw.screens.find((s) => s.id === "form_maquinas")?.fields).toEqual(["Nome", "Horímetro", "Próxima revisão"]);
    expect(repaired.raw.entities).toEqual(m.entities);
    expect(repaired.repairs).toContain("referenced_entity_screen");
  });
  it("não repara destino arbitrário nem altera fórmula, opção ou limiar", () => {
    const m = semanticPlanSchema.parse(manifest());
    const s = m.screens[0]; if (!s) throw new Error("Fixture inválida");
    s.actions.push({ kind: "navigate", label: "Externo", target: "inexistente" });
    const repaired = repairSemanticDraft(m, prompt);
    expect(repaired.raw.screens.some((s) => s.id === "inexistente")).toBe(false);
    expect(repaired.raw.business?.rules).toEqual(m.business?.rules);
    expect(repaired.raw.entities).toEqual(m.entities);
  });
  it("vincula zona a filtros já declarados sem inventar opções e mantém evidência literal", () => {
    const m = semanticPlanSchema.parse(manifest()); const s = m.screens.at(-1);
    if (!s?.composition) throw new Error("Fixture inválida");
    s.composition.facets = [{ field: "Conferido", values: ["Pendente", "Sim"] }];
    const repaired = repairSemanticDraft(m, prompt);
    expect(repaired.raw.screens.at(-1)?.composition?.zones.some((z) => z.content === "facets")).toBe(true);
    expect(repaired.raw.screens.at(-1)?.composition?.facets).toEqual(s.composition.facets);
    expect(repaired.repairs).toContain("missing_data_zone");
  });
});