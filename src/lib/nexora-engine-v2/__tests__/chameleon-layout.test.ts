import { describe, expect, it } from "bun:test";
import { renderChameleonApp } from "../chameleon";

const base = { brand: "X", lead: "", hero: "", noun: "Item", plural: "Itens", icon: "note", color: "#10b981", theme: "dark", categories: ["A"], tabs: ["Início", "Categorias", "Favoritos", "Perfil"], samples: [] } as any;

describe("anatomia por nicho", () => {
  it("finanças viram extrato", () => {
    expect(renderChameleonApp({ ...base, fields: [{ key: "title", label: "Nome", type: "text" }, { key: "v", label: "Valor (R$)", type: "number" }] })).toContain("l-fin");
  });
  it("tarefas viram rotina com círculo", () => {
    const h = renderChameleonApp({ ...base, fields: [{ key: "title", label: "Tarefa", type: "text" }, { key: "ok", label: "Feito", type: "check" }] });
    expect(h).toContain("l-task");
    expect(h).toContain("stroke-dasharray");
  });
  it("demais viram coleção em vitrine", () => {
    expect(renderChameleonApp({ ...base, fields: [{ key: "title", label: "Rótulo", type: "text" }] })).toContain("l-col");
  });
});
