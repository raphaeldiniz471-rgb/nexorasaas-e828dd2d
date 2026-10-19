import { describe, it, expect } from "vitest";
import { renderAppV2 } from "../apps";
import { editV2, readData, enablePaymentInHtml, isV2App } from "../editor";

const base = () => renderAppV2({ kind: "store", brand: "Urban Pulse", lead: "passos firmes", wa: "", prompt: "loja de calçados", cloud: { url: "https://x.supabase.co", key: "k", app: "a1", guest: true }, items: [
  { name: "Tênis Street Runner", price: "R$ 289,90", description: null, image: "https://img/a.jpg" },
  { name: "Bota Militar Couro", price: "R$ 399,90", description: null, image: "https://img/b.jpg" },
] });

describe("Motor de Edição V2", () => {
  it("reconhece app V2", () => expect(isV2App(base())).toBe(true));

  it("muda o nome em dados, título e og:title", () => {
    const r = editV2(base(), "Mude o nome da loja para JL Store");
    expect(r.renamedTo).toBe("JL Store");
    expect(readData(r.html)!.brand).toBe("JL Store");
    expect(r.html).toContain("<title>JL Store</title>");
    expect(r.html).toContain('og:title" content="JL Store');
  });

  it("muda o preço só do produto citado", () => {
    const r = editV2(base(), "Altere o preço da Bota Militar para R$ 199,90");
    const d = readData(r.html)!;
    expect(d.items[1].price).toBe("R$ 199,90");
    expect(d.items[0].price).toBe("R$ 289,90");
  });

  it("adiciona e remove produto", () => {
    const a = editV2(base(), "Adicione um Tênis Classic Leather por R$ 249,90");
    expect(readData(a.html)!.items.map((i) => i.name)).toContain("Tênis Classic Leather");
    const b = editV2(base(), "Remova o produto Bota Militar Couro");
    expect(readData(b.html)!.items).toHaveLength(1);
  });

  it("troca a foto do produto pela URL anexada exata", () => {
    const url = "https://cdn.example.com/minha-foto.png";
    const r = editV2(base(), "Troque a foto do Tênis Street Runner por essa", [url]);
    const d = readData(r.html)!;
    expect(d.items[0].image).toBe(url);
    expect(d.items[1].image).toBe("https://img/b.jpg");
  });

  it("troca o banner pela imagem anexada", () => {
    const r = editV2(base(), "Mude o banner por essa imagem", ["https://cdn.example.com/b.png"]);
    expect(readData(r.html)!.visuals!.hero).toBe("https://cdn.example.com/b.png");
  });

  it("cor pontual só no botão comprar", () => {
    const r = editV2(base(), "Deixe o botão comprar verde");
    expect(r.html).toMatch(/<style id="nx-edit-v2">[^<]*\[data-buy\][^<]*#22c55e/);
    expect(r.html).not.toContain("/*accent*/");
  });

  it("cor global do site", () => {
    const r = editV2(base(), "Mude a cor principal do site para azul");
    expect(r.html).toContain("/*accent*/");
    expect(r.html).toContain("#3b82f6");
  });

  it("repetir a cor substitui a regra anterior", () => {
    const r1 = editV2(base(), "Deixe o botão comprar verde");
    const r2 = editV2(r1.html, "Deixe o botão comprar vermelho");
    expect(r2.html.match(/\/\*comprar\*\//g)).toHaveLength(1);
    expect(r2.html).toContain("#ef4444");
  });

  it("pedido de integração sem chave abre card", () => {
    const r = editV2(base(), "Agora quero integrar o pagamento com Mercado Pago");
    expect(r.card?.service).toBe("mercadopago");
    expect(r.html).toBe(base());
  });

  it("chave colada é detectada e ativação liga o pagamento", () => {
    const r = editV2(base(), "minha chave APP_USR-1234567890123456789012345-abc");
    expect(r.paymentKey?.provider).toBe("mercadopago");
    expect(readData(enablePaymentInHtml(base())!)!.cloud!.pay).toBe("/api/public/app-pay");
  });

  it("pedido incompreensível explica o que faltou", () => {
    const r = editV2(base(), "hmm talvez");
    expect(r.changes).toHaveLength(0);
    expect(r.missing[0]).toMatch(/não entendi/);
  });

  it("HTML editado continua válido (scripts intactos)", () => {
    const r = editV2(base(), "Mude o nome da loja para Nova</script><b>");
    expect(readData(r.html)).not.toBeNull();
    expect((r.html.match(/<\/script>/g) ?? []).length).toBe((base().match(/<\/script>/g) ?? []).length);
  });
});
