import { describe, it, expect } from "vitest";
import { parseCatalogIntent, synthesizeCatalog, wantsLightTheme, parseAmount } from "../intent";
import { runEngineV2, appItemNamesV2 } from "../index";

const TERNOS = "Cria uma loja de ternos no preço de 200 reais cria essa loja com 5 ternos até 200 reais, nome da loja:ternos moda, as cores da loja devem ser branco e laranja";
const prices = (p: string) => synthesizeCatalog(parseCatalogIntent(p)!).map((x) => Number(x.price!.replace(/[^\d,]/g, "").replace(",", ".")));

describe("interpretador de catálogo", () => {
  it("5 ternos até 200 → 5 itens de terno, todos ≤ 200", () => {
    const ci = parseCatalogIntent(TERNOS)!;
    expect(ci.count).toBe(5);
    expect(ci.noun).toBe("ternos");
    expect(ci.max).toBe(200);
    const it = synthesizeCatalog(ci);
    expect(it).toHaveLength(5);
    expect(it.every((x) => /^Terno/.test(x.name))).toBe(true);
    expect(prices(TERNOS).every((v) => v <= 200 && v > 0)).toBe(true);
  });
  it("valores por extenso e faixa", () => {
    expect(parseAmount("duzentos e cinquenta")).toBe(250);
    const ci = parseCatalogIntent("quero cinco modelos de vestidos na faixa de 150 a 190 reais")!;
    expect(ci).toMatchObject({ count: 5, min: 150, max: 190 });
    expect(prices("quero cinco modelos de vestidos na faixa de 150 a 190 reais").every((v) => v >= 150 && v <= 190)).toBe(true);
  });
  it("no máximo duzentos", () => {
    expect(parseCatalogIntent("faz uma loja com oito tênis no máximo duzentos reais")).toMatchObject({ count: 8, max: 200 });
  });
  it("sem quantidade não inventa", () => {
    expect(parseCatalogIntent("cria uma loja de ternos")).toBeNull();
  });
  it("tema branco e laranja vira tema claro; padrão continua escuro", () => {
    expect(wantsLightTheme(TERNOS)).toBe(true);
    expect(wantsLightTheme("loja de tênis com botão laranja")).toBe(false);
  });
  it("pipeline gera os 5 ternos, sem texto de pergunta, em tema claro", () => {
    const r = runEngineV2({ prompt: TERNOS, projectName: "Novo projeto" } as never);
    expect(r.ok).toBe(true);
    const data = JSON.parse((r as { html: string }).html.match(/id="nx-data">([^<]*)</)![1]);
    expect(data.items).toHaveLength(5);
    expect(data.items.some((x: { name: string }) => /\?|Quais/.test(x.name))).toBe(false);
    expect((r as { html: string }).html).not.toContain(" nx-dk");
    expect(appItemNamesV2({ prompt: TERNOS, projectName: "Novo projeto" } as never)).toEqual(data.items.map((x: { name: string }) => x.name));
  });
});
