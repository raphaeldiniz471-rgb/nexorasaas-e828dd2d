// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { runEngineV2 } from "../index";
import { detectAppKind } from "../apps";

function boot(html: string) {
  localStorage.clear();
  document.documentElement.innerHTML = html.replace(/^<!doctype html><html[^>]*>/i, "").replace(/<\/html>$/, "");
  const code = document.querySelectorAll("script")[1].textContent!;
  new Function(code)();
  return document;
}
const click = (sel: string) => (document.querySelector(sel) as HTMLElement).click();
const submit = (id: string, vals: Record<string, string>) => {
  const f = document.getElementById(id) as HTMLFormElement;
  for (const [k, v] of Object.entries(vals)) (f.elements.namedItem(k) as HTMLInputElement).value = v;
  f.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
};

describe("V2 arquétipos de aplicação", () => {
  beforeEach(() => { (window as unknown as { open: () => null }).open = () => null; });
  it("classifica corretamente", () => {
    expect(detectAppKind("Crie um marketplace com vários vendedores")).toBe("marketplace");
    expect(detectAppKind("App de streaming de músicas com playlists")).toBe("media");
    expect(detectAppKind("SaaS de gestão para academias")).toBe("saas");
    expect(detectAppKind("Loja virtual de roupas")).toBe("store");
    expect(detectAppKind("Site institucional da clínica")).toBe(null);
  });
  it("pergunta quando faltam itens reais", () => {
    const r = runEngineV2({ prompt: "Crie uma loja virtual", projectName: "Moda X" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.questions?.length).toBe(1);
  });
  it("loja: busca, carrinho, total e pedido", () => {
    const r = runEngineV2({ prompt: "Loja virtual Moda X. Produtos: Camiseta R$ 50; Calça R$ 120. WhatsApp (11) 98888-7777", projectName: "Moda X" });
    expect(r.ok).toBe(true); if (!r.ok) return;
    boot(r.html);
    expect(document.querySelectorAll("[data-add]").length).toBe(2);
    click('[data-add="0"]'); click('[data-add="1"]'); click('[data-view="carrinho"]');
    expect(document.body.textContent).toMatch(/170,00/);
    click("[data-checkout]");
    expect(document.body.textContent).toContain("Aguardando pagamento");
  });
  it("marketplace: vendedor publica e comprador encontra na busca", () => {
    const r = runEngineV2({ prompt: "Marketplace Feira Já com vários vendedores. Produtos: Mel R$ 30.", projectName: "Feira Já" });
    expect(r.ok).toBe(true); if (!r.ok) return;
    boot(r.html);
    click('[data-view="vender"]');
    submit("sell", { name: "Queijo minas", price: "45", seller: "Sítio Bom" });
    click('[data-view="catalogo"]');
    expect(document.body.textContent).toContain("Vendido por Sítio Bom");
  });
  it("saas: login, CRUD, plano e persistência", () => {
    const r = runEngineV2({ prompt: "SaaS Gestor Fit. Planos: Básico R$ 49; Pro R$ 99.", projectName: "Gestor Fit" });
    expect(r.ok).toBe(true); if (!r.ok) return;
    boot(r.html);
    submit("login", { email: "a@b.com" });
    click('[data-view="registros"]'); submit("rec", { t: "Aluno João" });
    click('[data-view="planos"]'); click('[data-plan="1"]'); click('[data-view="painel"]');
    expect(document.querySelector(".kpi")!.textContent).toBe("1");
    expect(document.body.textContent).toContain("Pro");
    expect(localStorage.getItem("nx_app_Gestor Fit")).toContain("Aluno João");
  });
  it("mídia: player, próxima faixa e favoritos", () => {
    const r = runEngineV2({ prompt: "App de streaming de músicas Som Livre. Faixas: Aurora; Maré; Cidade.", projectName: "Som Livre" });
    expect(r.ok).toBe(true); if (!r.ok) return;
    boot(r.html);
    click('[data-play="0"]'); click("[data-next]");
    expect(document.querySelector('[data-section="player"]')!.textContent).toContain("Maré");
    click('[data-fav="2"]'); click('[data-view="biblioteca"]');
    expect(document.body.textContent).toContain("Cidade");
  });
});
