import { describe, expect, it } from "vitest";
import { buildUniversalIR } from "../../ir/builder";
import type { UniversalIR } from "../../ir/schema";
import { compileUniversalDelivery } from "./delivery-compiler";
import { runUniversalCreation } from "../../universal-engine";

const DELIVERY = [
  "Crie um aplicativo de delivery chamado Hamburgueria Horizonte com cardápio, pedidos, painel administrativo, rastreamento e Pix.",
  "Hambúrguer Clássico: R$ 25,00",
  "Batata Frita: R$ 12,00",
  "Queijo extra (+ R$ 5,00)",
  "Taxa de entrega R$ 4,00",
  "Entrega grátis acima de R$ 60,00",
  "Chave Pix: horizonte@pix.com",
  "Rastreio: Confirmado -> Preparando -> Saiu para entrega -> Entregue",
].join("\n");

const contractFor = (ir: UniversalIR) => ({
  lane: ir.meta.intentLane,
  kind: ir.meta.primaryKind,
  families: [...new Set(ir.modules.map((module) => module.block))],
  capabilities: ir.capabilities.resolved,
  serverEnforced: ir.capabilities.serverEnforced,
  unmet: ir.capabilities.unmetConditions.map((item) => `${item.capability}: ${item.reason}`),
});

describe("Universal Delivery Compiler — 3.6.3.2", () => {
  it("dá precedência a Delivery sobre Commerce quando os contratos coexistem", () => {
    const result = runUniversalCreation({ prompt: DELIVERY });
    expect(result.ok).toBe(true);
    expect(result.stages).toEqual(["universal:ir", "universal:application", "universal:delivery", "gate"]);
    expect(result.stages).not.toContain("universal:commerce");
  });

  it("preserva dados nativos, cloud, rastreamento, Pix e metadado Universal Delivery", () => {
    const result = runUniversalCreation({
      prompt: DELIVERY,
      cloud: { url: "https://cloud.example.com", key: "public-key", app: "hamburgueria-horizonte", guest: true },
      itemImages: { "Hambúrguer Clássico": "https://images.example.com/burger.jpg" },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const raw = result.html.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/)?.[1];
    expect(raw).toBeTruthy();
    const data = JSON.parse(raw!) as Record<string, any>;
    for (const key of ["nv", "id", "name", "items", "addons", "eta", "fee", "free", "pays", "steps", "admin", "ops", "mk", "cloud", "ct"]) expect(data).toHaveProperty(key);
    expect(data.items.map((item: any) => item.name)).toEqual(expect.arrayContaining(["Hambúrguer Clássico", "Batata Frita"]));
    expect(data.addons).toEqual(expect.arrayContaining([expect.objectContaining({ name: expect.stringMatching(/Queijo extra/i), price: 5 })]));
    expect(data.fee).toBe(4);
    expect(data.free).toBe(60);
    expect(data.cloud).toMatchObject({ app: "hamburgueria-horizonte", guest: true });
    expect(data.items[0].img).toBe("https://images.example.com/burger.jpg");
    expect(data.universalDelivery).toEqual({ lane: "delivery", primaryKind: "commerce", pixKeyPresent: true });
    expect(result.html).toContain("nx_dlv_orders");
    expect(result.html).toContain("nx_app_roles");
    expect(result.html).toContain("dlv-track");
    expect(result.html).toContain("NXPIX");
    expect(result.html).toContain("NXQR");
  });

  it("falha fechada quando Delivery não declara itens", () => {
    const prompt = "Crie um aplicativo de delivery chamado Delivery Horizonte com pedidos e rastreamento.";
    const ir = buildUniversalIR({ prompt });
    expect(ir.application?.lane).toBe("delivery");
    const result = compileUniversalDelivery(ir, { prompt }, contractFor(ir));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe("NEEDS_PRODUCTS");
      expect(result.stages).toEqual(["universal:ir"]);
      expect((result as { html?: string }).html).toBeUndefined();
    }
  });

  it("falha fechada quando o contrato Delivery está ausente ou incompatível", () => {
    const ir = buildUniversalIR({ prompt: DELIVERY });
    const invalid = { ...ir, application: undefined } as unknown as UniversalIR;
    const result = compileUniversalDelivery(invalid, { prompt: DELIVERY }, contractFor(ir));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe("INVALID_DELIVERY_CONTRACT");
      expect(result.stages).toEqual(["universal:ir"]);
    }
  });

  it("mantém #nx-data como JSON válido com caracteres especiais", () => {
    const prompt = DELIVERY.replace("Hambúrguer Clássico", () => "Combo DELIVERY.replace("Hambúrguer Clássico", "Combo $& $' <Especial>") ;
    const result = runUniversalCreation({ prompt });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const raw = result.html.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/)?.[1];
    expect(raw).toBeTruthy();
    expect(() => JSON.parse(raw!)).not.toThrow();
    expect(raw).toContain("\\u003c");
  });

  it("mantém loja virtual, SaaS, Website e Routine em seus compiladores atuais", () => {
    const store = runUniversalCreation({ prompt: "Crie uma loja virtual chamada Loja Horizonte com carrinho e Pix. Camisa: R$ 80,00" });
    expect(store.ok).toBe(true);
    expect(store.stages).toContain("universal:commerce");
    const saas = runUniversalCreation({ prompt: "Crie um SaaS chamado PetNexus com Tutores (nome, telefone) e Pets (nome, especie, tutor)" });
    expect(saas.ok).toBe(true);
    expect(saas.stages).toContain("universal:modular");
    const website = runUniversalCreation({ prompt: "Crie um site institucional para a Clínica Horizonte. Sobre: Atendimento desde 2010." });
    expect(website.ok).toBe(true);
    expect(website.stages).toContain("universal:website");
    const routine = runUniversalCreation({ prompt: "Crie um aplicativo de hábitos com checklist diário: Beber água, Treinar e Ler." });
    expect(routine.ok).toBe(true);
    expect(routine.stages).not.toContain("universal:delivery");
  });
});
 <Especial>");
    const result = runUniversalCreation({ prompt });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const raw = result.html.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/)?.[1];
    expect(raw).toBeTruthy();
    expect(() => JSON.parse(raw!)).not.toThrow();
    expect(raw).toContain("\\u003c");
  });

  it("mantém loja virtual, SaaS, Website e Routine em seus compiladores atuais", () => {
    const store = runUniversalCreation({ prompt: "Crie uma loja virtual chamada Loja Horizonte com carrinho e Pix. Camisa: R$ 80,00" });
    expect(store.ok).toBe(true);
    expect(store.stages).toContain("universal:commerce");
    const saas = runUniversalCreation({ prompt: "Crie um SaaS chamado PetNexus com Tutores (nome, telefone) e Pets (nome, especie, tutor)" });
    expect(saas.ok).toBe(true);
    expect(saas.stages).toContain("universal:modular");
    const website = runUniversalCreation({ prompt: "Crie um site institucional para a Clínica Horizonte. Sobre: Atendimento desde 2010." });
    expect(website.ok).toBe(true);
    expect(website.stages).toContain("universal:website");
    const routine = runUniversalCreation({ prompt: "Crie um aplicativo de hábitos com checklist diário: Beber água, Treinar e Ler." });
    expect(routine.ok).toBe(true);
    expect(routine.stages).not.toContain("universal:delivery");
  });
});
