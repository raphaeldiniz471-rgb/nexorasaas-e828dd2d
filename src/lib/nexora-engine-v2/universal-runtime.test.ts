import { describe, expect, it } from "vitest";
import { JSDOM } from "jsdom";
import { compileUniversalProject } from "./universal-compiler";
import { buildUniversalIR } from "./ir/builder";
import type { UniversalIR } from "./ir/schema";
import { resolveCapabilities, CAPABILITY_REGISTRY, type CapabilityId } from "./capabilities/registry";
import { UNIVERSAL_PIX_RUNTIME, UNIVERSAL_RUNTIME } from "./universal/runtime";
import type { PublicContentInput } from "./universal/content";
import { pixCode } from "./pix";

const ALL: CapabilityId[] = ["presentation.contact", "commerce.cart", "commerce.payment", "booking.services", "records.crud", "routine.checklist", "dashboard.metrics"];
function irFor(caps: CapabilityId[] = ALL): UniversalIR {
  const base = buildUniversalIR({ prompt: "Crie um site institucional para Aurora" });
  const r = resolveCapabilities(caps);
  const hasRecords = r.blocks.includes("records");
  return {
    ...base, flows: [],
    entities: hasRecords ? [{ slug: "clientes", label: "Clientes", singular: "Cliente", view: "table", relations: [], fields: [
      { name: "nome", label: "Nome", type: "text", required: true }, { name: "email", label: "E-mail", type: "email", required: false },
      { name: "telefone", label: "Telefone", type: "phone", required: false }, { name: "valor", label: "Valor", type: "money", required: false },
    ] }] : [],
    screens: r.blocks.map((block, i) => ({ id: block, path: i ? `/${block}` : "/", label: block, access: "public" as const, blocks: [block], entitySlug: block === "records" && hasRecords ? "clientes" : null })),
    modules: r.blocks.map(block => ({ id: `mod_${block}`, block, label: block, capabilities: r.resolved.filter(c => CAPABILITY_REGISTRY[c].block === block), entitySlugs: block === "records" && hasRecords ? ["clientes"] : [], screenIds: [block] })),
    permissions: { mode: "public", roles: ["public"], privateRecordsByDefault: true, serverAuthRequired: true, tenantIsolation: r.resolved.includes("data.isolation") },
    capabilities: { requested: r.requested, resolved: r.resolved, autoAdded: r.autoAdded, serverEnforced: r.serverEnforced, unmetConditions: [] },
    facts: { ...base.facts, whatsapp: "21997002538" },
  };
}
const CONTENT: PublicContentInput = {
  catalog: [{ id: "tapete", title: "Tapete", price: 190 }, { id: "caneta", title: "Caneta", price: 19.99 }, { id: "bala", title: "Bala", price: 0.1 }, { id: "sob_medida", title: "Sob medida" }],
  services: [{ id: "corte", title: "Corte", price: 40 }], tasks: [{ id: "agua", title: "Beber água" }, { id: "treino", title: "Treinar" }],
};
function screens(opts: { ir?: UniversalIR; content?: PublicContentInput; key?: string } = {}) {
  const res = compileUniversalProject({ ir: opts.ir ?? irFor(), content: opts.content ?? CONTENT, runtime: { projectKey: opts.key ?? "aurora" } });
  if (!res.ok) throw new Error(res.issues.join("; "));
  return res.project;
}
const page = (id: string, opts: Parameters<typeof screens>[0] = {}) => screens(opts).screens.find(s => s.id === id)!.html;
function boot(html: string, storage: Record<string, string> = {}, blockStorage = false) {
  const opened: string[][] = [];
  const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://app.test/", beforeParse(w) {
    for (const [k, v] of Object.entries(storage)) w.localStorage.setItem(k, v);
    w.open = ((...a: string[]) => { opened.push(a); return null; }) as unknown as typeof w.open;
    if (blockStorage) Object.defineProperty(w, "localStorage", { get() { throw new Error("blocked"); } });
  } });
  const w = dom.window, d = w.document;
  return {
    w, d, opened,
    $: <T extends Element = HTMLElement>(sel: string) => d.querySelector<T>(sel)!,
    all: <T extends Element = HTMLElement>(sel: string) => [...d.querySelectorAll<T>(sel)],
    text: (sel: string) => (d.querySelector(sel)?.textContent ?? "").replace(/\u00a0/g, " "),
    read: <T,>(k: string): T => JSON.parse(w.localStorage.getItem(`nxu:aurora:${k}`) ?? "null") as T,
    dump: () => Object.fromEntries(Array.from({ length: w.localStorage.length }, (_, i) => { const k = w.localStorage.key(i)!; return [k, w.localStorage.getItem(k)!]; })),
  };
}
type Order = { id: string; status: string; total: number; items: Array<{ id: string; q: number; cents: number | null; title?: string; variantId?: string | null }> };
const add = (b: ReturnType<typeof boot>, id: string) => b.$<HTMLButtonElement>(`[data-nx-action="add_cart"][data-nx-id="${id}"]`).click();

function commerceWithShipping(): UniversalIR {
  const ir = irFor([...ALL, "commerce.shipping"]);
  const baseCommerce = commerceWithVariants().commerce!;
  ir.meta.primaryKind = "commerce";
  ir.commerce = {
    ...baseCommerce,
    capabilities: { ...baseCommerce.capabilities, shipping: true },
    products: [{ id: "tapete", slug: "tapete", name: "Tapete", description: null, categoryId: null, priceCents: 19000, image: null, variantIds: [], inventoryTracked: false, active: true }],
    variants: [],
    shipping: { fields: ["methodId", "regionUf", "amountCents", "estimatedDays", "expiresAt"], methods: [{ id: "pac", label: "PAC", feeCents: 1890 }, { id: "sedex", label: "SEDEX", feeCents: 2990 }], enabled: true, strategy: "fixed", calculationAuthority: "server", fixedFeeCents: null, freeShippingThresholdCents: 18000, supportedRegions: [] },
  };
  return ir;
}

function commerceWithVariants(): UniversalIR {
  const ir = irFor();
  ir.meta.primaryKind = "commerce";
  ir.commerce = {
    capabilities: { catalog: true, cart: true, inventory: false, shipping: false, payment: true, coupons: false },
    store: { id: "aurora", slug: "aurora", name: "Aurora", currency: "BRL", locale: "pt-BR" },
    categories: [],
    products: [{ id: "camisa", slug: "camisa", name: "Camisa", description: null, categoryId: null, priceCents: 5000, image: null, variantIds: ["camisa_p_azul", "camisa_m_azul", "camisa_p_vermelha", "camisa_m_vermelha"], inventoryTracked: false, active: true }],
    variants: [
      { id: "camisa_p_azul", productId: "camisa", sku: null, attributes: { Tamanho: "P", Cor: "Azul" }, priceCents: 5500 },
      { id: "camisa_m_azul", productId: "camisa", sku: null, attributes: { Tamanho: "M", Cor: "Azul" }, priceCents: 6000 },
      { id: "camisa_p_vermelha", productId: "camisa", sku: null, attributes: { Tamanho: "P", Cor: "Vermelha" }, priceCents: 5700 },
      { id: "camisa_m_vermelha", productId: "camisa", sku: null, attributes: { Tamanho: "M", Cor: "Vermelha" }, priceCents: 6200 },
    ],
    inventory: [],
    cart: { fields: ["productId", "variantId", "quantity", "unitPriceCents", "lineTotalCents", "subtotalCents", "discountCents", "shippingCents", "totalCents"], maxLines: 60, maxQuantityPerLine: 99, guestAllowed: true, totalsAuthority: "server" },
    shipping: { fields: ["methodId", "regionUf", "amountCents", "estimatedDays", "expiresAt"], methods: [], enabled: false, strategy: "none", calculationAuthority: "server", fixedFeeCents: null, freeShippingThresholdCents: null, supportedRegions: [] },
    coupons: [],
    order: { fields: ["id", "storeId", "buyerId", "buyerEmail", "items", "subtotalCents", "discountCents", "shippingCents", "totalCents", "couponCode", "status", "paymentStatus", "paymentReference", "createdAt"], idStrategy: "server_generated", statuses: ["pending_payment", "paid", "processing", "shipped", "delivered", "cancelled", "refunded"], priceAuthority: "server", paymentConfirmation: "verified_gateway", stockCommit: "server_transaction" },
  };
  return ir;
}


describe("Universal runtime — Bloco 3", () => {
  it("fica desligado por padrão e sem script quando a execução local não é pedida", () => {
    const res = compileUniversalProject({ ir: irFor(), content: CONTENT });
    if (!res.ok) throw new Error(res.issues.join("; "));
    expect(res.project.executable).toBe(false);
    for (const s of res.project.screens) expect(s.html).not.toContain("nx-universal-runtime");
  });
  it("emite só os scripts constantes, sem rede, sem avaliação de texto e sem montagem de HTML por string", () => {
    const p = screens({ content: { ...CONTENT, pixKey: "loja@aurora.com" } });
    expect(p.stage).toBe("local_runtime");
    for (const s of p.screens) {
      const d = new JSDOM(s.html).window.document;
      const code = [...d.querySelectorAll("script:not([type])")];
      expect(code.every(x => !x.hasAttribute("src"))).toBe(true);
      expect(d.querySelector("#nx-universal-runtime")!.textContent).toBe(UNIVERSAL_RUNTIME);
      expect(code.map(x => x.id)).toEqual(s.id === "commerce" ? ["nx-universal-pix", "nx-universal-runtime"] : ["nx-universal-runtime"]);
      if (s.id === "commerce") expect(d.querySelector("#nx-universal-pix")!.textContent).toBe(UNIVERSAL_PIX_RUNTIME);
      expect(s.html).toContain("connect-src 'none'");
    }
    for (const banned of ["eval(", "new Function", "fetch(", "XMLHttpRequest", "innerHTML", "outerHTML", "insertAdjacentHTML", "document.write", "import(", "sendBeacon", "WebSocket", "document.cookie"]) expect(UNIVERSAL_RUNTIME).not.toContain(banned);
    expect(UNIVERSAL_RUNTIME + UNIVERSAL_PIX_RUNTIME).not.toMatch(/<\/script/i);
  });
  it("recusa chave de projeto inválida e chave Pix sem pagamento declarado", () => {
    expect(compileUniversalProject({ ir: irFor(), runtime: { projectKey: "../x" } }).ok).toBe(false);
    expect(compileUniversalProject({ ir: irFor(["commerce.cart"]), content: { pixKey: "loja@aurora.com" }, runtime: { projectKey: "a" } }).ok).toBe(false);
    expect(compileUniversalProject({ ir: irFor(), content: { pixKey: "<script>" }, runtime: { projectKey: "a" } }).ok).toBe(false);
  });
  it("sem JavaScript os botões continuam desativados e o aviso é honesto", () => {
    const d = new JSDOM(page("commerce")).window.document;
    for (const b of d.querySelectorAll("[data-nx-action]")) expect(b.hasAttribute("disabled")).toBe(true);
    expect(d.querySelector(".nu-notice")).toBeNull();

    const privateIr = irFor();
    const recordsScreen = privateIr.screens.find(s => s.id === "records");
    if (!recordsScreen) throw new Error("A tela records deveria existir no IR de teste.");
    recordsScreen.access = "private";
    const dev = compileUniversalProject({ ir: privateIr, runtime: { projectKey: "aurora", privatePreview: true } });
    expect(dev.ok).toBe(true);
    if (!dev.ok) throw new Error("A compilação da prévia privada deveria ser válida.");
    const recordsHtml = dev.project.screens.find(s => s.id === "records")?.html ?? "";
    const rd = new JSDOM(recordsHtml).window.document;
    expect(rd.querySelector(".nu-notice")?.textContent).toContain("Contas e armazenamento protegido ainda não estão conectados");
  });
  it("produtos com variantes exibem seletores nativos dos atributos declarados", () => {
    const b = boot(page("commerce", { ir: commerceWithVariants(), content: CONTENT }));
    const card = b.$<HTMLElement>('[data-nx-action="add_cart"][data-nx-id="camisa"]').closest("article")!;
    expect(card.querySelectorAll("[data-nx-variant-attribute]")).toHaveLength(2);
    expect(card.querySelector('[data-nx-variant-attribute="Tamanho"]')).not.toBeNull();
    expect(card.querySelector('[data-nx-variant-attribute="Cor"]')).not.toBeNull();
    expect(card.getAttribute("data-nx-selected-variant")).toBe("camisa_p_azul");
  });
  it("trocar a variante atualiza o preço visível sem alterar o carrinho", () => {
    const b = boot(page("commerce", { ir: commerceWithVariants(), content: CONTENT }));
    const card = b.$<HTMLElement>('[data-nx-action="add_cart"][data-nx-id="camisa"]').closest("article")!;
    const size = card.querySelector<HTMLSelectElement>('[data-nx-variant-attribute="Tamanho"]')!;
    const color = card.querySelector<HTMLSelectElement>('[data-nx-variant-attribute="Cor"]')!;
    expect(card.querySelector("[data-nx-product-price]")!.textContent!.replace(/\u00a0/g, " ")).toBe("R$ 55,00");
    size.value = "M"; size.dispatchEvent(new b.w.Event("change"));
    expect(card.querySelector("[data-nx-product-price]")!.textContent!.replace(/\u00a0/g, " ")).toBe("R$ 60,00");
    color.value = "Vermelha"; color.dispatchEvent(new b.w.Event("change"));
    expect(card.querySelector("[data-nx-product-price]")!.textContent!.replace(/\u00a0/g, " ")).toBe("R$ 62,00");
    expect(b.all("[data-nx-line]")).toHaveLength(0);
  });
  it("variantes distintas coexistem como linhas separadas com título e preço unitário próprios", () => {
    const b = boot(page("commerce", { ir: commerceWithVariants(), content: CONTENT }));
    const card = b.$<HTMLElement>('[data-nx-action="add_cart"][data-nx-id="camisa"]').closest("article")!;
    const size = card.querySelector<HTMLSelectElement>('[data-nx-variant-attribute="Tamanho"]')!;
    const color = card.querySelector<HTMLSelectElement>('[data-nx-variant-attribute="Cor"]')!;
    add(b, "camisa");
    size.value = "M"; size.dispatchEvent(new b.w.Event("change"));
    add(b, "camisa");
    expect(b.all('[data-nx-line^="camisa__"]')).toHaveLength(2);
    expect(b.text('[data-nx-line="camisa__camisa_p_azul"] .nu-line-t')).toBe("Camisa — Cor: Azul, Tamanho: P");
    expect(b.text('[data-nx-line="camisa__camisa_p_azul"] strong')).toBe("R$ 55,00");
    expect(b.text('[data-nx-line="camisa__camisa_m_azul"] .nu-line-t')).toBe("Camisa — Cor: Azul, Tamanho: M");
    expect(b.text('[data-nx-line="camisa__camisa_m_azul"] strong')).toBe("R$ 60,00");
    color.value = "Vermelha"; color.dispatchEvent(new b.w.Event("change"));
    add(b, "camisa");
    expect(b.all('[data-nx-line^="camisa__"]')).toHaveLength(3);
    expect(b.text('[data-nx-line="camisa__camisa_m_vermelha"] strong')).toBe("R$ 62,00");
  });
  it("repetir a mesma variante incrementa uma linha até maxQuantityPerLine", () => {
    const ir = commerceWithVariants();
    ir.commerce!.cart!.maxQuantityPerLine = 2;
    const b = boot(page("commerce", { ir, content: CONTENT }));
    add(b, "camisa"); add(b, "camisa"); add(b, "camisa");
    expect(b.all('[data-nx-line^="camisa__"]')).toHaveLength(1);
    expect(b.text('[data-nx-line="camisa__camisa_p_azul"] [data-nx-qty]')).toBe("2");
    expect(b.read<Array<{ id: string; variantId: string; q: number }>>("cart")).toEqual([{ id: "camisa", variantId: "camisa_p_azul", q: 2 }]);
  });
  it("respeita maxLines e não adiciona uma nova linha além do limite declarado", () => {
    const ir = commerceWithVariants();
    ir.commerce!.cart!.maxLines = 1;
    const b = boot(page("commerce", { ir, content: CONTENT }));
    const card = b.$<HTMLElement>('[data-nx-action="add_cart"][data-nx-id="camisa"]').closest("article")!;
    const size = card.querySelector<HTMLSelectElement>('[data-nx-variant-attribute="Tamanho"]')!;
    add(b, "camisa");
    size.value = "M"; size.dispatchEvent(new b.w.Event("change"));
    add(b, "camisa");
    expect(b.all('[data-nx-line^="camisa__"]')).toHaveLength(1);
    expect(b.d.querySelector('[data-nx-line="camisa__camisa_p_azul"]')).not.toBeNull();
    expect(b.d.querySelector('[data-nx-line="camisa__camisa_m_azul"]')).toBeNull();
    expect(b.text(".nu-status")).toContain("limite de 1 linhas");
  });
  it("produtos sem variantes permanecem simples e não recebem seletores artificiais", () => {
    const b = boot(page("commerce"));
    const card = b.$<HTMLElement>('[data-nx-action="add_cart"][data-nx-id="tapete"]').closest("article")!;
    expect(card.querySelector("[data-nx-variant-attribute]")).toBeNull();
    expect(card.querySelector("[data-nx-variants]")).toBeNull();
    expect(card.querySelector("strong")!.textContent!.replace(/\u00a0/g, " ")).toBe("R$ 190,00");
  });
  it("checkout apresenta somente métodos de frete declarados e informa o limite de frete grátis sem calcular tarifa", () => {
    const b = boot(page("commerce", { ir: commerceWithShipping(), content: CONTENT }));
    add(b, "tapete");
    b.$('[data-nx-action="checkout"]').click();
    const select = b.$<HTMLSelectElement>("[data-nx-shipping-select]");
    expect([...select.options].map(x => [x.value, x.textContent])).toEqual([["pac", "PAC"], ["sedex", "SEDEX"]]);
    expect(b.text("[data-nx-free-shipping]")).toContain("Seu subtotal alcança o limite informado para frete grátis");
    expect(b.text(".nu-dialog")).toContain("A elegibilidade e o valor final dependem da confirmação do servidor");
    expect(b.text(".nu-dialog [data-nx-total]")).toBe("R$ 190,00");
    expect(UNIVERSAL_RUNTIME).toContain('calculationAuthority==="server"');
  });
  it("seleção do frete aparece no resumo do pedido e na mensagem WhatsApp sem alterar o total", () => {
    const b = boot(page("commerce", { ir: commerceWithShipping(), content: CONTENT }));
    add(b, "tapete");
    b.$('[data-nx-action="checkout"]').click();
    const select = b.$<HTMLSelectElement>("[data-nx-shipping-select]");
    select.value = "sedex"; select.dispatchEvent(new b.w.Event("change"));
    expect(b.text("[data-nx-shipping-summary]")).toBe("Frete selecionado: SEDEX");
    expect(b.text(".nu-dialog [data-nx-total]")).toBe("R$ 190,00");
    b.$('[data-nx-pay="whatsapp"]').click();
    const order = b.read<Array<Order & { shippingMethodId: string; shippingMethod: string }>>("orders")[0]!;
    expect(order).toMatchObject({ shippingMethodId: "sedex", shippingMethod: "SEDEX", total: 19000 });
    const msg = decodeURIComponent(b.opened[0]![0]!.split("?text=")[1]!);
    expect(msg).toContain("Frete selecionado: SEDEX");
    expect(msg.replace(/\u00a0/g, " ")).toContain("Total: R$ 190,00");
  });
  it("não renderiza seletor de frete quando não há frete declarado ou habilitado", () => {
    const b = boot(page("commerce"));
    add(b, "tapete");
    b.$('[data-nx-action="checkout"]').click();
    expect(b.d.querySelector("[data-nx-shipping-select]")).toBeNull();
    expect(b.d.querySelector("[data-nx-shipping]")).toBeNull();
  });
  it("integra catálogo compilado, variantes, carrinho, frete e geração informativa do pedido sem regressões", () => {
    const ir = irFor([...ALL, "commerce.shipping"]);
    const baseCommerce = commerceWithVariants().commerce!;
    ir.meta.primaryKind = "commerce";
    ir.commerce = {
      ...baseCommerce,
      capabilities: { ...baseCommerce.capabilities, shipping: true },
      shipping: {
        fields: ["methodId", "regionUf", "amountCents", "estimatedDays", "expiresAt"],
        methods: [{ id: "pac", label: "PAC", feeCents: 1890 }, { id: "sedex", label: "SEDEX", feeCents: 2990 }],
        enabled: true, strategy: "fixed", calculationAuthority: "server", fixedFeeCents: null,
        freeShippingThresholdCents: 11000, supportedRegions: [],
      },
    };

    // A página é produzida pelo compilador a partir do contrato comercial, não de HTML de teste.
    const b = boot(page("commerce", { ir, content: CONTENT }));
    const card = b.$<HTMLElement>('[data-nx-action="add_cart"][data-nx-id="camisa"]').closest("article")!;
    const size = card.querySelector<HTMLSelectElement>('[data-nx-variant-attribute="Tamanho"]')!;
    const color = card.querySelector<HTMLSelectElement>('[data-nx-variant-attribute="Cor"]')!;

    expect(card.querySelectorAll("[data-nx-variant-attribute]")).toHaveLength(2);
    expect(card.getAttribute("data-nx-selected-variant")).toBe("camisa_p_azul");
    add(b, "camisa");
    size.value = "M"; size.dispatchEvent(new b.w.Event("change"));
    color.value = "Vermelha"; color.dispatchEvent(new b.w.Event("change"));
    expect(card.getAttribute("data-nx-selected-variant")).toBe("camisa_m_vermelha");
    expect(card.querySelector("[data-nx-product-price]")!.textContent!.replace(/\u00a0/g, " ")).toBe("R$ 62,00");
    add(b, "camisa");

    expect(b.all('[data-nx-line^="camisa__"]')).toHaveLength(2);
    expect(b.text('[data-nx-line="camisa__camisa_p_azul"] .nu-line-t')).toBe("Camisa — Cor: Azul, Tamanho: P");
    expect(b.text('[data-nx-line="camisa__camisa_p_azul"] strong')).toBe("R$ 55,00");
    expect(b.text('[data-nx-line="camisa__camisa_m_vermelha"] .nu-line-t')).toBe("Camisa — Cor: Vermelha, Tamanho: M");
    expect(b.text('[data-nx-line="camisa__camisa_m_vermelha"] strong')).toBe("R$ 62,00");
    expect(b.text('[data-nx-mount="cart"] [data-nx-total]')).toBe("R$ 117,00");

    b.$('[data-nx-action="checkout"]').click();
    const shipping = b.$<HTMLSelectElement>("[data-nx-shipping-select]");
    expect([...shipping.options].map(o => [o.value, o.textContent])).toEqual([["pac", "PAC"], ["sedex", "SEDEX"]]);
    expect(b.text("[data-nx-free-shipping]")).toContain("Seu subtotal alcança o limite informado para frete grátis");
    expect(b.text(".nu-dialog")).toContain("A elegibilidade e o valor final dependem da confirmação do servidor");
    expect(b.text(".nu-dialog [data-nx-total]")).toBe("R$ 117,00");
    shipping.value = "sedex"; shipping.dispatchEvent(new b.w.Event("change"));
    expect(b.text("[data-nx-shipping-summary]")).toBe("Frete selecionado: SEDEX");

    b.$('[data-nx-pay="whatsapp"]').click();
    const order = b.read<Array<Order & { shippingMethodId: string; shippingMethod: string }>>("orders")[0]!;
    expect(order).toMatchObject({
      status: "enviado pelo WhatsApp", total: 11700,
      shippingMethodId: "sedex", shippingMethod: "SEDEX",
    });
    expect(order.items).toHaveLength(2);
    expect(order.items.map(x => ({ id: x.id, q: x.q, cents: x.cents }))).toEqual([
      { id: "camisa", q: 1, cents: 5500 }, { id: "camisa", q: 1, cents: 6200 },
    ]);
    expect(order.items.map(x => x.title)).toEqual([
      "Camisa — Cor: Azul, Tamanho: P", "Camisa — Cor: Vermelha, Tamanho: M",
    ]);
    expect(b.read<unknown[]>("cart")).toEqual([]);
    const message = decodeURIComponent(b.opened[0]![0]!.split("?text=")[1]!).replace(/\u00a0/g, " ");
    expect(message).toContain("1x Camisa — Cor: Azul, Tamanho: P — R$ 55,00");
    expect(message).toContain("1x Camisa — Cor: Vermelha, Tamanho: M — R$ 62,00");
    expect(message).toContain("Frete selecionado: SEDEX");
    expect(message).toContain("Total: R$ 117,00");
    expect(UNIVERSAL_RUNTIME).toContain('calculationAuthority==="server"');

    // Guardas de regressão dos demais tipos de tela e de telas privadas.
    const routine = boot(page("routine"));
    expect(routine.$('[data-task="agua"]')).not.toBeNull();
    const siteIr = irFor(["presentation.contact"]);
    siteIr.meta.primaryKind = "website";
    expect(screens({ ir: siteIr, content: {} }).screens.length).toBeGreaterThan(0);
    const saasIr = irFor(["dashboard.metrics"]);
    saasIr.meta.primaryKind = "saas";
    expect(screens({ ir: saasIr, content: {} }).screens.length).toBeGreaterThan(0);
    const privateIr = irFor();
    for (const screen of privateIr.screens) if (screen.id === "records") screen.access = "authenticated";
    const privatePage = screens({ ir: privateIr }).screens.find(s => s.id === "records")!;
    expect(privatePage.html).not.toContain("nx-universal-runtime");
    const privateManifest = JSON.parse(new JSDOM(privatePage.html).window.document.querySelector("#nx-data")!.textContent!);
    expect(privateManifest.mode).toBe("compile_only");
    expect(privateManifest).not.toHaveProperty("data");
  });
  it("carrinho soma em centavos, ajusta quantidade e sobrevive à recarga", () => {
    const b = boot(page("commerce"));
    expect(b.d.documentElement.getAttribute("data-nx-runtime")).toBe("ready");
    add(b, "tapete"); add(b, "tapete"); add(b, "caneta"); add(b, "caneta"); add(b, "caneta"); add(b, "bala"); add(b, "bala"); add(b, "bala");
    expect(b.text('[data-nx-line="tapete"] [data-nx-qty]')).toBe("2");
    expect(b.text('[data-nx-line="caneta"] strong')).toBe("R$ 59,97");
    expect(b.text('[data-nx-line="bala"] strong')).toBe("R$ 0,30");
    expect(b.text('[data-nx-mount="cart"] [data-nx-total]')).toBe("R$ 440,27");
    b.$('[data-nx-line="tapete"] [aria-label="Diminuir Tapete"]').click();
    b.$('[data-nx-line="bala"] [aria-label="Remover Bala"]').click();
    expect(b.text('[data-nx-mount="cart"] [data-nx-total]')).toBe("R$ 249,97");
    const again = boot(page("commerce"), b.dump());
    expect(again.text('[data-nx-mount="cart"] [data-nx-total]')).toBe("R$ 249,97");
    expect(again.all("[data-nx-line]")).toHaveLength(2);
  });
  it("item sem preço entra como a combinar e nunca vira valor", () => {
    const b = boot(page("commerce"));
    add(b, "sob_medida");
    expect(b.text('[data-nx-line="sob_medida"] strong')).toBe("A combinar");
    expect(b.text('[data-nx-mount="cart"] [data-nx-total]')).toBe("R$ 0,00");
    expect(b.text('[data-nx-mount="cart"]')).toContain("não entram no total");
  });
  it("ignora carrinho adulterado no aparelho: preço, item e quantidade vêm só do catálogo compilado", () => {
    const hostile = JSON.stringify([{ id: "tapete", q: 1, cents: 1, price: 0.01 }, { id: "fantasma", q: 1 }, { id: "caneta", q: 1e9 }, { id: "tapete", q: 5 }, null, "x", { id: "__proto__", q: 1 }]);
    const b = boot(page("commerce"), { "nxu:aurora:cart": hostile, "nxu:aurora:orders": "{not json" });
    expect(b.all("[data-nx-line]")).toHaveLength(1);
    expect(b.text('[data-nx-mount="cart"] [data-nx-total]')).toBe("R$ 190,00");
    expect(boot(page("commerce"), { "nxu:aurora:cart": '{"length":3}' }).text('[data-nx-mount="cart"]')).toContain("vazio");
  });
  it("Pix gera o código do valor exato e deixa o pedido aguardando pagamento, nunca pago", () => {
    const b = boot(page("commerce", { content: { ...CONTENT, pixKey: "loja@aurora.com" } }));
    add(b, "tapete"); add(b, "caneta");
    b.$('[data-nx-action="checkout"]').click();
    b.$('[data-nx-pay="pix"]').click();
    const brand = irFor().meta.brand;
    expect(b.$<HTMLTextAreaElement>("[data-nx-pix]").value).toBe(pixCode("loja@aurora.com", brand, "BRASIL", 209.99));
    expect(b.$(".nu-qr svg")).not.toBeNull();
    const orders = b.read<Order[]>("orders");
    expect(orders).toHaveLength(1);
    expect(orders[0]!.total).toBe(20999);
    expect(orders[0]!.status).toBe("aguardando pagamento");
    expect(b.read<unknown[]>("cart")).toEqual([]);
    expect(b.text(".nu-dialog")).toContain("não confirma pagamentos");
    expect(UNIVERSAL_RUNTIME).not.toMatch(/status:\s*"pago"|"pago"|'pago'/);
  });
  it("sem chave Pix não oferece Pix; WhatsApp leva itens e total literais em nova aba isolada", () => {
    const b = boot(page("commerce"));
    add(b, "tapete"); add(b, "tapete");
    b.$('[data-nx-action="checkout"]').click();
    expect(b.d.querySelector('[data-nx-pay="pix"]')).toBeNull();
    b.$('[data-nx-pay="whatsapp"]').click();
    expect(b.opened).toHaveLength(1);
    const [url, target, features] = b.opened[0]!;
    expect(url!.startsWith("https://wa.me/5521997002538?text=")).toBe(true);
    const msg = decodeURIComponent(url!.split("?text=")[1]!).replace(/\u00a0/g, " ");
    expect(msg).toContain("2x Tapete — R$ 380,00");
    expect(msg).toContain("Total: R$ 380,00");
    expect(target).toBe("_blank");
    expect(features).toBe("noopener,noreferrer");
    expect(b.read<Order[]>("orders")[0]!.status).toBe("enviado pelo WhatsApp");
  });
  it("sem Pix nem WhatsApp registra só no aparelho e diz que a loja não recebe", () => {
    const ir = irFor(); ir.facts.whatsapp = null;
    const b = boot(page("commerce", { ir }));
    add(b, "tapete");
    b.$('[data-nx-action="checkout"]').click();
    b.$('[data-nx-pay="local"]').click();
    expect(b.read<Order[]>("orders")[0]!.status).toBe("registrado neste aparelho");
    expect(b.text(".nu-status")).toContain("Nenhum pagamento foi feito");
    expect(b.opened).toHaveLength(0);
  });
  it("horário é pedido, não confirmação: recusa data passada e pedido repetido", () => {
    const b = boot(page("booking"));
    const date = b.$<HTMLInputElement>("#nx_bk_date"), time = b.$<HTMLInputElement>("#nx_bk_time"), form = b.$<HTMLFormElement>("form.nu-form");
    const submit = () => form.dispatchEvent(new b.w.Event("submit", { cancelable: true }));
    date.value = "2001-01-01"; time.value = "10:00"; submit();
    expect(b.read("bookings")).toBeNull();
    expect(date.getAttribute("aria-invalid")).toBe("true");
    date.value = "2999-12-31"; time.value = "10:00"; submit();
    time.value = "10:00"; submit();
    const saved = b.read<Array<{ status: string; service: string; date: string; time: string }>>("bookings");
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ status: "solicitado", service: "Corte", date: "2999-12-31", time: "10:00" });
    expect(b.text(".nu-status")).toContain("já solicitou");
    expect(b.text('[data-nx-mount="booking"]')).toContain("não confirmação");
    b.$("[data-nx-booking] button:last-child").click();
    expect(b.read<unknown[]>("bookings")).toEqual([]);
  });
  it("cadastro valida obrigatório, e-mail, telefone e dinheiro antes de salvar no aparelho", () => {
    const b = boot(page("records"));
    const f = (n: string) => b.$<HTMLInputElement>(`[data-nx-mount="records"] [name="${n}"]`), save = () => b.$('[data-nx-action="save_record"]').click();
    expect(b.$("fieldset").hasAttribute("disabled")).toBe(false);
    save();
    expect(f("nome").getAttribute("aria-invalid")).toBe("true");
    f("nome").value = "Ana"; f("email").value = "ana@"; save();
    expect(f("email").getAttribute("aria-invalid")).toBe("true");
    f("email").value = "ana@aurora.com"; f("telefone").value = "123"; save();
    expect(f("telefone").getAttribute("aria-invalid")).toBe("true");
    f("telefone").value = "(21) 99700-2538"; f("valor").value = "-5"; save();
    expect(b.read("rec:clientes")).toBeNull();
    f("valor").value = "1250.5"; save();
    const rows = b.read<Array<{ v: Record<string, unknown> }>>("rec:clientes");
    expect(rows).toHaveLength(1);
    expect(rows[0]!.v).toEqual({ nome: "Ana", email: "ana@aurora.com", telefone: "(21) 99700-2538", valor: 125050 });
    expect(b.text("[data-nx-record]")).toContain("R$ 1.250,50");
    expect(b.text('[data-nx-mount="records"]')).toContain("só neste aparelho");
  });
  it("texto hostil salvo aparece como texto e a exclusão pede confirmação", () => {
    const b = boot(page("records"));
    b.$<HTMLInputElement>('[name="nome"]').value = '<img src=x onerror="window.__xss=1"><script>window.__xss=1</script>';
    b.$('[data-nx-action="save_record"]').click();
    expect(b.d.querySelector("[data-nx-record] img, [data-nx-record] script")).toBeNull();
    expect((b.w as unknown as { __xss?: number }).__xss).toBeUndefined();
    expect(b.text("[data-nx-record]")).toContain("<img src=x");
    b.$("[data-nx-record] button").click();
    expect(b.read<unknown[]>("rec:clientes")).toHaveLength(1);
    expect(b.text("[data-nx-record] button")).toBe("Confirmar exclusão");
    b.$("[data-nx-record] button").click();
    expect(b.read<unknown[]>("rec:clientes")).toEqual([]);
  });
  it("rotina guarda o dia de hoje e recomeça em outro dia", () => {
    const b = boot(page("routine"));
    const box = b.$<HTMLInputElement>('input[data-task="agua"]');
    box.checked = true; box.dispatchEvent(new b.w.Event("change"));
    expect(b.text("[data-nx-progress]")).toContain("1 de 2 concluídas hoje");
    const again = boot(page("routine"), b.dump());
    expect(again.$<HTMLInputElement>('input[data-task="agua"]').checked).toBe(true);
    const old = boot(page("routine"), { "nxu:aurora:routine": JSON.stringify({ day: "2001-01-01", done: { $agua: 1, $treino: 1 } }) });
    expect(old.$<HTMLInputElement>('input[data-task="agua"]').checked).toBe(false);
    expect(old.text("[data-nx-progress]")).toContain("0 de 2");
  });
  it("indicadores contam só dados reais do aparelho e começam em zero", () => {
    const empty = boot(page("dashboard"));
    expect(empty.all(".nu-metrics dd").map(x => x.textContent!.replace(/\u00a0/g, " "))).toEqual(["0", "R$ 0,00", "0", "0", "0"]);
    const shop = boot(page("commerce"));
    add(shop, "tapete"); shop.$('[data-nx-action="checkout"]').click(); shop.$('[data-nx-pay="whatsapp"]').click();
    const full = boot(page("dashboard"), shop.dump());
    expect(full.all(".nu-metrics dd").map(x => x.textContent!.replace(/\u00a0/g, " ")).slice(0, 2)).toEqual(["1", "R$ 190,00"]);
    expect(full.text('[data-nx-mount="dashboard"]')).toContain("nada é estimado");
  });
  it("não mistura projetos: o que foi salvo em um não aparece em outro", () => {
    const a = boot(page("commerce"));
    add(a, "tapete");
    const other = boot(page("commerce", { key: "outra-loja" }), a.dump());
    expect(other.all("[data-nx-line]")).toHaveLength(0);
    expect(Object.keys(a.dump()).every(k => k.startsWith("nxu:aurora:"))).toBe(true);
  });
  it("continua funcionando na sessão quando o aparelho bloqueia o armazenamento", () => {
    const b = boot(page("commerce"), {}, true);
    add(b, "tapete"); add(b, "tapete");
    expect(b.text('[data-nx-mount="cart"] [data-nx-total]')).toBe("R$ 380,00");
    expect(b.text(".nu-status")).toContain("se perderão ao fechar ou recarregar");
  });
  it("telas privadas continuam fechadas: sem script, sem dados e sem formulário", () => {
    const ir = irFor();
    for (const s of ir.screens) if (s.id === "records") s.access = "authenticated";
    const p = screens({ ir });
    const priv = p.screens.find(s => s.id === "records")!;
    expect(priv.html).not.toContain("nx-universal-runtime");
    expect(priv.html).not.toContain("telefone");
    const m = JSON.parse(new JSDOM(priv.html).window.document.querySelector("#nx-data")!.textContent!);
    expect(m.mode).toBe("compile_only");
    expect(m).not.toHaveProperty("data");
    const dash = JSON.parse(new JSDOM(p.screens.find(s => s.id === "dashboard")!.html).window.document.querySelector("#nx-data")!.textContent!);
    expect(dash.project.entities).toEqual([]);
  });
  it("só declara execução no aparelho para o que executa; o que exige servidor segue pendente", () => {
    const p = screens({ content: { ...CONTENT, pixKey: "loja@aurora.com" } });
    const exec = (c: CapabilityId) => p.bindings.find(b => b.capability === c)?.execution;
    expect(exec("commerce.cart")).toBe("local_device");
    expect(exec("routine.checklist")).toBe("local_device");
    for (const c of ["commerce.payment", "records.crud", "data.isolation"] as const) expect(exec(c)).toBe("pending_server");
    expect(p.warnings[0]).toContain("não estão conectados");
    const fin = screens({ ir: irFor(["finance.ledger"]), content: {} }).screens.find(s => s.id === "finance")!;
    expect(boot(fin.html).$('[data-nx-action="create_transaction"]').hasAttribute("disabled")).toBe(true);
  });
  it("catálogo sem capacidade de carrinho não ativa adicionar nem finalizar", () => {
    const b = boot(page("commerce", { ir: irFor(["commerce.catalog"]), content: { catalog: CONTENT.catalog } }));
    for (const action of b.all("[data-nx-action]")) expect(action.hasAttribute("disabled")).toBe(true);
  });
  it("não oferece Pix de total parcial quando algum item não tem preço", () => {
    const b = boot(page("commerce", { content: { ...CONTENT, pixKey: "loja@aurora.com" } }));
    add(b, "tapete"); add(b, "sob_medida");
    b.$('[data-nx-action="checkout"]').click();
    expect(b.d.querySelector('[data-nx-pay="pix"]')).toBeNull();
    expect(b.d.querySelector('[data-nx-pay="whatsapp"]')).not.toBeNull();
  });
  it("limita preços a somas seguras em centavos antes de executar", () => {
    expect(compileUniversalProject({ ir: irFor(), content: { catalog: [{ id: "x", title: "X", price: 1e100 }] }, runtime: { projectKey: "a" } }).ok).toBe(false);
  });
  it("texto hostil no catálogo e na marca não executa dentro da execução local", () => {
    const ir = irFor(); ir.meta.brand = '</script><img src=x onerror="window.__xss=1">';
    const b = boot(page("commerce", { ir, content: { catalog: [{ id: "x", title: '<svg onload="window.__xss=1">', price: 10 }] } }));
    add(b, "x"); b.$('[data-nx-action="checkout"]').click();
    expect(b.d.querySelector("img, svg, [onerror], [onload]")).toBeNull();
    expect((b.w as unknown as { __xss?: number }).__xss).toBeUndefined();
    expect(b.text(".nu-dialog li")).toContain("<svg onload");
  });
});
