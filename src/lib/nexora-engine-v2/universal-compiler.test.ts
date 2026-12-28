import { describe, expect, it } from "vitest";
import { JSDOM } from "jsdom";
import { compileUniversalProject, type CompileUniversalResult } from "./universal-compiler";
import { buildUniversalIR } from "./ir/builder";
import type { UniversalIR } from "./ir/schema";
import { resolveCapabilities, CAPABILITY_REGISTRY, type CapabilityId } from "./capabilities/registry";
import type { CompositionNode } from "./universal/content";

function project(result: CompileUniversalResult) {
  if (!result.ok) throw new Error(result.issues.join("; "));
  return result.project;
}
function withCapabilities(caps: CapabilityId[]): UniversalIR {
  const resolved = resolveCapabilities(caps);
  const isCommerce = resolved.blocks.includes("commerce");
  const base = buildUniversalIR({ prompt: "Crie um site institucional para Aurora" });
  const screens = resolved.blocks.map((block, i) => ({ id: block, path: i ? `/${block}` : "/", label: block, access: "public" as const, blocks: [block], entitySlug: null }));
  const resolvedCaps = isCommerce ? Array.from(new Set([...resolved.resolved, "commerce.catalog" as const, "commerce.cart" as const])) : resolved.resolved;
  const has = (id: CapabilityId) => resolvedCaps.includes(id);
  const rawCommerce = isCommerce ? buildUniversalIR({ prompt: "Loja com catálogo de produtos e carrinho.\nTapete: R$ 190,00\nBolsa: R$ 80,00" }).commerce : undefined;
  const commerce = rawCommerce ? {
    ...rawCommerce,
    capabilities: {
      catalog: has("commerce.catalog"),
      cart: has("commerce.cart"),
      inventory: has("commerce.inventory"),
      shipping: has("commerce.shipping"),
      payment: has("commerce.payment"),
      coupons: has("commerce.coupons"),
    },
    shipping: { ...rawCommerce.shipping, enabled: has("commerce.shipping") },
    order: { ...rawCommerce.order, paymentConfirmation: has("commerce.payment") ? "verified_gateway" as const : "manual" as const },
    products: rawCommerce.products.map(p => ({ ...p, inventoryTracked: has("commerce.inventory") })),
    coupons: has("commerce.coupons") ? rawCommerce.coupons : [],
  } : undefined;

  return {
    ...base,
    meta: {
      ...base.meta,
      primaryKind: isCommerce ? (resolved.blocks.length > 1 ? "hybrid" as const : "commerce" as const) : base.meta.primaryKind,
    },
    ...(commerce ? { commerce } : {}),
    screens, flows: [], entities: [],
    modules: resolved.blocks.map(block => ({ id: `mod_${block}`, block, label: block, capabilities: resolvedCaps.filter(c => CAPABILITY_REGISTRY[c].block === block), entitySlugs: [], screenIds: [block] })),
    permissions: { mode: "public", roles: ["public"], privateRecordsByDefault: true, serverAuthRequired: true, tenantIsolation: resolved.resolved.includes("data.isolation") },
    capabilities: { requested: resolved.requested, resolved: resolvedCaps, autoAdded: resolved.autoAdded, serverEnforced: resolved.serverEnforced, unmetConditions: [] },
  };
}
const doc = (html: string) => new JSDOM(html).window.document;

describe("Universal compiler — Bloco 2", () => {
  it("recusa contratos inválidos antes de emitir telas", () => {
    const ir = buildUniversalIR({ prompt: "Crie um site para Aurora" });
    expect(compileUniversalProject({ ir: { ...ir, version: "futura" } as unknown as UniversalIR }).ok).toBe(false);
    expect(compileUniversalProject({ ir: { ...ir, screens: [{ ...ir.screens[0]!, path: "javascript:alert(1)" }] } }).ok).toBe(false);
  });
  it("não altera a IR nem usa valores aleatórios na compilação", () => {
    const ir = buildUniversalIR({ prompt: "Crie um site para Aurora" });
    const original = JSON.stringify(ir);
    expect(compileUniversalProject({ ir })).toEqual(compileUniversalProject({ ir }));
    expect(JSON.stringify(ir)).toBe(original);
  });
  it("mantém preços literais sem criar desconto, avaliação ou preço anterior", () => {
    const ir = withCapabilities(["commerce.catalog", "commerce.cart"]);
    const p = project(compileUniversalProject({ ir, content: { catalog: [{ id: "tapete", title: "Tapete", price: 190 }, { id: "bolsa", title: "Bolsa" }] } }));
    const html = p.screens.find(s => s.id === "commerce")!.html;
    expect(doc(html).querySelectorAll("strong")[1]?.textContent).toBe("R$ 190,00");
    expect(doc(html).querySelectorAll("del")).toHaveLength(0);
    expect(html).not.toContain("R$ 0,00");
    expect(html).not.toContain("avaliação");
  });
  it("recusa preço negativo ou não finito sem convertê-lo em cobrança", () => {
    const ir = withCapabilities(["commerce.catalog"]);
    for (const price of [-1, Infinity, NaN]) expect(compileUniversalProject({ ir, content: { catalog: [{ id: "item", title: "Item", price }] } }).ok).toBe(false);
  });
  it("compõe comércio, apresentação e rotina na mesma tela sem escolher um molde por nicho", () => {
    const ir = withCapabilities(["presentation.pages", "commerce.cart", "routine.checklist"]);
    const first = ir.screens[0]!;
    const blocks = ["presentation", "commerce", "routine"] as const;
    ir.screens[0] = { ...first, blocks: [...blocks] };
    for (const mod of ir.modules) if (blocks.includes(mod.block as typeof blocks[number]) && !mod.screenIds.includes(first.id)) mod.screenIds.push(first.id);
    const p = project(compileUniversalProject({ ir, compositions: { [first.id]: { layout: "grid", children: blocks.map(block => ({ block })) } }, content: { catalog: [{ id: "tapete", title: "Tapete", price: 190 }], tasks: [{ id: "yoga", title: "Praticar yoga" }] } }));
    const d = doc(p.screens[0]!.html);
    expect([...d.querySelectorAll("[data-nx-block]")].map(n => n.getAttribute("data-nx-block"))).toEqual(blocks);
    expect(p.executable).toBe(false);
  });
  it("recusa omissão, repetição e inclusão de blocos não declarados", () => {
    const ir = withCapabilities(["presentation.pages"]);
    for (const root of [{ block: "commerce" }, { layout: "grid", children: [{ block: "presentation" }, { block: "presentation" }] }] as CompositionNode[]) {
      expect(compileUniversalProject({ ir, compositions: { presentation: root } }).ok).toBe(false);
    }
  });
  it("recusa composições profundas e cíclicas com erro controlado", () => {
    const ir = withCapabilities(["presentation.pages"]);
    let root: CompositionNode = { block: "presentation" };
    for (let i = 0; i < 10; i++) root = { layout: "flow", children: [root] };
    expect(compileUniversalProject({ ir, compositions: { presentation: root } }).ok).toBe(false);
    const cycle: CompositionNode = { layout: "flow", children: [] };
    cycle.children.push(cycle);
    expect(compileUniversalProject({ ir, compositions: { presentation: cycle } }).ok).toBe(false);
  });
  it("não aceita composição para tela inexistente ou módulo não vinculado", () => {
    const ir = withCapabilities(["presentation.pages"]);
    expect(compileUniversalProject({ ir, compositions: { fantasma: { block: "presentation" } } }).ok).toBe(false);
    ir.modules[0]!.screenIds = [];
    expect(compileUniversalProject({ ir }).ok).toBe(false);
  });
  it("não aceita conteúdo de outro módulo nem chaves de registros privados", () => {
    const ir = withCapabilities(["presentation.pages"]);
    expect(compileUniversalProject({ ir, content: { catalog: [{ id: "produto", title: "Produto" }] } }).ok).toBe(false);
    expect(compileUniversalProject({ ir, content: { records: [{ secret: "segredo" }] } as never }).ok).toBe(false);
  });
  it("recusa IDs de conteúdo repetidos e FAQ não declarado", () => {
    const ir = withCapabilities(["presentation.pages"]);
    expect(compileUniversalProject({ ir, content: { sections: [{ id: "a", title: "A" }, { id: "a", title: "B" }] } }).ok).toBe(false);
    expect(compileUniversalProject({ ir, content: { sections: [{ id: "a", title: "FAQ", faq: [{ question: "A?", answer: "B" }] }] } }).ok).toBe(false);
  });
  it("mantém áreas autenticadas e do dono fora do HTML público, não apenas escondidas", () => {
    const ir = withCapabilities(["records.crud", "auth.roles"]);
    ir.entities = [{ slug: "clientes", label: "Clientes", singular: "Cliente", fields: [{ name: "documento_privado", label: "Documento privado", type: "text", required: true }], view: "table", relations: [] }];
    ir.screens = [{ id: "clientes", path: "/", label: "Clientes", access: "authenticated", blocks: ["records"], entitySlug: "clientes" }];
    for (const mod of ir.modules) mod.screenIds = mod.block === "records" ? ["clientes"] : [];
    for (const access of ["authenticated", "owner"] as const) {
      ir.screens[0]!.access = access;
      const s = project(compileUniversalProject({ ir })).screens[0]!;
      expect(s.protected).toBe(true);
      expect(s.html).not.toContain("documento_privado");
      expect(doc(s.html).querySelector("input")).toBeNull();
    }
  });
  it("não habilita pagamento ou agenda sem executor, mantendo dependências e validação no servidor", () => {
    const ir = withCapabilities(["commerce.payment", "booking.slots"]);
    const p = project(compileUniversalProject({ ir }));
    expect(p.bindings.find(b => b.capability === "commerce.payment")?.execution).toBe("pending_server");
    expect(p.bindings.find(b => b.capability === "commerce.payment")?.requires).toContain("commerce.cart");
    expect(p.bindings.find(b => b.capability === "booking.anticollision")?.execution).toBe("pending_server");
    for (const s of p.screens) for (const button of doc(s.html).querySelectorAll("[data-nx-action]")) expect(button.hasAttribute("disabled")).toBe(true);
  });
  it("projeta D.commerce integralmente no manifesto e preserva políticas financeiras server-only", () => {
    const ir = withCapabilities(["commerce.catalog", "commerce.cart", "commerce.shipping", "commerce.payment", "commerce.coupons"]);
    const raw = ir.commerce!;
    ir.commerce = {
      ...raw,
      cart: { ...raw.cart, maxLines: 60, maxQuantityPerLine: 99, totalsAuthority: "server" },
      shipping: {
        ...raw.shipping,
        enabled: true,
        strategy: "fixed",
        methods: [
          { id: "pac", label: "PAC", feeCents: 2500 },
          { id: "sedex", label: "SEDEX", feeCents: 3500 },
        ],
        freeShippingThresholdCents: 20000,
        calculationAuthority: "server",
      },
      coupons: [{
        code: "BEMVINDO10",
        kind: "percentage",
        value: 10,
        minimumOrderCents: 10000,
        maximumDiscountCents: 5000,
        usageLimit: 100,
      }],
      order: { ...raw.order, priceAuthority: "server", paymentConfirmation: "verified_gateway" },
    };

    const p = project(compileUniversalProject({ ir, runtime: { projectKey: "aurora-store" } }));
    const screen = p.screens.find(s => s.id === "commerce")!;
    const manifest = JSON.parse(doc(screen.html).querySelector("#nx-data")!.textContent!);
    const commerce = manifest.data.commerce;

    expect(commerce).toEqual(p.commerce);
    expect(commerce.shipping.methods.map((method: { id: string }) => method.id)).toEqual(["pac", "sedex"]);
    expect(commerce.shipping.freeShippingThresholdCents).toBe(20000);
    expect(commerce.coupons).toEqual([{
      code: "BEMVINDO10",
      kind: "percentage",
      value: 10,
      minimumOrderCents: 10000,
      maximumDiscountCents: 5000,
      usageLimit: 100,
    }]);
    expect(commerce.financialLimits).toMatchObject({
      maxCartLines: 60,
      maxQuantityPerLine: 99,
      worstCaseCartTotalCents: 60 * 99 * commerce.financialLimits.maxUnitPriceCents,
    });
    expect(commerce.paymentPolicy).toMatchObject({
      confirmation: "verified_gateway",
      authority: "server",
      browserMayConfirm: false,
    });
    expect(commerce.order.priceAuthority).toBe("server");
    expect(commerce.cart.totalsAuthority).toBe("server");
    expect(commerce.shipping.calculationAuthority).toBe("server");
  });
  it("comunica módulos sem tela e pré-condições não atendidas sem alegar sucesso funcional", () => {
    const ir = buildUniversalIR({ prompt: "Crie um app com agendamento de aulas" });
    const p = project(compileUniversalProject({ ir }));
    expect(p.warnings.some(w => w.includes("Prévia estrutural"))).toBe(true);
    expect(p.warnings.some(w => w.includes("Nenhum serviço"))).toBe(true);
    expect(p.warnings.some(w => w.includes("módulo sem tela"))).toBe(true);
    expect(p.executable).toBe(false);
  });
  it("usa o número e mensagem literais em link WhatsApp seguro", () => {
    const ir = withCapabilities(["presentation.contact"]);
    ir.facts.whatsapp = "21997002538";
    const p = project(compileUniversalProject({ ir, content: { whatsappMessage: "Vi pelo site & quero agendar" } }));
    const a = doc(p.screens[0]!.html).querySelector<HTMLAnchorElement>("a[href^='https://wa.me/']")!;
    expect(a.href).toBe("https://wa.me/5521997002538?text=Vi%20pelo%20site%20%26%20quero%20agendar");
    expect(a.rel).toBe("noopener noreferrer");
    ir.facts.whatsapp = "javascript:alert(1)";
    expect(project(compileUniversalProject({ ir })).screens[0]!.html).not.toContain("wa.me");
  });
  it("não executa HTML hostil em texto, campo, metadados ou manifesto", () => {
    const ir = withCapabilities(["presentation.pages"]);
    ir.meta.brand = '</script><img src=x onerror="alert(1)">';
    const s = project(compileUniversalProject({ ir, content: { title: '<svg onload="alert(2)">', description: '<script>alert(3)</script>' } })).screens[0]!;
    const d = doc(s.html);
    expect(d.querySelector("img,svg,[onerror],[onload]")).toBeNull();
    expect([...d.querySelectorAll("script")].map(s => s.type)).toEqual(["application/json"]);
    expect(JSON.parse(d.querySelector("#nx-data")!.textContent!).mode).toBe("compile_only");
  });
  it("mantém no manifesto apenas metadados de compilação, nunca chaves ou dados de conta", () => {
    const ir = withCapabilities(["finance.billing"]);
    const p = project(compileUniversalProject({ ir }));
    for (const s of p.screens) {
      const m = JSON.parse(doc(s.html).querySelector("#nx-data")!.textContent!);
      expect(m).not.toHaveProperty("entities");
      expect(m).not.toHaveProperty("records");
      expect(m).not.toHaveProperty("tokens");
    }
  });
  it.each([
    "presentation.pages", "commerce.cart", "booking.slots", "records.crud", "routine.checklist", "dashboard.metrics", "finance.ledger", "auth.accounts", "media.catalog",
  ] as CapabilityId[])("desenha a família nativa de %s sem gerador por nicho", cap => {
    const ir = withCapabilities([cap]);
    const p = project(compileUniversalProject({ ir }));
    const family = CAPABILITY_REGISTRY[cap].block;
    expect(p.screens.some(s => doc(s.html).querySelector(`[data-nx-block='${family}']`))).toBe(true);
    expect(p.bindings.map(b => b.capability)).toContain(cap);
  });
});
