import { describe, it, expect } from "vitest";
import { JSDOM } from "jsdom";
import { renderAppV2 } from "../apps";
describe("bento painel V2", () => {
  it("renderiza painel em blocos com mini-gráfico, evolução e distribuição sem erros", () => {
    const html = renderAppV2({ kind: "saas", brand: "Vyntra", lead: "Gestão financeira", items: [{ name: "Pro", price: "R$ 10", description: null }], wa: "" });
    const errs: string[] = [];
    const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://x.test/" });
    dom.window.addEventListener("error", (e) => errs.push(String(e.message)));
    const d = dom.window.document;
    (d.querySelector('[data-view="conta"]') as HTMLButtonElement).click();
    const f = d.getElementById("login") as HTMLFormElement;
    (f.elements.namedItem("email") as HTMLInputElement).value = "a@b.c";
    f.dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true }));
    for (const t of ["um", "dois"]) {
      (d.querySelector('[data-view="registros"]') as HTMLButtonElement).click();
      const r = d.getElementById("rec") as HTMLFormElement;
      (r.elements.namedItem("t") as HTMLInputElement).value = t;
      r.dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true }));
    }
    (d.querySelector('[data-view="painel"]') as HTMLButtonElement).click();
    expect(d.querySelector(".bento")).toBeTruthy();
    expect(d.querySelector(".nx-spark path")).toBeTruthy();
    expect(d.querySelector(".nx-chart")).toBeTruthy();
    expect(d.querySelector('[data-section="distribuicao"] circle')).toBeTruthy();
    expect(d.querySelector('[data-kpi="registros"] .kpi')?.textContent).toBe("2");
    expect(errs).toEqual([]);
  });
});
