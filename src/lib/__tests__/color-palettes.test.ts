import { describe, it, expect } from "vitest";
import { PALETTE_COMBOS, appendPaletteCombo, appendCustomColors } from "../color-palettes";
import { hasColorHint } from "../site-color-ask";

describe("painel de cores", () => {
  it("tem 12 combinações com 3 cores", () => {
    expect(PALETTE_COMBOS).toHaveLength(12);
    PALETTE_COMBOS.forEach((c) => expect(c.colors.every((h) => /^#[0-9A-F]{6}$/i.test(h))).toBe(true));
  });
  it("combinação vira hex exato no prompt", () => {
    const out = appendPaletteCombo("cria uma loja", PALETTE_COMBOS[0]);
    expect(out).toContain("#C8A24A");
    expect(out).toContain("tema escuro");
    expect(hasColorHint(out)).toBe(true);
  });
  it("personalizado só envia alvos marcados", () => {
    const c = { principal: "#ff0000", secundaria: "#00ff00", fundo: "#ffffff", texto: "#000000", links: "#0000ff" };
    const out = appendCustomColors("x", c, { principal: true, secundaria: false, fundo: true, texto: false, links: false });
    expect(out).toContain("#FF0000");
    expect(out).not.toContain("#00FF00");
    expect(out).toContain("Tema claro");
  });
});
