import { describe, it, expect } from "vitest";
import { JSDOM } from "jsdom";
import { runEngineV2 } from "../index";
import { detectAppKind } from "../apps";

const P = 'Crie um e-commerce completo chamado JL Tech. Produtos: Camisa Básica R$ 39,90; Calça Jeans R$ 49,90; Boné Premium R$ 34,90. Integração Mercado Pago, carrinho e selos de compra segura.';
describe("E-commerce sempre com vitrine completa", () => {
  it("classifica lojas como store (nunca painel)", () => {
    for (const p of [P, "Crie uma loja chamada Bella com vestidos", "E-commerce de eletrônicos com painel administrativo e dashboard"]) expect(detectAppKind(p)).toBe("store");
  });
  it("vitrine: selos, categorias, modal com tamanhos e carrinho com quantidade", () => {
    const r = runEngineV2({ prompt: P, projectName: "JL Tech" });
    expect(r.ok).toBe(true); if (!r.ok) return;
    const dom = new JSDOM(r.html, { runScripts: "dangerously", url: "https://x.test/" });
    const d = dom.window.document; const c = (s: string) => (d.querySelector(s) as HTMLElement).click();
    expect(d.body.classList.contains("nx-store")).toBe(true);
    expect(d.querySelector('[data-section="hero"]')).not.toBeNull();
    expect(d.querySelector('[data-section="selos"]')!.textContent).toContain("Compra segura");
    expect(d.querySelectorAll(".nx-chips button").length).toBe(4);
    c('[data-open="0"]'); expect(d.querySelectorAll("[data-size]").length).toBe(4);
    c('.nx-sheet [data-addn="0"]'); expect(d.querySelector(".nx-cart, .nx-drawer")).toBeNull();
    expect(d.body.textContent).toContain("Escolha um tamanho");
    c('[data-size="M"]'); c('.nx-sheet [data-addn="0"]');
    expect(d.querySelector(".nx-drawer")).not.toBeNull(); c('[data-inc="0"]');
    expect(d.body.textContent).toMatch(/79,80/);
    c('[data-dec="0"]'); expect(d.body.textContent).toMatch(/39,90/);
  });
});
