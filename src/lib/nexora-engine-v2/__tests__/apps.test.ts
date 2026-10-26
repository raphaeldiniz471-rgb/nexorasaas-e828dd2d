import { describe, it, expect } from "vitest";
import { JSDOM } from "jsdom";
import { runEngineV2 } from "../index";
import { detectAppKind } from "../apps";

let document: Document; let localStorage: Storage;
function boot(html: string) {
  const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://app.test/" });
  (dom.window as unknown as { open: () => null }).open = () => null;
  document = dom.window.document; localStorage = dom.window.localStorage;
}
const click = (sel: string) => (document.querySelector(sel) as HTMLElement).click();
const submit = (id: string, vals: Record<string, string>) => {
  const f = document.getElementById(id) as HTMLFormElement;
  for (const [k, v] of Object.entries(vals)) (f.elements.namedItem(k) as HTMLInputElement).value = v;
  f.dispatchEvent(new (document.defaultView as unknown as typeof window).Event("submit", { bubbles: true, cancelable: true }));
};

describe("V2 arquétipos de aplicação", () => {
  it("classifica corretamente", () => {
    expect(detectAppKind("Crie um marketplace com vários vendedores")).toBe("marketplace");
    expect(detectAppKind("App de streaming de músicas com playlists")).toBe("media");
    expect(detectAppKind("SaaS de gestão para academias")).toBe("saas");
    expect(detectAppKind("Loja virtual de roupas")).toBe("store");
    expect(detectAppKind("Site institucional da clínica")).toBe(null);
  });
  it("loja sem itens pede os produtos no chat (sem reserva)", () => {
    const r = runEngineV2({ prompt: "Crie uma loja virtual", projectName: "Moda X" });
    expect(r.ok).toBe(false);
    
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
    boot(r.html); click('[data-section="apresentacao"] [data-view="conta"]');
    submit("login", { email: "a@b.com" });
    click('[data-view="registros"]'); submit("rec", { t: "Aluno João" });
    click('[data-view="planos"]'); click('[data-plan="1"]'); click('[data-view="painel"]');
    expect(document.querySelector(".kpi")!.textContent).toBe("1");
    expect(document.body.textContent).toContain("Pro");
    expect(localStorage.getItem("nx_app_Gestor Fit")).toContain("Aluno João");
  });
  it("mídia: player, próxima faixa e favoritos", () => {
    const r = runEngineV2({ prompt: "App de streaming de músicas Som Livre.\n- Aurora - https://x.com/a.mp3\n- Maré - https://x.com/m.mp3\n- Cidade - https://x.com/c.mp3", projectName: "Som Livre" });
    expect(r.ok).toBe(true); if (!r.ok) return;
    boot(r.html);
    click('[data-play="0"]'); click("[data-next]");
    expect(document.querySelector(".bar")!.textContent).toContain("Maré");
    click('[data-open="2"]'); click('[data-fav="2"]'); click('[data-close]'); click('[data-view="biblioteca"]');
    expect(document.body.textContent).toContain("Cidade");
  });
});

describe("apps V2 — pedidos, vendas e assinaturas na nuvem", () => {
  it("runtime usa pedidos, status, vendas do lojista e assinaturas", async () => {
    const { renderAppV2 } = await import("../apps");
    const cloud = { url: "u", key: "k", app: "1" };
    for (const kind of ["store", "saas", "marketplace"] as const) {
      const h = renderAppV2({ kind, brand: "X", items: [{ name: "A", price: "R$ 10", description: null }], wa: "", cloud });
      const js = h.split("<script>")[1].split("</script>")[0];
      expect(() => new Function(js)).not.toThrow();
      expect(js).toContain("nx_app_orders");
      expect(js).toContain("nx_app_subscriptions");
      expect(js).toContain("Minhas vendas");
    }
  });
});

describe("V2 SaaS com apresentação", () => {
  it("visitante vê apresentação, planos e CTA; login leva ao painel", () => {
    const r = runEngineV2({ prompt: "SaaS de gestão PsiFlow. Planos: Básico R$ 49; Pro R$ 99. WhatsApp (11) 98888-7777", projectName: "PsiFlow" });
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(/href="#"|href=""/.test(r.html)).toBe(false);
    boot(r.html);
    expect(document.querySelector('[data-section="apresentacao"]')).not.toBeNull();
    expect(document.body.textContent).toContain("Pro");
    click('[data-section="apresentacao"] [data-view="planos"]');
    expect(document.querySelectorAll("[data-plan]").length).toBe(2);
    click('[data-view="sobre"]'); click('[data-section="apresentacao"] [data-view="conta"]');
    submit("login", { email: "a@b.com" });
    expect(document.body.textContent).toContain("Olá, a@b.com");
    click('[data-view="sobre"]');
    expect(document.querySelector('[data-section="apresentacao"] [data-view="painel"]')).not.toBeNull();
  });
});

describe("V2 SaaS copy empresarial", () => {
  it("público, benefícios, planos e FAQ vindos do prompt; sem invenção", async () => {
    const { saasCopy } = await import("../apps");
    const prompt = "SaaS PsiFlow, plataforma para psicólogos gerenciarem sua clínica.\n- Agenda online\n- Prontuário eletrônico\n- Financeiro\nPlanos: Básico R$ 49; Pro R$ 99.\nPode cancelar quando quiser?\nR: Sim, a qualquer momento.";
    const c = saasCopy(prompt, [{ name: "Básico", price: "R$ 49", description: null }]);
    expect(c.audience).toMatch(/^psicólogos/);
    expect(c.features).toEqual(["Agenda online", "Prontuário eletrônico", "Financeiro"]);
    expect(c.faq[0]).toEqual(["Pode cancelar quando quiser?", "Sim, a qualquer momento."]);
    const r = runEngineV2({ prompt, projectName: "PsiFlow" });
    expect(r.ok).toBe(true); if (!r.ok) return;
    boot(r.html);
    for (const s of ["apresentacao", "publico", "beneficios", "faq"]) expect(document.querySelector(`[data-section="${s}"]`)).not.toBeNull();
    expect(document.body.textContent).toContain("Prontuário eletrônico");
    expect(document.body.textContent).not.toMatch(/depoimento|\d+\s*mil clientes/i);
    const bare = saasCopy("SaaS X. Planos: A R$ 1.", []);
    expect(bare.audience).toBeNull(); expect(bare.features).toEqual([]);
  });
});
