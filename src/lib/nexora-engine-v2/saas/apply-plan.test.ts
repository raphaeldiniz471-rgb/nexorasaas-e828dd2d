import { describe, it, expect } from "vitest";
import { applySaasPlan } from "./apply-plan";
import { normalizeAiEntities } from "./planner";

const html = (d: object, k = "saas") => `<div data-app="${k}"></div><script type="application/json" id="nx-data">${JSON.stringify(d)}</script>`;
const read = (h: string) => JSON.parse(h.match(/id="nx-data">([\s\S]*?)<\/script>/)![1]);
const req = normalizeAiEntities([{ label: "Negócios", singular: "Negócio", view: "kanban", fields: [{ label: "Título", type: "text", required: true, options: null }, { label: "Valor", type: "money", required: false, options: null }, { label: "Etapa", type: "status", required: true, options: ["Lead", "Proposta", "Ganho"] }] }], "", [{ entity: "Negócios", kind: "funnel", title: "Funil" }, { entity: "Negócios", kind: "sum_money", title: "Receita" }, { entity: "Nada", kind: "funnel", title: "x" }])!;

describe("planta da IA aplicada ao SaaS", () => {
  it("entidade com etapas vira kanban e análises inválidas caem", () => {
    expect(req.entities[0].view).toBe("kanban");
    expect(req.dash).toEqual([{ entity: "negocios", kind: "funnel", title: "Funil" }, { entity: "negocios", kind: "sum_money", title: "Receita" }]);
  });
  it("kanban sem campo de etapa volta para tabela", () => {
    const r = normalizeAiEntities([{ label: "Notas", singular: "Nota", view: "kanban", fields: [{ label: "A", type: "text", required: true, options: null }, { label: "B", type: "text", required: false, options: null }] }], "")!;
    expect(r.entities[0].view).toBe("table");
  });
  it("troca só os cadastros do menu e mantém o resto", () => {
    const out = read(applySaasPlan(html({ brand: "X", views: [["painel", "Painel"], ["ent_old", "Old"], ["planos", "Planos"]], ent: [] }), req, { negocios: "sx_t" })!);
    expect(out.brand).toBe("X");
    expect(out.views.map((v: string[]) => v[0])).toEqual(["painel", "ent_negocios", "planos"]);
    expect(out.tables).toEqual({ negocios: "sx_t" });
  });
  it("não mexe em app que não é SaaS", () => expect(applySaasPlan(html({}, "store"), req)).toBeNull());
});
