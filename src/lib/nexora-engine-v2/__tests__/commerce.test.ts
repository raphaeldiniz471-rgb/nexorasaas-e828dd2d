import { describe, it, expect } from "vitest";
import { JSDOM } from "jsdom";
import { COMMERCE_JS } from "../commerce";
import { runEngineV2 } from "../index";

type Lib = { nxQuote: (uf: string, s: number) => Array<{ id: string; cost: number }>; nxDisc: (s: number, c: unknown) => number; nxCpfOk: (s: string) => boolean; nxGenCode: () => string };
const L = new Function(COMMERCE_JS + ";return {nxQuote,nxDisc,nxCpfOk,nxGenCode}")() as Lib;

describe("regras de e-commerce (espelho do banco)", () => {
  it("frete por região: SP PAC 14,90 / Expressa 24,90", () => {
    expect(L.nxQuote("SP", 100).map((o) => o.cost)).toEqual([14.9, 24.9]);
    expect(L.nxQuote("AM", 100).map((o) => o.cost)).toEqual([29.9, 52.9]);
    expect(L.nxQuote("XX", 100)).toEqual([]);
  });
  it("PAC grátis a partir de R$ 199 (expressa continua paga)", () => {
    expect(L.nxQuote("BA", 199).map((o) => o.cost)).toEqual([0, 42.9]);
    expect(L.nxQuote("BA", 198.99)[0].cost).toBe(24.9);
  });
  it("cupom % e R$ nunca deixam o total negativo", () => {
    expect(L.nxDisc(200, { kind: "percent", value: 10 })).toBe(20);
    expect(L.nxDisc(30, { kind: "fixed", value: 50 })).toBe(30);
    expect(L.nxDisc(100, null)).toBe(0);
  });
  it("valida CPF e gera código de cupom", () => {
    expect(L.nxCpfOk("529.982.247-25")).toBe(true);
    expect(L.nxCpfOk("111.111.111-11")).toBe(false);
    expect(L.nxGenCode()).toMatch(/^[A-Z]{4}\d{2}$/);
  });
});

describe("carrinho da loja: cupom, CEP e checkout", () => {
  it("aplica cupom do dono, calcula frete pelo CEP e pede endereço", async () => {
    const r = runEngineV2({ prompt: "Crie um e-commerce chamado Teste Loja. Produtos: Camisa R$ 100,00; Boné R$ 50,00.", projectName: "Teste Loja" });
    expect(r.ok).toBe(true); if (!r.ok) return;
    const dom = new JSDOM(r.html, { runScripts: "dangerously", url: "https://x.test/", beforeParse(w) {
      w.localStorage.setItem("nx_app_Teste Loja", JSON.stringify({ lcp: [{ code: "PROMO10", kind: "percent", value: 10, active: true }] }));
      (w as unknown as { fetch: unknown }).fetch = () => Promise.resolve({ json: () => Promise.resolve({ logradouro: "Av. Paulista", bairro: "Bela Vista", localidade: "São Paulo", uf: "SP" }) });
    } });
    const d = dom.window.document; const c = (s: string) => (d.querySelector(s) as HTMLElement).click();
    c('[data-add="0"]'); c('[data-add="1"]'); c('[data-view="carrinho"]');
    (d.getElementById("cpn-in") as HTMLInputElement).value = "promo10"; c("[data-cpn]");
    expect(d.body.textContent).toContain("PROMO10");
    c("[data-checkout]"); expect(d.body.textContent).toContain("Calcule o frete");
    const cep = d.getElementById("cep") as HTMLInputElement; cep.value = "01310100";
    cep.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    await new Promise((res) => setTimeout(res, 10));
    expect(d.body.textContent).toContain("Av. Paulista");
    c('[data-ship="pac"]');
    // 150 − 15 = 135 (< 199) + PAC SP 14,90 = 149,90
    expect(d.body.textContent).toMatch(/Total: R\$\s?149,90/);
    c("[data-checkout]");
    expect(d.getElementById("ck")).not.toBeNull();
  });
});
