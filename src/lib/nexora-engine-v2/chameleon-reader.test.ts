import { describe, it, expect } from "vitest";
import { buildChameleonSpec, readCategories, withDeclaredTabs } from "./chameleon";
const P = `App FinFlow de gastos.
Abas: Início, Gastos, Categorias, Perfil
Gastos:
- Mercado mensal (alimentação)
- Abastecimento do carro (transporte)
- Aluguel e contas residenciais (moradia)`;
describe("leitor de ponta a ponta", () => {
  it("ignora a linha de abas e lê grupos dos itens", () => {
    expect(readCategories(P)).toEqual(["Alimentação", "Transporte", "Moradia"]);
  });
  it("lê linha Categorias: real", () => {
    expect(readCategories("Categorias: Moradia, Saúde e Lazer")).toEqual(["Moradia", "Saúde", "Lazer"]);
  });
  it("app de gastos ganha seletor Despesa/Receita", () => {
    const s = buildChameleonSpec(P, "FinFlow");
    expect(s.fields.find((f) => f.key === "kind")?.options).toEqual(["Despesa", "Receita"]);
  });
  it("cada exemplo recebe sua categoria", () => {
    const s = withDeclaredTabs(buildChameleonSpec(P, "FinFlow"), [{ title: "Gastos", lines: ["- Mercado mensal (alimentação)", "- Abastecimento do carro (transporte)"] }]);
    expect(s.samples.map((x) => x.cat)).toEqual(["Alimentação", "Transporte"]);
  });
});
