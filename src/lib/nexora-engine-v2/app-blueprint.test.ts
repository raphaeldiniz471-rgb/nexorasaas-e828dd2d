import { test, expect } from "vitest";
import { isApplicationPrompt, isCommercialStorePrompt, fallbackBlueprint, normalizeBlueprint, computeBag, renderBlueprintApp, pickPromptPalette } from "./app-blueprint";

const P = `Crie um aplicativo mobile-first completo de Delivery de Hamburgueria Artesanal chamado "Burger Vault". Cores preto e laranja.

Cardápio inicial com produtos e valores:
1. Smash Burger Clássico - R$ 28,90 (Pão brioche, queijo)
2. Bacon Trufado Supreme - R$ 36,90 (Pão australiano)
3. Barbecue Crispy - R$ 34,90 (Onion crispy)
4. Batata Rústica com Alecrim - R$ 18,90 (Porção)
5. Onion Rings Crocantes - R$ 21,90 (Porção)
6. Refrigerante Lata 350ml - R$ 7,50 (Coca)

Funcionalidades:
- Modal de adicionais (Bacon extra +R$ 5,00, Queijo extra +R$ 4,00) e observação
- Taxa de entrega fixa de R$ 6,00, grátis acima de R$ 70,00
- Pagamento: Pix, Cartão na entrega ou Dinheiro com troco
- Rastreio: Confirmado → Na Cozinha → Saiu para Entrega → Entregue
- Painel do dono para o restaurante`;

test("reconhece aplicativo de delivery e não loja comum", () => {
  expect(isApplicationPrompt(P)).toBe(true);
  expect(isApplicationPrompt("Crie uma loja de ternos: Terno Slim R$ 200")).toBe(false);
});

test("planta nativa lê tudo do prompt", () => {
  const bp = fallbackBlueprint(P);
  expect(bp.appName).toBe("Burger Vault");
  expect(bp.items.length).toBe(6);
  expect(bp.addons).toEqual([{ name: "Bacon extra", price: 5 }, { name: "Queijo extra", price: 4 }]);
  expect(bp.deliveryFee).toBe(6);
  expect(bp.freeDeliveryOver).toBe(70);
  expect(bp.trackingSteps).toEqual(["Confirmado", "Na Cozinha", "Saiu para Entrega", "Entregue"]);
  expect(bp.payments).toEqual(["Pix", "Cartão na entrega", "Dinheiro"]);
  expect(bp.hasAdmin).toBe(true);
});

test("IA não consegue inventar preço ou taxa", () => {
  const bp = normalizeBlueprint({ appName: "Outro", addons: [{ name: "Ovo", price: 9.99 }], deliveryFee: 12.34, freeDeliveryOver: null, trackingSteps: [], hasAdmin: false, tagline: null }, P);
  expect(bp.appName).toBe("Burger Vault");
  expect(bp.addons.some((a) => a.name === "Ovo")).toBe(false);
  expect(bp.deliveryFee).toBe(6);
});

test("taxa R$ 6 abaixo de R$ 70 e grátis a partir de R$ 70", () => {
  expect(computeBag([{ price: 28.9, qty: 1, extras: 5 }], 6, 70)).toEqual({ subtotal: 33.9, delivery: 6, total: 39.9 });
  expect(computeBag([{ price: 36.9, qty: 2, extras: 0 }], 6, 70)).toEqual({ subtotal: 73.8, delivery: 0, total: 73.8 });
  expect(computeBag([], 6, 70).total).toBe(0);
});

test("app gerado tem telas de aplicativo e roda o cálculo embutido", () => {
  const html = renderBlueprintApp(fallbackBlueprint(P), { prompt: P });
  for (const s of ['id="menu"', 'id="bag"', 'id="orders"', 'id="admin"', "Painel do dono", "sem cebola", "Troco"]) expect(html).toContain(s);
  const js = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].pop()![1];
  expect(() => new Function(js)).not.toThrow();
});

import { pickAccentHex } from "./app-blueprint";
import { renderCanonicalSiteHtml } from "../site-canonical-render";
test("cor de destaque ignora preto/branco e usa a cor viva", () => {
  expect(pickAccentHex("preto (#18181b), laranja (#f97316) e branco (#ffffff)")).toBe("#f97316");
  expect(pickAccentHex("só #000000 e #ffffff")).toBeNull();
});
test("app de delivery é blindado contra fotos e estilos de site", () => {
  const P = "Crie um aplicativo de delivery chamado Burger Vault. Cardápio:\n1. Smash - R$ 28,90\n2. Batata - R$ 18,90";
  const html = renderBlueprintApp(fallbackBlueprint(P), { prompt: P });
  expect(html).toContain('data-app="delivery"');
  expect(renderCanonicalSiteHtml(html, "hamburgueria")).toBe(html);
});
import { splitDesc } from "./app-blueprint";
test("nome com descrição entre parênteses é separado", () => {
  expect(splitDesc("Smash Burger Clássico -  (Pão brioche, cheddar)")).toEqual({ name: "Smash Burger Clássico", desc: "Pão brioche, cheddar" });
  expect(splitDesc("Batata")).toEqual({ name: "Batata", desc: "" });
});

import { extractOps, itemCategory, computeTotals } from "./app-blueprint";
const P2 = P + `\n- Aberto das 18h às 23h, entrega em 30-45 min, retirada no balcão\n- Cupom VAULT10 com 10% de desconto acima de R$ 50,00\n- Contato por WhatsApp. Chave Pix: burger@vault.com.br`;
test("blocos universais só leem o que está no prompt", () => {
  const o = extractOps(P2);
  expect(o.hours).toBe("18h às 23h");
  expect(o.eta).toBe("30-45 min");
  expect(o.pickup).toBe(true);
  expect(o.coupons).toEqual([{ code: "VAULT10", kind: "pct", value: 10, min: 50 }]);
  expect(o.pixKey).toBe("burger@vault.com.br");
  const none = extractOps(P);
  expect(none.coupons).toEqual([]);
  expect(none.hours).toBeNull();
  expect(none.pickup).toBe(false);
});
test("categorias universais por nome", () => {
  expect(itemCategory("Smash Burger Clássico")).toBe("Lanches");
  expect(itemCategory("Batata Rústica")).toBe("Porções");
  expect(itemCategory("Refrigerante Lata")).toBe("Bebidas");
});
test("cupom respeita mínimo e retirada zera entrega", () => {
  const c = { code: "VAULT10", kind: "pct" as const, value: 10, min: 50 };
  expect(computeTotals([{ price: 28.9, qty: 1, extras: 0 }], 6, 70, c, false)).toMatchObject({ discount: 0, delivery: 6, total: 34.9 });
  expect(computeTotals([{ price: 30, qty: 2, extras: 0 }], 6, 70, c, false)).toMatchObject({ discount: 6, delivery: 6, total: 60 });
  expect(computeTotals([{ price: 30, qty: 1, extras: 0 }], 6, 70, null, true)).toMatchObject({ delivery: 0, total: 30 });
});
test("app traz busca, categorias, cupom, WhatsApp, endereço e Pix copia e cola", () => {
  const html = renderBlueprintApp(fallbackBlueprint(P2), { prompt: P2 });
  for (const s of ['id="sQ"', 'id="chips"', 'id="cpI"', 'id="cW"', 'id="cNu"', 'id="cB"', "18h às 23h", "NXPIX", "Retirada"]) expect(html).toContain(s);
  const js = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].pop()![1];
  expect(() => new Function(js)).not.toThrow();
});
test("linha de cupom com preço não vira item do cardápio", () => {
  const p = `Crie um aplicativo de delivery chamado "X". Cardápio:\n1. Smash Burger - R$ 30,00\n2. Batata - R$ 18,90\nCupom VAULT10 com 10% acima de R$ 50,00. Taxa de entrega R$ 6,00.`;
  expect(fallbackBlueprint(p).items.map((i) => i.name)).toEqual(["Smash Burger", "Batata"]);
});
test("descrições longas entre parênteses não descartam itens", () => {
  const p = `Crie um aplicativo de delivery chamado "X". Cardápio:\n1. Smash Burger Clássico - R$ 28,90 (Pão brioche, 2 smash burgers 90g, queijo cheddar derretido e maionese da casa)\n2. Onion Rings Crocantes - R$ 21,90 (Anéis de cebola empanados acompanhados de molho especial da casa)\n3. Refrigerante Lata 350ml - R$ 7,50 (Coca-Cola, Coca Zero)`;
  const bp = fallbackBlueprint(p);
  expect(bp.items.map((i) => i.name)).toEqual(["Smash Burger Clássico", "Onion Rings Crocantes", "Refrigerante Lata 350ml"]);
  expect(bp.items[0].description).toContain("Pão brioche");
});


test("desambiguação comercial: varejo e e-commerce não viram blueprint de delivery", () => {
  // Menções incidentais de entrega ou restaurantes em lojas de varejo.
  expect(isCommercialStorePrompt("Crie uma loja de roupas com taxa de entrega")).toBe(true);
  expect(isCommercialStorePrompt("Crie uma loja de acessórios para restaurantes")).toBe(true);
  expect(isApplicationPrompt("Crie uma loja de roupas com taxa de entrega")).toBe(false);
  expect(isApplicationPrompt("Crie uma loja de acessórios para restaurantes")).toBe(false);

  // Varejo com menção a app e delivery.
  expect(isCommercialStorePrompt("Crie um app para minha loja de roupas com entrega delivery e Pix")).toBe(true);
  expect(isCommercialStorePrompt("Crie uma loja virtual de calçados com aplicativo e frete PAC/SEDEX")).toBe(true);
  expect(isCommercialStorePrompt("Quero vender produtos pela internet com app de catálogo e carrinho")).toBe(true);
  expect(isCommercialStorePrompt("Crie um e-commerce de acessórios com aplicativo mobile e delivery")).toBe(true);
  expect(isApplicationPrompt("Crie um app para minha loja de roupas com entrega delivery e Pix")).toBe(false);
  expect(isApplicationPrompt("Crie uma loja virtual de calçados com aplicativo e frete PAC/SEDEX")).toBe(false);

  // E-commerce de alimentos e bebidas gourmet mantém precedência comercial.
  expect(isCommercialStorePrompt("Crie uma loja virtual de chocolates artesanais, vinhos e cafés gourmet com carrinho e checkout")).toBe(true);
  expect(isApplicationPrompt("Crie uma loja virtual de chocolates artesanais, vinhos e cafés gourmet com carrinho e checkout")).toBe(false);
  expect(isCommercialStorePrompt("Crie um e-commerce de açaí congelado, polpas de frutas e água mineral em fardos com frete PAC")).toBe(true);
  expect(isApplicationPrompt("Crie um e-commerce de açaí congelado, polpas de frutas e água mineral em fardos com frete PAC")).toBe(false);
  expect(isCommercialStorePrompt("Loja virtual de vinhos, queijos artesanais e pães especiais com carrinho")).toBe(true);
  expect(isApplicationPrompt("Loja virtual de vinhos, queijos artesanais e pães especiais com carrinho")).toBe(false);

  // Delivery local legítimo permanece no App Blueprint.
  expect(isApplicationPrompt("Crie um aplicativo de delivery para a Pizzaria Bella Napoli com cardápio e taxa R$ 5")).toBe(true);
  expect(isApplicationPrompt("App de delivery de hambúrguer com motoboy e adicionais")).toBe(true);
  expect(isApplicationPrompt("Crie um aplicativo de disk gás e água mineral com entregador")).toBe(true);
  expect(isApplicationPrompt("App de delivery de açaí com cardápio de copos e complementos")).toBe(true);
});


test("paleta rotulada aceita ponto final como separador", () => {
  expect(pickPromptPalette("Fundo: #F7F5F2. Cor principal: #5E7D6A. Destaque: #D4AF37")).toMatchObject({
    bg: "#F7F5F2", primary: "#5E7D6A", accent: "#D4AF37",
  });
});
