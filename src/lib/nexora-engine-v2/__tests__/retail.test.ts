import { describe, it, expect } from "vitest";
import { JSDOM } from "jsdom";
import { pickListItems, renderAppV2 } from "../apps";

const PROMPT = `Crie uma loja virtual de calçados urbanos chamada Urban Pulse. Produtos:
1. Tênis Street Runner R$ 289,90
2. Bota Cano Curto Couro R$ 389,00
3. Sneaker Casual Branco R$ 259,90
4. Coturno Militar Tratorado R$ 419,00
5. Tênis Slip-On Minimalista R$ 199,90
6. Tênis Skate Low Pro R$ 279,00
7. Tênis Chunky Retrô R$ 349,90
8. Sapatênis Couro Nobuck R$ 299,00.`;

describe("loja de varejo V2", () => {
  it("lê os 8 produtos de uma lista com um item por linha", () => {
    const it8 = pickListItems(PROMPT);
    expect(it8.length).toBe(8);
    expect(it8[0]).toMatchObject({ name: "Tênis Street Runner", price: "R$ 289,90" });
    expect(it8[7]).toMatchObject({ name: "Sapatênis Couro Nobuck", price: "R$ 299,00" });
  });

  it("calçados pedem numeração 37 a 44 e o botão voltar fecha a ficha", () => {
    const html = renderAppV2({ kind: "store", brand: "Urban Pulse", items: pickListItems(PROMPT), wa: "", prompt: PROMPT });
    const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://app.test/" });
    (dom.window as unknown as { scrollTo: () => void }).scrollTo = () => {};
    const d = dom.window.document;
    expect(d.querySelectorAll(".nx-pc").length).toBe(8);
    expect(d.querySelector(".nx-bnav")).not.toBeNull();
    (d.querySelector('[data-open="0"]') as HTMLElement).click();
    const sizes = [...d.querySelectorAll(".nx-sheet [data-size]")].map((b) => b.textContent);
    expect(sizes).toEqual(["37", "38", "39", "40", "41", "42", "43", "44"]);
    expect(dom.window.location.hash).toBe("#p0");
  });
});
