import { describe, expect, it, vi } from "vitest";
import { businessSchema, planningHold, planningWarnings, sourceClauses, validateBusiness, writtenNumbers, type BusinessContract } from "./business-contract";
import { normalizeSemanticPlan, repairSemanticDraft, semanticPlanSchema, SEMANTIC_VERSION } from "./semantic-contract";
import { advanceJob, newJob } from "./jobs";
import { saasStepRunner } from "./jobs.functions";
import { normalizeAiEntities } from "./planner";
import { compileEntitySchema } from "../structure";

import { prompt, entities, manifest } from "./business-execution.fixture";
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
  it("libera vínculos, checklist, anexos e alertas por alteração instalados", () => {
    expect(planningHold(manifest())).toBeNull();
  });
  it("composição já sintetizada não bloqueia sozinha; fotos e regras continuam bloqueadas", () => {
    const m = manifest();
    m.business = { ...m.business, relations: [], checklists: [], attachments: [], rules: [], requirements: m.business.requirements.map((r) => ({ ...r, capabilities: [] })) };
    expect(planningHold(m)).toBeNull();
    m.business.attachments = manifest().business.attachments;
    expect(planningHold(m)).toBeNull();
    m.business.attachments = []; m.business.rules = manifest().business.rules;
    expect(planningHold(m)).toBeNull();
  });
  it("pendências reais têm pergunta obrigatória e pausam antes de migrar", async () => {
    const m = manifest(); const r = m.business.requirements[0]; if (!r) throw new Error("Fixture inválida");
    r.status = "needs_input"; r.question = "Qual o critério de revisão?";
    expect(planningHold(m)).toEqual({ kind: "needs_input", questions: ["Qual o critério de revisão?"], reasons: [] });
    r.question = null;
    expect(issues(m.business)).toContain("Pendência sem pergunta");
  });
  it.each(["guard", "schema", "migrate", "screens", "deliver"] as const)("%s aceita parte suportada sem executar agendamento indisponível", async (step) => {
    const normalized = normalizeSemanticPlan(manifest(), prompt);
    if (!normalized.ok) throw new Error(normalized.issues.join("; "));
    normalized.plan.semantic.business?.rules.forEach((r) => { r.when = "scheduled"; });
    const result = await saasStepRunner(step, newJob("hold", 0, { prompt, req: normalized.plan.requirements, semantic: normalized.plan.semantic, sql: compileEntitySchema("hold", normalized.plan.requirements.entities), planningVersion: 2 }));
    expect(result.ok).toBe(true);
    expect(planningWarnings(normalized.plan.semantic)).toHaveLength(1);
  });
  it("explicação de indisponibilidade não vira pergunta; falta real ainda pausa", () => {
    const m = { ...manifest(), questions: [] as string[] }, r = m.business.requirements[0];
    if (!r) throw new Error("Fixture inválida");
    r.status = "unsupported"; r.question = "Lembrete automático não disponível";
    m.questions = [r.question];
    expect(planningHold(m)).toBeNull();
    expect(planningWarnings(m)).toEqual([r.question]);
    m.questions.push("Qual o critério de revisão?");
    expect(planningHold(m)).toEqual({ kind: "needs_input", questions: ["Qual o critério de revisão?"], reasons: [] });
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
  it("reconhece limiar escrito em formato brasileiro", () => {
    expect(writtenNumbers("passar de R$ 5.000")).toContain(5000);
    expect(writtenNumbers("acima de 1.250,50 ou 3 dias")).toEqual([1250.5, 3]);
    expect(writtenNumbers("passar de R$ 5.000")).not.toContain(500);
  });
  it("religa checklist apontado para o vínculo errado ao próprio cadastro de itens", () => {
    const m = manifest(), c = m.business.checklists[0];
    const own = m.business.relations.find((r) => r.id === c?.parentRelation), other = m.business.relations.find((r) => r.from.entity !== c?.entity);
    if (!c || !own || !other) throw new Error("Fixture inválida");
    m.business.relations = m.business.relations.filter((r) => r !== own);
    for (const r of m.business.requirements) r.capabilities = r.capabilities.filter((id) => id !== own.id);
    c.parentRelation = other.id;
    const repaired = repairSemanticDraft(semanticPlanSchema.parse(m), prompt);
    expect(repaired.repairs).toContain("checklist_parent_relation");
    const link = repaired.raw.business?.relations.find((r) => r.id === repaired.raw.business?.checklists[0]?.parentRelation);
    expect(link?.from).toEqual(own.from);
    expect(link?.to).toBe(own.to);
    expect(normalizeSemanticPlan(repaired.raw, prompt).ok).toBe(true);
  });
  it("indicador cujo título cita uma situação real passa a contar só essa situação", () => {
    const m = manifest(), s = m.screens.find((x) => x.composition);
    if (!s?.composition) throw new Error("Fixture inválida");
    s.composition.metrics.push({ id: "pendentes", entity: "Itens de vistoria", title: "Itens pendentes", unit: null, numerator: { operation: "count", field: null }, denominator: null } as never);
    const repaired = repairSemanticDraft(semanticPlanSchema.parse(m), prompt);
    expect(repaired.repairs).toContain("metric_scope_from_title");
    expect(repaired.raw.screens.find((x) => x.id === s.id)?.composition?.metrics.at(-1)?.numerator.where).toEqual({ field: "Conferido", value: "Pendente" });
  });
  it("remove texto público que o dono não escreveu em vez de certificá-lo", () => {
    const m = manifest(), s = m.screens[0];
    if (!s) throw new Error("Fixture inválida");
    const before = s.blocks.length;
    s.blocks.push({ kind: "paragraph", text: "A melhor plataforma do mercado", source: "user_prompt", evidence: "A melhor plataforma do mercado" } as never);
    const repaired = repairSemanticDraft(semanticPlanSchema.parse(m), prompt);
    expect(repaired.repairs).toContain("unproven_copy_removed");
    expect(repaired.raw.screens[0]?.blocks).toHaveLength(before);
  });
  it("cor pedida pelo dono não vira pergunta nem item sem suporte", () => {
    const colours = `${prompt} Cores: azul-piscina e coral.`, m = manifest(), q = "Confirma as cores?";
    m.business.requirements.push({ id: "req_cor", evidence: "Cores: azul-piscina e coral.", status: "unsupported", screens: [], fields: [], capabilities: [], question: q });
    m.questions = [q] as never;
    const repaired = repairSemanticDraft(semanticPlanSchema.parse(m), colours);
    expect(repaired.repairs).toContain("visual_requirement_native");
    const r = normalizeSemanticPlan(repaired.raw, colours);
    if (!r.ok) throw new Error(r.issues.join("; "));
    expect(planningHold(r.plan.semantic)).toBeNull();
  });
});
