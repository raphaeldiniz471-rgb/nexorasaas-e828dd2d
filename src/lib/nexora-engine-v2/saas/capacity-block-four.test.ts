import { describe, expect, it, vi } from "vitest";
import { runEngineV2 } from "../index";
import { compileEntitySchema, parseRequirements } from "../structure";
import { planningWarnings } from "./business-contract";
import { guardRequirements, guardSchemaSql } from "./contract-guard";
import { advanceJob, HEAVY_STEPS, newJob } from "./jobs";
import { withNativeBusiness } from "./native-business";
import { nativeSemanticPlan, semanticPlanSchema } from "./semantic-contract";
import * as compiler from "./visual-compiler";

const names = ["Clientes", "Fornecedores", "Produtos", "Categorias", "Vendas", "Compras", "Funcionários", "Veículos", "Contratos", "Orçamentos", "Projetos", "Tarefas", "Pagamentos", "Recebimentos", "Filiais", "Equipamentos", "Garantias", "Devoluções"];
const fields = ["Nome", "CPF", "Telefone", "E-mail", "Endereço", "Bairro", "Cidade", "Estado", "CEP", "Nascimento", "Profissão", "Renda", "Observações", "Origem", "Indicação", "Limite", "Vencimento", "Situação", "Apelido", "Complemento", "Referência", "Ramal"];
const prompt = (count: number, fieldCount: number) => `Crie um SaaS chamado GestorMax para gestão de empresas.\nCadastros:\n${names.slice(0, count).map((name) => `- ${name} (${fields.slice(0, fieldCount).join(", ")})`).join("\n")}`;
const planOf = (p: string) => withNativeBusiness(nativeSemanticPlan(parseRequirements(p), p), p);

describe("Bloco 4A: capacidade e entrega explícita", () => {
  it("preserva os 16 cadastros pedidos, sem transformar o título Cadastros em entidade", () => {
    const req = parseRequirements(prompt(16, 2));
    expect(req.entities.map((e) => e.label)).toEqual(names.slice(0, 16));
    expect(req.overflow).toBeUndefined();
  });
  it("preserva exatamente 20 campos em cada um dos 16 cadastros", () => {
    const req = parseRequirements(prompt(16, 20));
    expect(req.entities).toHaveLength(16);
    for (const e of req.entities) expect(e.fields.map((f) => f.label)).toEqual(fields.slice(0, 20));
    expect(guardRequirements(req)).toMatchObject({ ok: true });
    expect(guardSchemaSql(compileEntitySchema("gestormax", req.entities))).toMatchObject({ ok: true });
  });
  it("o contrato da leitura aceita 16 entidades e 20 campos, recusando a 17ª entidade ou o 21º campo", () => {
    const p = prompt(16, 20), plan = planOf(p);
    const entities = plan.requirements.entities.map((e) => ({ label: e.label, singular: e.singular, view: e.view ?? "table", fields: e.fields.map((f) => ({ label: f.label, type: f.type, required: f.required, options: f.options ?? null })) }));
    const raw = { ...plan.semantic, entities, dashboard: [] };
    expect(semanticPlanSchema.safeParse(raw).success).toBe(true);
    expect(semanticPlanSchema.safeParse({ ...raw, entities: [...entities, entities[0]] }).success).toBe(false);
    expect(semanticPlanSchema.safeParse({ ...raw, entities: entities.map((e) => ({ ...e, fields: [...e.fields, e.fields[0]] })) }).success).toBe(false);
  });
  it("nomina os cadastros e campos excedentes em avisos, em vez de descartá-los em silêncio", () => {
    const p = prompt(18, 22), plan = planOf(p);
    expect(plan.requirements.entities).toHaveLength(16);
    expect(plan.requirements.overflow?.entities).toEqual(["Garantias", "Devoluções"]);
    expect(plan.requirements.overflow?.fields).toHaveLength(16);
    expect(plan.requirements.overflow?.fields[0]?.fields).toEqual(["Referência", "Ramal"]);
    const warnings = planningWarnings(plan.semantic);
    expect(warnings.some((w) => w.includes("Garantias, Devoluções"))).toBe(true);
    expect(warnings.filter((w) => w.includes("Referência, Ramal"))).toHaveLength(16);
  });
  it("compila um SaaS de 16 cadastros e 20 campos por cadastro, nunca uma página institucional", () => {
    const r = runEngineV2({ prompt: prompt(16, 20) });
    if (!r.ok) throw new Error(r.reason);
    const data = JSON.parse(r.html.match(/id="nx-data">([\s\S]*?)<\/script>/)?.[1] ?? "{}") as { compiler: string; ent: Array<{ fields: unknown[] }> };
    expect(data.compiler).toBe("nexora.visual.v1");
    expect(data.ent).toHaveLength(16);
    expect(data.ent.every((e) => e.fields.length === 20)).toBe(true);
    expect(r.stages).toContain("saas:compiled");
  });
  it("a fila retoma o contrato grande entre chamadas e não junta duas etapas pesadas", async () => {
    const p = prompt(16, 20), plan = planOf(p), calls: string[] = [];
    const first = await advanceJob(newJob("capacity", 0, { prompt: p, req: plan.requirements, semantic: plan.semantic }), async (step) => { calls.push(step); return { ok: true }; }, () => 0, 20_000, 8_000, HEAVY_STEPS);
    expect(calls).toEqual(["enrich"]);
    expect(first.step).toBe("plan");
    const second = await advanceJob(first, async (step) => { calls.push(step); return { ok: true }; }, () => 0, 20_000, 8_000, HEAVY_STEPS);
    expect(calls).toEqual(["enrich", "plan", "guard", "schema", "migrate"]);
    expect(second.step).toBe("screens");
    expect(second.data["req"]).toEqual(plan.requirements);
  });
  it("se ambas as tentativas de compilação falham, recusa a entrega em vez de gerar um site", () => {
    const compile = vi.spyOn(compiler, "compileSemanticApp").mockReturnValue(null);
    try {
      const r = runEngineV2({ prompt: prompt(16, 20) });
      expect(r.ok).toBe(false);
      if (r.ok) throw new Error("Não deveria entregar HTML");
      expect(r.reason).toBe("INVALID_SAAS_CONTRACT");
      expect(r.questions).toHaveLength(1);
      expect(compile).toHaveBeenCalledTimes(2);
    } finally { compile.mockRestore(); }
  });
});
