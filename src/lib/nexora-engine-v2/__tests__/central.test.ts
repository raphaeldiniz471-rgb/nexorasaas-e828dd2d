import { describe, expect, it } from "vitest";
import { JSDOM } from "jsdom";
import { centralSpec, pendingQuestions, effectiveEta, isPaused } from "../central";
import { fallbackBlueprint, renderBlueprintApp } from "../app-blueprint";

const FOOD = "App de delivery da hamburgueria Brasa com painel. Cardápio:\n- X Burger R$ 20,00\n- Coca R$ 6,00";
const PHARM = "Aplicativo da farmácia FarmaVida com painel. Produtos:\n- Dipirona R$ 9,90\n- Vitamina C R$ 18,90";

describe("Central de Inteligência", () => {
  it("restaurante pergunta mesas; farmácia pergunta receita, nunca mesas", () => {
    expect(centralSpec(FOOD).ask.map((q) => q.k)).toContain("tables");
    const ph = centralSpec(PHARM);
    expect(ph.ask.map((q) => q.k)).toContain("rx");
    expect(ph.ask.map((q) => q.k)).not.toContain("tables");
    expect(ph.staff).toContain("Separação");
  });
  it("só pergunta o que falta", () => {
    const s = centralSpec(FOOD);
    expect(pendingQuestions(s, { ans: { tables: "12" }, peak: false, paused: [] }).map((q) => q.k)).not.toContain("tables");
  });
  it("modo pico soma 15 min e pausa bloqueia item", () => {
    expect(effectiveEta({ min: 30, max: 45 }, true)).toEqual({ min: 45, max: 60 });
    expect(isPaused({ ans: {}, peak: false, paused: ["Coca"] }, "Coca")).toBe(true);
  });
  it("no app: dono pausa item, cliente vê Esgotado e não abre; pico mostra aviso", async () => {
    const html = renderBlueprintApp(fallbackBlueprint(FOOD), { prompt: FOOD });
    const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://x.test/" });
    const d = dom.window.document;
    dom.window.scrollTo = () => {};
    (d.querySelector('nav button[data-t="admin"]') as HTMLElement).click();
    expect(d.getElementById("admC")!.textContent).toContain("Central de Inteligência");
    expect(d.getElementById("admC")!.textContent).toContain("mesas");
    const pz = d.querySelector('[data-pz="Coca"]') as HTMLInputElement;
    pz.checked = true; pz.dispatchEvent(new dom.window.Event("change"));
    const pk = d.getElementById("cPk") as HTMLInputElement;
    pk.checked = true; pk.dispatchEvent(new dom.window.Event("change"));
    expect(d.getElementById("menuL")!.textContent).toContain("Esgotado hoje");
    expect((d.getElementById("pkB") as HTMLElement).style.display).toBe("");
    (d.querySelector(".it.off") as HTMLElement).click();
    expect(d.getElementById("ov")!.classList.contains("on")).toBe(false);
  });
});
