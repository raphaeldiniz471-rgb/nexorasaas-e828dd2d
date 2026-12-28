import { describe, expect, it } from "vitest";
import { sourceClauses, writtenNumbers } from "./business-contract";
import { declaredEntities } from "../structure";
import { normalizeSemanticPlan, repairSemanticDraft, semanticPlanSchema } from "./semantic-contract";
import { manifest, prompt } from "./business-execution.fixture";

const FLEET = `Cadastros e regras:
1. Veículos (Placa, Modelo, Status: Disponível, Em Rota, Oficina) em lista com ficha.
2. Motoristas (Nome, CNH, Status: Ativo, Férias, Inativo) com foto da CNH.
3. Viagens (Destino, Valor do Frete, Status: Planejada, Em Andamento, Concluída) com vínculo ao Veículo. Exibir em formato de quadro pelo status.
Painel inicial com métricas:
- Soma do valor dos fretes das viagens`;

describe("leitura curativa: formatação humana não reprova a leitura correta", () => {
  it("números de lista e títulos com dois-pontos não viram cláusulas obrigatórias", () => {
    const clauses = sourceClauses(FLEET);
    expect(clauses).not.toContain("1.");
    expect(clauses).not.toContain("Cadastros e regras:");
    expect(clauses).toContain("Exibir em formato de quadro pelo status.");
    expect(clauses).toContain("Soma do valor dos fretes das viagens");
  });
  it("'3 mil' vale 3000", () => {
    expect(writtenNumbers("acima de 3 mil reais")).toContain(3000);
    expect(writtenNumbers("R$ 3.000")).toContain(3000);
  });
  it("opções de status separadas por vírgula ficam no mesmo campo", () => {
    const vehicles = declaredEntities(FLEET).find((e) => e.label === "Veículos");
    expect(vehicles?.fields.map((f) => f.label)).toEqual(["Placa", "Modelo", "Status"]);
    expect(vehicles?.fields.find((f) => f.label === "Status")?.options).toEqual(["Disponível", "Em Rota", "Oficina"]);
  });
  it("a instrução de quadro de um item numerado não vaza para o item anterior", () => {
    const views = Object.fromEntries(declaredEntities(FLEET).map((e) => [e.label, e.view ?? null]));
    expect(views).toEqual({ "Veículos": "master_detail", "Motoristas": null, "Viagens": "kanban" });
  });
  it("contagem com campo, painel global com lista e pergunta sem pendência são reparados", () => {
    const m = semanticPlanSchema.parse(manifest());
    m.questions = ["Qual é o cadastro pai do checklist?"];
    m.screens.push({ id: "painel", path: "/painel", label: "Painel", purpose: "Painel", kind: "dashboard", access: "authenticated", entity: null, fields: [], blocks: [], actions: [],
      composition: { version: "nexora.composition.v1", topology: "Painel", density: "compact", zones: [
        { id: "root", parent: null, layout: "grid", columns: 2, span: 1, content: "container" },
        { id: "kpis", parent: "root", layout: "flow", columns: 1, span: 1, content: "metrics" },
        { id: "lista", parent: "root", layout: "flow", columns: 1, span: 1, content: "records" },
      ], metrics: [{ id: "total", entity: "Máquinas", title: "Máquinas", unit: null, numerator: { operation: "count", field: "Nome", where: null }, denominator: null }], facets: [], inspector: null } });
    const { raw, repairs } = repairSemanticDraft(m, prompt);
    expect(repairs).toEqual(expect.arrayContaining(["count_without_field", "global_screen_without_records", "unanchored_question"]));
    const r = normalizeSemanticPlan(raw, prompt);
    if (!r.ok) throw new Error(r.issues.join("; "));
  });
  it("capacidade declarada sem citação é ligada ao requisito do próprio cadastro; evidência em outra caixa é reancorada", () => {
    const m = manifest();
    const first = m.business.requirements[0];
    if (!first) throw new Error("Fixture inválida");
    first.capabilities = first.capabilities.filter((c) => c !== "fotos");
    first.fields = [{ entity: "Vistorias", field: "Título" }];
    const vistorias = m.business.requirements.find((r) => r.evidence.startsWith("Vistorias"));
    if (!vistorias) throw new Error("Fixture inválida");
    vistorias.evidence = vistorias.evidence.toLowerCase();
    const { raw } = repairSemanticDraft(semanticPlanSchema.parse(m), prompt);
    expect(raw.business?.requirements.some((r) => r.capabilities.includes("fotos"))).toBe(true);
    const r = normalizeSemanticPlan(raw, prompt);
    if (!r.ok) throw new Error(r.issues.join("; "));
  });
  it("continua recusando o que muda o negócio: limiar inventado", () => {
    const m = manifest();
    const rule = m.business.rules[0];
    if (!rule) throw new Error("Fixture inválida");
    rule.right = { field: null, literal: 500, evidence: null };
    const { raw } = repairSemanticDraft(semanticPlanSchema.parse(m), prompt);
    const r = normalizeSemanticPlan(raw, prompt);
    expect(r.ok).toBe(false);
  });
});

describe("leitura curativa: apresentação pública", () => {
  it("leitura sem página de apresentação recebe a tela nativa e segue válida", () => {
    const repaired = repairSemanticDraft(semanticPlanSchema.parse(manifest()), prompt);
    expect(repaired.repairs).toContain("presentation_native");
    expect(repaired.raw.screens[0]).toMatchObject({ id: "sobre", path: "/", kind: "presentation", access: "public", entity: null });
    expect(normalizeSemanticPlan(repaired.raw, prompt).ok).toBe(true);
  });
  it("não duplica a apresentação que a leitura trouxe nem cria quando o dono proibiu", () => {
    const again = repairSemanticDraft(repairSemanticDraft(semanticPlanSchema.parse(manifest()), prompt).raw, prompt);
    expect(again.raw.screens.filter((s) => s.kind === "presentation")).toHaveLength(1);
    const forbidden = repairSemanticDraft(semanticPlanSchema.parse(manifest()), prompt + "\nSem landing page.");
    expect(forbidden.raw.screens.some((s) => s.kind === "presentation")).toBe(false);
  });
});
