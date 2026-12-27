import { describe, expect, it } from "vitest";
import {
  CAPABILITY_REGISTRY,
  checkCapabilityConditions,
  listCapabilitiesByBlock,
  resolveCapabilities,
} from "../capabilities/registry";
import { buildUniversalIR } from "./builder";
import { IR_VERSION, validateIR } from "./schema";

describe("Registro Central de Capacidades", () => {
  it("resolve dependências transitivas em ordem topológica (comércio)", () => {
    const res = resolveCapabilities(["commerce.payment", "commerce.shipping"]);
    expect(res.unknown).toEqual([]);
    expect(res.resolved).toContain("commerce.catalog");
    expect(res.resolved).toContain("commerce.cart");
    expect(res.resolved).toContain("data.persistence");
    expect(res.resolved).toContain("data.isolation");
    expect(res.resolved.indexOf("commerce.catalog")).toBeLessThan(res.resolved.indexOf("commerce.cart"));
    expect(res.resolved.indexOf("commerce.cart")).toBeLessThan(res.resolved.indexOf("commerce.payment"));
    expect(res.serverEnforced).toContain("commerce.payment");
    expect(res.serverEnforced).toContain("commerce.shipping");
  });

  it("resolve agendamento com trava contra sobreposição obrigatória no servidor", () => {
    const res = resolveCapabilities(["booking.slots"]);
    expect(res.resolved).toContain("booking.services");
    expect(res.resolved).toContain("booking.anticollision");
    expect(res.resolved).toContain("data.isolation");
    expect(res.serverEnforced).toContain("booking.anticollision");
    expect(res.serverEnforced).toContain("booking.slots");
  });

  it("isola capacidades desconhecidas sem quebrar o resolvedor", () => {
    const res = resolveCapabilities(["presentation.pages", "inexistente.foo", "__proto__", "constructor", "toString"]);
    expect(res.resolved).toEqual(["presentation.pages"]);
    expect(res.unknown).toEqual(["inexistente.foo", "__proto__", "constructor", "toString"]);
  });

  it("lista capacidades por bloco nativo e detecta condições não atendidas", () => {
    expect(listCapabilitiesByBlock("finance").map((c) => c.id)).toEqual(
      expect.arrayContaining(["finance.ledger", "finance.cashflow", "finance.billing"]),
    );
    const check = checkCapabilityConditions(["records.crud", "booking.services", "commerce.catalog"], {
      itemsCount: 0,
      servicesCount: 0,
      entitiesCount: 0,
      sectionsCount: 1,
      featuresCount: 0,
      mediaCount: 0,
      hasNumericField: false,
      hasRelation: false,
    });
    expect(check.ok).toBe(false);
    expect(check.unmet.map((u) => u.capability)).toEqual(["records.crud", "booking.services", "commerce.catalog"]);
  });
});

describe("Universal IR Builder (especificação neutra)", () => {
  it("recusa nomes herdados como capacidades, duplicação e referência quebrada", () => {
    const ir = buildUniversalIR({ prompt: "Crie um site para Padaria Pão Quente" });
    expect(validateIR({ ...ir, capabilities: { ...ir.capabilities, resolved: ["__proto__"] } }).ok).toBe(false);
    expect(validateIR({ ...ir, screens: [...ir.screens, ir.screens[0]] }).ok).toBe(false);
    expect(validateIR({ ...ir, modules: [{ ...ir.modules[0], screenIds: ["nao_existe"] }] }).ok).toBe(false);
  });

  it("recusa retirada de isolamento e validação de fluxo no servidor", () => {
    const ir = buildUniversalIR({ prompt: "Crie uma loja virtual com Pix.\n- Camiseta R$ 100" });
    expect(validateIR({ ...ir, permissions: { ...ir.permissions, tenantIsolation: false } }).ok).toBe(false);
    expect(validateIR({ ...ir, flows: ir.flows.map((f) => ({ ...f, serverEnforced: false })) }).ok).toBe(false);
  });
  it("compila site editorial de luxo com identidade visual e sem inventar cadastros", () => {
    const ir = buildUniversalIR({
      prompt:
        "Crie um site institucional de luxo para Lumina Estética Avançada em dark mode com dourado #c8a24a.\nWhatsApp: 21997002538\nEndereço: Av. das Américas, Barra da Tijuca - RJ",
      userImages: ["https://example.com/capa.jpg"],
    });
    expect(ir.version).toBe(IR_VERSION);
    expect(ir.meta.primaryKind).toBe("website");
    expect(ir.visual.theme).toBe("dark");
    expect(ir.visual.editorial).toBe(true);
    expect(ir.visual.accent).toBe("#c8a24a");
    expect(ir.visual.userImageCount).toBe(1);
    expect(ir.facts.whatsapp).toBeTruthy();
    expect(ir.entities).toEqual([]);
    expect(ir.capabilities.resolved).toContain("presentation.pages");
    expect(ir.capabilities.resolved).toContain("presentation.contact");
    expect(ir.capabilities.resolved).not.toContain("commerce.cart");
  });

  it("combina múltiplos blocos em um pedido híbrido (estúdio de yoga)", () => {
    const ir = buildUniversalIR({
      prompt:
        "Crie um app para Estúdio Aura Yoga com vitrine institucional, agendamento de aulas com instrutores (Yoga Vinyasa R$ 80 - 60min), loja virtual de tapetes e roupas com carrinho e Pix (Tapete Eco R$ 190), e área para o aluno marcar presença na rotina semanal.",
    });
    expect(ir.meta.primaryKind).toBe("hybrid");
    const blocks = ir.modules.map((m) => m.block);
    expect(blocks).toEqual(expect.arrayContaining(["presentation", "booking", "commerce", "routine"]));
    expect(ir.capabilities.resolved).toEqual(
      expect.arrayContaining([
        "presentation.pages",
        "booking.slots",
        "booking.anticollision",
        "commerce.cart",
        "commerce.payment",
        "routine.checklist",
        "routine.progress",
      ]),
    );
    expect(ir.flows.map((f) => f.id)).toEqual(expect.arrayContaining(["checkout", "book_slot", "toggle_routine"]));
  });

  it("extrai entidades, relacionamentos, permissões por papel e dashboard em um SaaS", () => {
    const ir = buildUniversalIR({
      prompt:
        "Crie um SaaS de gestão para clínica veterinária.\nCadastros:\n- Clientes (Nome, Telefone, E-mail)\n- Pets (Nome, Cliente, Espécie, Idade)\n- Consultas (Pet, Data, Valor, Status)\nCom dashboard de indicadores, relatórios e permissões para equipe.",
    });
    expect(ir.meta.primaryKind).toBe("saas");
    expect(ir.entities.map((e) => e.slug)).toEqual(expect.arrayContaining(["clientes", "pets", "consultas"]));
    const pets = ir.entities.find((e) => e.slug === "pets");
    expect(pets?.relations).toEqual(
      expect.arrayContaining([expect.objectContaining({ targetEntity: "clientes", onDelete: "restrict" })]),
    );
    expect(ir.permissions.mode).toBe("role_based");
    expect(ir.permissions.tenantIsolation).toBe(true);
    expect(ir.permissions.privateRecordsByDefault).toBe(true);
    expect(ir.capabilities.resolved).toEqual(
      expect.arrayContaining(["records.crud", "records.relations", "dashboard.metrics", "auth.roles"]),
    );
  });

  it("propaga paleta extraída de imagem de referência para a camada visual da IR", () => {
    const ir = buildUniversalIR({
      prompt: "Crie um site institucional para Atelier Solare",
      reference: {
        width: 1024,
        height: 1536,
        theme: "dark",
        palette: { bg: "#0b0d10", fg: "#f5efe6", primary: "#c8a24a", accent: "#c8a24a" },
        topbar: { present: true, color: "#0b0d10" },
        hero: { kind: "full-bleed", align: "left", mediaSide: "right", overlayDark: true },
        confidence: 0.92,
      },
    });
    expect(ir.visual.theme).toBe("dark");
    expect(ir.visual.accent).toBe("#c8a24a");
    expect(ir.visual.palette).toEqual({ bg: "#0b0d10", fg: "#f5efe6" });
    expect(validateIR(ir).ok).toBe(true);
  });

  it("gera IR de gestão financeira com isolamento e fluxo de caixa sem perder entidades", () => {
    const ir = buildUniversalIR({
      prompt:
        "Crie um sistema de gestão financeira com lançamentos de receitas e despesas, saldo e fluxo de caixa, faturas e cobranças com login por conta.",
    });
    expect(ir.capabilities.resolved).toEqual(
      expect.arrayContaining(["finance.ledger", "finance.cashflow", "finance.billing", "auth.accounts", "data.isolation"]),
    );
    expect(ir.permissions.tenantIsolation).toBe(true);
    expect(ir.permissions.serverAuthRequired).toBe(true);
    expect(ir.entities.length).toBeGreaterThan(0);
  });

  it("gera IR de loja virtual com catálogo, carrinho, frete, cupom e Pix", () => {
    const ir = buildUniversalIR({
      prompt:
        "Crie uma loja virtual de moda chamada Vértice Store com cupom BEMVINDO 10%, frete por UF e pagamento via Pix.\n- Camiseta Linho R$ 149\n- Calça Alfaiataria R$ 289",
    });
    expect(ir.meta.primaryKind).toBe("commerce");
    expect(ir.capabilities.resolved).toEqual(
      expect.arrayContaining(["commerce.catalog", "commerce.cart", "commerce.shipping", "commerce.payment", "commerce.coupons"]),
    );
    expect(ir.flows.some((f) => f.id === "checkout" && f.serverEnforced)).toBe(true);
  });

  it("rejeita IR corrompida com referência quebrada ou dependência ausente", () => {
    const valid = buildUniversalIR({ prompt: "Crie um site para Padaria Pão Quente" });
    const broken = {
      ...valid,
      capabilities: {
        ...valid.capabilities,
        resolved: ["commerce.payment"],
      },
    };
    const res = validateIR(broken);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.issues.some((i) => i.includes("commerce.cart"))).toBe(true);
    }
    expect(CAPABILITY_REGISTRY["commerce.payment"].requires).toContain("commerce.cart");
  });
});

describe("Universal IR — integridade estrutural e contratos", () => {
  const validSaas = () => buildUniversalIR({
    prompt: "Crie um SaaS de gestão para clínica veterinária.\nCadastros:\n- Clientes (Nome, Telefone)\n- Pets (Nome, Cliente, Espécie)\nCom permissões para equipe.",
  });

  it("Grupo 1 — rejeita versão, identificadores, campos e caminhos duplicados ou inválidos", () => {
    const ir = validSaas();
    expect(validateIR({ ...ir, version: "nexora.ir.v999" }).ok).toBe(false);
    expect(validateIR({ ...ir, entities: [...ir.entities, ir.entities[0]!] }).ok).toBe(false);
    expect(validateIR({ ...ir, entities: ir.entities.map((entity, index) => index ? entity : ({
      ...entity, fields: [...entity.fields, entity.fields[0]!],
    })) }).ok).toBe(false);
    expect(validateIR({ ...ir, screens: [...ir.screens, { ...ir.screens[0]!, id: "outra_tela" }] }).ok).toBe(false);
    const duplicatePaths = ir.screens.map((screen) => ({ ...screen, path: "/duplicado" }));
    expect(validateIR({ ...ir, screens: duplicatePaths }).ok).toBe(false);
  });

  it("Grupo 2 — rejeita relações, telas, módulos e fluxos com referências quebradas", () => {
    const ir = validSaas();
    const entity = ir.entities.find((item) => item.relations.length > 0)!;
    const brokenField = {
      ...ir,
      entities: ir.entities.map((item) => item.slug === entity.slug
        ? { ...item, relations: item.relations.map((relation) => ({ ...relation, field: "campo_inexistente" })) }
        : item),
    };
    expect(validateIR(brokenField).ok).toBe(false);
    const brokenTarget = {
      ...ir,
      entities: ir.entities.map((item) => item.slug === entity.slug
        ? { ...item, relations: item.relations.map((relation) => ({ ...relation, targetEntity: "entidade_inexistente" })) }
        : item),
    };
    expect(validateIR(brokenTarget).ok).toBe(false);
    expect(validateIR({ ...ir, screens: ir.screens.map((screen) => ({ ...screen, entitySlug: "nao_existe" })) }).ok).toBe(false);
    expect(validateIR({ ...ir, modules: ir.modules.map((module) => ({ ...module, entitySlugs: ["nao_existe"] })) }).ok).toBe(false);
    expect(validateIR({ ...ir, flows: [{ ...ir.flows[0]!, fromScreen: "tela_inexistente" }] }).ok).toBe(false);
  });

  it("Grupo 3 — mantém requested, autoAdded, resolved e serverEnforced coerentes", () => {
    const ir = buildUniversalIR({ prompt: "Crie uma loja virtual com Pix.\n- Camiseta R$ 100" });
    expect(validateIR({
      ...ir,
      capabilities: { ...ir.capabilities, requested: [...ir.capabilities.requested, ir.capabilities.requested[0]!] },
    }).ok).toBe(false);
    expect(validateIR({
      ...ir,
      capabilities: { ...ir.capabilities, autoAdded: [...ir.capabilities.autoAdded, ir.capabilities.requested[0]!] },
    }).ok).toBe(false);
    expect(validateIR({
      ...ir,
      capabilities: { ...ir.capabilities, serverEnforced: ir.capabilities.serverEnforced.filter((id) => id !== "commerce.payment") },
    }).ok).toBe(false);
    expect(validateIR({
      ...ir,
      modules: ir.modules.map((module) => module.block !== "commerce"
        ? { ...module, capabilities: ["commerce.payment"] }
        : module),
    }).ok).toBe(false);
    expect(validateIR({
      ...ir,
      capabilities: { ...ir.capabilities, resolved: ["commerce.payment"] },
    }).ok).toBe(false);
  });

  it("Grupo 4 — aceita enums canônicos e rejeita relações duplicadas ou referências inválidas", () => {
    const ir = validSaas();
    const entity = ir.entities.find((item) => item.relations.length > 0)!;
    const relation = entity.relations[0]!;
    expect(validateIR(ir).ok).toBe(true);
    expect(validateIR({
      ...ir,
      entities: ir.entities.map((item) => item.slug === entity.slug
        ? { ...item, relations: [{ ...relation, cardinality: "one_to_many" }] }
        : item),
    }).ok).toBe(true);
    expect(validateIR({
      ...ir,
      entities: ir.entities.map((item) => item.slug === entity.slug
        ? { ...item, relations: [{ ...relation, onDelete: "set_null" }] }
        : item),
    }).ok).toBe(true);
    expect(validateIR({
      ...ir,
      entities: ir.entities.map((item) => item.slug === entity.slug
        ? { ...item, relations: [relation, relation] }
        : item),
    }).ok).toBe(false);
  });

  it("Grupo 5 — impede enfraquecimento de permissões, autenticação e isolamento", () => {
    const ir = validSaas();
    expect(ir.permissions.mode).toBe("role_based");
    expect(validateIR({ ...ir, permissions: { ...ir.permissions, mode: "public", roles: ["public"] } }).ok).toBe(false);
    expect(validateIR({ ...ir, permissions: { ...ir.permissions, roles: ["public", "client", "owner"] } }).ok).toBe(false);
    expect(validateIR({ ...ir, permissions: { ...ir.permissions, tenantIsolation: false } }).ok).toBe(false);
    expect(validateIR({ ...ir, permissions: { ...ir.permissions, privateRecordsByDefault: false } }).ok).toBe(false);
    expect(validateIR({ ...ir, permissions: { ...ir.permissions, serverAuthRequired: false } }).ok).toBe(false);
  });

  it("Grupo 6 — Builder mantém IR válida e determinística em SaaS, rotina, loja e site", () => {
    const prompts = [
      "Crie um SaaS chamado PetNexus com Tutores (nome, telefone) e Pets (nome, especie, tutor)",
      "Crie um aplicativo de hábitos com checklist diário: beber água, treinar e ler",
      "Crie uma loja virtual com carrinho e Pix.\n- Camiseta R$ 100",
      "Crie um site institucional para Padaria Pão Quente",
    ];
    for (const prompt of prompts) {
      const first = buildUniversalIR({ prompt });
      const second = buildUniversalIR({ prompt });
      expect(validateIR(first).ok).toBe(true);
      expect(first).toEqual(second);
    }
  });
});
