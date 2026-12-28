import { describe, it, expect } from "vitest";
import { mergeTools } from "../awareness";
describe("síntese de funções inéditas", () => {
  it("função fora do catálogo vira cartão custom, não é descartada", () => {
    const r = mergeTools([{ id: "conversor", label: "Álcool x Gasolina", inputs: ["Álcool", "Gasolina"], op: "pct" }], []);
    expect(r[0]).toMatchObject({ id: "custom", label: "Álcool x Gasolina", inputs: ["Álcool", "Gasolina"], op: "pct" });
  });
  it("catálogo nativo segue igual", () => {
    expect(mergeTools([{ id: "timer", label: "Forno", min: 10 }], [])[0]).toEqual({ id: "timer", label: "Forno", min: 10 });
  });
});
