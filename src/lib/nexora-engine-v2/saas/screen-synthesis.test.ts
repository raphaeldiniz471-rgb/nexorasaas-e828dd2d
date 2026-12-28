import { describe, expect, it } from "vitest";
import { compositionMetric, compositionTree, resolveComposition, type Composition, type Metric } from "./screen-synthesis";
import { parseRequirements } from "../structure";

export const synthesisFixture = (): Composition => ({ version: "nexora.composition.v1", topology: "Frota e dossiê", density: "compact", zones: [
  { id: "root", parent: null, layout: "grid", columns: 12, span: 1, content: "container" },
  { id: "metrics", parent: "root", layout: "grid", columns: 3, span: 12, content: "metrics" },
  { id: "facets", parent: "root", layout: "flow", columns: 1, span: 12, content: "facets" },
  { id: "body", parent: "root", layout: "split", columns: 3, span: 12, content: "container" },
  { id: "fleet", parent: "body", layout: "grid", columns: 2, span: 2, content: "records" },
  { id: "dossier", parent: "body", layout: "flow", columns: 1, span: 1, content: "inspector" },
], metrics: [{ id: "hours", entity: "Equipamentos", title: "Horímetro médio", unit: "h", numerator: { operation: "average", field: "Horímetro" }, denominator: null }],
facets: [{ field: "Status", values: ["Disponível", "Locado"] }], inspector: { fields: ["Nome", "Horímetro", "Status"] } });

describe("síntese nativa por contrato", () => {
  it("preserva hierarquia, proporção 2:1 e 12 colunas sem escolher molde por nome", () => {
    const c = synthesisFixture(), tree = compositionTree(c);
    expect(tree?.columns).toBe(12);
    expect(tree?.children.map((z) => z.id)).toEqual(["metrics", "facets", "body"]);
    expect(tree?.children[2]?.children.map((z) => z.span)).toEqual([2, 1]);
    c.topology = "Qualquer operação inédita";
    expect(compositionTree(c)).toEqual({ ...tree, children: tree?.children });
  });
  it("resolve campos rotulados sem alterar o contrato salvo", () => {
    const c = synthesisFixture(), req = parseRequirements("Equipamentos (Nome, Horímetro, Status)."), e = req.entities[0];
    const resolved = resolveComposition(c, req, e);
    expect(resolved.metrics[0]?.numerator.field).toBe("horimetro");
    expect(resolved.facets[0]?.field).toBe("status");
    expect(resolved.inspector?.fields).toEqual(["nome", "horimetro", "status"]);
    expect(c.metrics[0]?.numerator.field).toBe("Horímetro");
  });
  it("materializa encaixes ausentes de contratos antigos sem inventar dados", () => {
    const c = synthesisFixture(); c.zones = c.zones.filter((z) => !["metrics", "facets", "dossier"].includes(z.id));
    const tree = compositionTree(c);
    expect(tree?.children.filter((z) => z.id.startsWith("native_")).map((z) => z.content)).toEqual(["metrics", "facets", "inspector"]);
    expect(c.zones).toHaveLength(3);
  });
  it("corrige apenas largura dos encaixes reservados do reparo antigo", () => {
    const c = synthesisFixture();
    c.zones.push({ id: "bind_metrics", parent: "root", layout: "flow", columns: 1, span: 1, content: "metrics" });
    c.zones.push({ id: "owner_zone", parent: "root", layout: "flow", columns: 1, span: 1, content: "metrics" });
    const tree = compositionTree(c);
    expect(tree?.children.find((z) => z.id === "bind_metrics")?.span).toBe(12);
    expect(tree?.children.find((z) => z.id === "owner_zone")?.span).toBe(1);
    expect(c.zones.find((z) => z.id === "bind_metrics")?.span).toBe(1);
  });
  it("recusa árvores cíclicas, órfãs e excedentes", () => {
    const c = synthesisFixture(), body = c.zones.find((z) => z.id === "body");
    if (!body) throw new Error("Zona ausente");
    body.parent = "fleet"; expect(compositionTree(c)).toBeNull();
    body.parent = "ausente"; expect(compositionTree(c)).toBeNull();
    body.parent = "root"; body.span = 13; expect(compositionTree(c)).toBeNull();
  });
});

describe("métricas tipadas reais", () => {
  const metric = (operation: Metric["numerator"]["operation"]): Metric => ({ id: "hours", entity: "equipamentos", title: "Horas", unit: "h", numerator: { operation, field: operation === "count" ? null : "horimetro" }, denominator: null });
  const rows = [{ horimetro: 120 }, { horimetro: 240 }, { horimetro: "" }, { horimetro: null }];
  it.each([["count", 4], ["sum", 360], ["average", 180], ["min", 120], ["max", 240]] as const)("calcula %s sem converter vazio em número", (op, result) => {
    expect(compositionMetric(metric(op), rows)).toBe(result);
  });
  it("não fabrica média nem divide por zero", () => {
    expect(compositionMetric(metric("average"), [])).toBeNull();
    expect(compositionMetric({ ...metric("sum"), denominator: { operation: "count", field: null } }, [])).toBeNull();
    expect(compositionMetric(metric("sum"), [])).toBe(0);
  });
  it("calcula razões e descarta números não finitos", () => {
    expect(compositionMetric({ ...metric("sum"), denominator: { operation: "count", field: null } }, rows)).toBe(90);
    expect(compositionMetric(metric("average"), [{ horimetro: Infinity }, { horimetro: 12 }])).toBe(12);
  });
  it("conta e soma somente os registros da situação declarada", () => {
    const rows = [{ status: "Ativo", valor: 100 }, { status: "Cancelado", valor: 40 }, { status: "Ativo", valor: 10 }];
    const m = (operation: "count" | "sum", field: string | null): Metric => ({ id: "m", entity: "assinantes", title: "Ativos", unit: null, numerator: { operation, field, where: { field: "status", value: "Ativo" } }, denominator: null });
    expect(compositionMetric(m("count", null), rows)).toBe(2);
    expect(compositionMetric(m("sum", "valor"), rows)).toBe(110);
  });
});
