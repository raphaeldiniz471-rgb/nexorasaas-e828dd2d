import { describe, expect, it, vi } from "vitest";
import * as engineModule from "./index";
import { JSDOM } from "jsdom";
import { runUniversalEngine, semanticPlanFromUniversalIR, universalProjectKey, type UniversalEngineResult } from "./universal-engine";
import { adaptPromptContent, readPrice } from "./universal/adapter";
import { buildUniversalIR } from "./ir/builder";
import * as builderModule from "./ir/builder";
import { effectivePrices } from "./catalog-overrides";

type Ok = Extract<UniversalEngineResult, { ok: true }>;
function run(prompt: string): Ok {
  const r = runUniversalEngine({ prompt });
  if (!r.ok) throw new Error(r.issues.join("; "));
  return r;
}
const STORE = "Crie uma loja virtual chamada JL Moda com carrinho e pix.\nTerno Slim Fit: R$ 200,00\nTerno Clássico: R$ 1.190,50\nGravata: R$ 39,90\nChave pix: loja@jlmoda.com\nWhatsApp (21) 99700-2538";
const SITE = "Crie um site institucional para a Clínica Aurora.\nSobre nós: Atendemos famílias desde 2010 com cuidado.\nServiços:\n- Consulta geral\n- Exames\nPerguntas frequentes:\n- Atendem convênio? Sim, os principais.\nWhatsApp (21) 99700-2538";
const BOOK = "Crie um aplicativo de agendamento para a Barbearia Navalha.\nCorte: R$ 40,00\nBarba: R$ 30,00";
const ROUTINE = "Crie um aplicativo de hábitos com checklist diário:\n- Beber água\n- Treinar\n- Ler 10 páginas";
const SAAS = "Crie um SaaS chamado PetNexus com Tutores (nome, telefone, email) e Pets (nome, especie, tutor)";

describe("Motor Universal — Bloco 4: pedido → conteúdo factual → telas", () => {
  it("lê preços brasileiros sem inventar valor", () => {
    expect(readPrice("R$ 1.250,50")).toBe(1250.5);
    expect(readPrice("R$ 200")).toBe(200);
    expect(readPrice("19.99")).toBe(19.99);
    expect(readPrice("1.250")).toBe(1250);
    expect(readPrice("a combinar")).toBeUndefined();
    expect(readPrice(null)).toBeUndefined();
    expect(readPrice(-3)).toBeUndefined();
  });

  it("loja: produtos, preços e chave Pix são exatamente os escritos", () => {
    const r = run(STORE);
    expect(r.ir.meta.brand).toBe("JL Moda");
    expect(r.content.catalog).toEqual([
      { id: "product_001", title: "Terno Slim Fit", price: 200 },
      { id: "product_002", title: "Terno Clássico", price: 1190.5 },
      { id: "product_003", title: "Gravata", price: 39.9 },
    ]);
    expect(r.content.pixKey).toBe("loja@jlmoda.com");
    const html = r.project.screens[0]!.html;
    expect(html).toContain("Terno Slim Fit");
    expect(html).toContain("1.190,50");
    expect(r.project.executable).toBe(true);
  });

  it("loja sem chave Pix escrita não ganha Pix", () => {
    const r = run(STORE.replace("Chave pix: loja@jlmoda.com\n", ""));
    expect(r.content.pixKey).toBeUndefined();
    expect(r.project.screens[0]!.html).not.toContain("nx-universal-pix");
  });

  it("site: seções e perguntas do pedido, sem texto de fora", () => {
    const r = run(SITE);
    const sections = r.content.sections ?? [];
    expect(sections.map((s) => s.title)).toEqual(["Sobre nós", "Serviços", "Perguntas frequentes"]);
    expect(sections[2]!.faq).toEqual([{ question: "Atendem convênio?", answer: "Sim, os principais" }]);
    const html = r.project.screens[0]!.html;
    expect(html).toContain("Atendemos famílias desde 2010");
    expect(html).toContain("wa.me/5521997002538");
    expect(r.content.catalog).toBeUndefined();
  });

  it("agenda: serviços com o preço escrito", () => {
    const r = run(BOOK);
    expect(r.content.services).toEqual([{ id: "corte", title: "Corte", price: 40 }, { id: "barba", title: "Barba", price: 30 }]);
    expect(r.content.catalog).toBeUndefined();
  });

  it("rotina: atividades listadas viram tarefas", () => {
    const titles = (run(ROUTINE).content.tasks ?? []).map((t) => t.title);
    expect(titles).toEqual(expect.arrayContaining(["Beber água", "Treinar", "Ler 10 páginas"]));
  });

  it("sistema com contas: telas privadas continuam portão, sem formulário nem script", () => {
    const r = run(SAAS);
    expect(r.project.screens.length).toBeGreaterThan(0);
    for (const s of r.project.screens) {
      expect(s.protected).toBe(true);
      expect(s.html).not.toContain("nx-universal-runtime");
      expect(s.html).not.toMatch(/<input|<form/);
    }
  });

  it("conteúdo só nasce para famílias que o contrato declara", () => {
    const ir = buildUniversalIR({ prompt: SITE });
    const content = adaptPromptContent(STORE, ir);
    expect(content.catalog).toBeUndefined();
    expect(content.pixKey).toBeUndefined();
  });

  it("nomes repetidos ganham chaves distintas e o compilador aceita", () => {
    const r = run("Crie uma loja virtual com carrinho.\nCamisa: R$ 50,00\nCamisa: R$ 70,00");
    const ids = (r.content.catalog ?? []).map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("mesmo pedido gera o mesmo resultado", () => {
    expect(runUniversalEngine({ prompt: STORE })).toEqual(runUniversalEngine({ prompt: STORE }));
  });

  it("pedido hostil não vira marcação executável", () => {
    const r = run('Crie uma loja virtual com carrinho.\n<img src=x onerror=alert(1)>: R$ 10,00\nSobre: <script>alert(2)</script>');
    for (const s of r.project.screens) {
      const dom = new JSDOM(s.html);
      const d = dom.window.document;
      expect(d.querySelectorAll("img").length).toBe(0);
      expect([...d.querySelectorAll("script")].every((x) => x.id === "nx-data" || x.id.startsWith("nx-universal"))).toBe(true);
      expect(d.querySelectorAll("[onerror],[onload],[onclick]").length).toBe(0);
    }
  });

  it("nunca lança: pedido vazio devolve resultado, e chave de armazenamento é sempre válida", () => {
    expect(() => runUniversalEngine({ prompt: "" })).not.toThrow();
    expect(universalProjectKey("JL Moda & Cia!")).toBe("jl-moda-cia");
    expect(universalProjectKey("???")).toBe("projeto");
    expect(runUniversalEngine({ prompt: STORE, projectKey: "../x" }).ok).toBe(false);
  });

  it("sem execução pedida, entrega só a prévia estrutural", () => {
    const r = runUniversalEngine({ prompt: STORE, executable: false });
    expect(r.ok && r.project.stage).toBe("compiled_preview");
  });
});

describe("Motor Universal — entrada do Criador", () => {
  it("preserva relações explícitas entre entidades no contrato modular", () => {
    const prompt = "Crie um SaaS chamado ClinicaFlow com Pacientes (nome, telefone) e Consultas (data, paciente)";
    const ir = buildUniversalIR({ prompt });
    expect(ir.entities.length).toBeGreaterThanOrEqual(2);
    const consultations = ir.entities.find((entity) => entity.slug === "consultas");
    expect(consultations?.relations).toEqual(expect.arrayContaining([
      expect.objectContaining({ field: "paciente", targetEntity: "pacientes", cardinality: "many_to_one", onDelete: "restrict" }),
    ]));
    expect(() => semanticPlanFromUniversalIR(ir, prompt)).not.toThrow();
  });

  it("lê o contrato e entrega o mesmo projeto dos montadores comprovados", async () => {
    const { runUniversalCreation } = await import("./universal-engine");
    const { runEngineV2 } = await import("./index");
    for (const prompt of [ROUTINE]) {
      const r = runUniversalCreation({ prompt, projectName: "Seu Negócio" }), base = runEngineV2({ prompt, projectName: "Seu Negócio" });
      expect(r.ok).toBe(true);
      expect(r.stages).toEqual(["universal:ir", "universal:application", "universal:app-modular", "gate"]);
      if (r.ok && base.ok) expect(r.html).toBe(base.html);
      expect(r.contract?.capabilities.length).toBeGreaterThan(0);
    }
    const site = runUniversalCreation({ prompt: SITE });
    expect(site.ok).toBe(true);
    expect(site.stages).toEqual(["universal:ir", "universal:content", "universal:compile", "universal:website", "gate"]);
    expect(site.stages).not.toContain("briefing");
    expect(site.contract?.lane).toBe("site");
    if (site.ok) {
      expect(site.html).toContain("Atendemos famílias desde 2010");
      expect(site.html).toContain("wa.me/5521997002538");
      const raw = site.html.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/)?.[1];
      expect(raw).toBeTruthy();
      const data = JSON.parse(raw!) as { universalProject?: { screens: Array<{ path: string; html: string }> } };
      expect(data.universalProject?.screens?.length).toBeGreaterThanOrEqual(1);
      expect(data.universalProject?.screens[0]?.path).toBe("/");
      expect(data.universalProject?.screens[0]?.html).toContain("Atendemos famílias desde 2010");
    }
    const saas = runUniversalCreation({ prompt: SAAS });
    expect(saas.ok).toBe(true);
    expect(saas.stages).toEqual(["universal:ir", "universal:compile", "universal:modular", "universal:semantic", "saas:compiled", "gate"]);
    expect(saas.stages).not.toContain("briefing");
    expect(saas.contract?.kind).toBe("saas");
    if (saas.ok) {
      const raw = saas.html.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/)?.[1];
      expect(raw).toBeTruthy();
      const data = JSON.parse(raw!) as {
        software?: Record<string, string>;
        softwarePackage?: { version: string; files: Record<string, string> };
        softwareManifest?: { version: string; modules: Array<{ id: string }> };
        tokens?: { mode: string; primary?: string };
        designTokens?: { mode: string; fontFamily: string; radius: number };
        ent?: Array<{ slug: string }>;
        generativeContract?: { originalPrompt: string; intent: { summary: string }; frontend: { visualBrief: string[] }; execution: { unassignedLines: string[] }; media: { neededAssets: unknown[] } };
        generativeAnatomy?: string;
        generativeArtDirection?: { archetype: string };
        sourcePrompt?: string;
        ir?: unknown;
      };
      expect(data.software?.["manifest.json"]).toBeTruthy();
      expect(data.software?.["rules/check.js"]).toBeTruthy();
      expect(data.software?.["rules/bindings.json"]).toBeTruthy();
      expect(data.softwarePackage?.version).toBe("nexora.software.v1");
      expect(data.softwarePackage?.files).toEqual(data.software);
      expect(data.softwareManifest?.version).toBe("nexora.software.v1");
      expect(data.softwareManifest?.modules.map((m) => m.id)).toEqual(expect.arrayContaining(["tutores", "pets"]));
      expect(data.ent?.map((e) => e.slug)).toEqual(expect.arrayContaining(["tutores", "pets"]));
      expect(data.tokens?.mode).toMatch(/^(dark|light)$/);
      expect(data.designTokens?.fontFamily).toBeTruthy();
      expect(data.designTokens?.radius).toBeGreaterThanOrEqual(0);
      expect(data.software?.["data/schema.sql"]).not.toMatch(/\b(drop\s+table|drop\s+column|truncate)\b/i);
      expect(data.generativeContract?.originalPrompt).toBe("");
      expect(data.generativeContract?.frontend.visualBrief).toEqual([]);
      expect(data.generativeContract?.execution.unassignedLines).toEqual([]);
      expect(data.generativeContract?.media.neededAssets).toEqual([]);
      expect(data.generativeAnatomy).toBeTruthy();
      expect(data.generativeArtDirection?.archetype).toBeTruthy();
      expect(data).not.toHaveProperty("sourcePrompt");
      expect(data).not.toHaveProperty("ir");
    }
    const store = runUniversalCreation({ prompt: STORE });
    expect(store.contract?.families).toContain("commerce");
    if (store.ok) for (const t of ["Terno Slim Fit", "200,00", "1.190,50", "39,90"]) expect(store.html).toContain(t);
  });

  it("loja do Criador usa o runtime universal e mantém manifesto compatível com o checkout", async () => {
    const { runUniversalCreation } = await import("./universal-engine");
    const result = runUniversalCreation({
      prompt: STORE,
      itemImages: { "Terno Slim Fit": "https://images.example.com/terno.jpg" },
      cloud: { url: "https://cloud.example.com", key: "public-key", app: "jl-moda", guest: true },
    });
    expect(result.ok).toBe(true);
    expect(result.stages).toEqual(["universal:ir", "universal:content", "universal:compile", "universal:commerce", "gate"]);
    if (!result.ok) return;
    expect(result.html).toContain("nx-universal-runtime");
    const raw = result.html.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/)?.[1];
    expect(raw).toBeTruthy();
    const manifest = JSON.parse(raw!) as {
      kind: string;
      items: Array<{ name: string; price: string | null; description: string | null; image: string | null }>;
      cloud: { guest?: boolean } | null;
      data: { commerce?: { products: unknown[] }; catalog?: unknown[] };
    };
    expect(manifest.kind).toBe("store");
    expect(manifest.data.commerce?.products.length).toBe(3);
    expect(manifest.data.catalog?.length).toBe(3);
    expect(manifest.items.map((item) => [item.name, item.price])).toEqual([
      ["Terno Slim Fit", "R$ 200,00"],
      ["Terno Clássico", "R$ 1190,50"],
      ["Gravata", "R$ 39,90"],
    ]);
    expect(manifest.items[0]?.image).toBe("https://images.example.com/terno.jpg");
    expect(manifest.cloud?.guest).toBe(true);
    expect([...effectivePrices(manifest.items, [])]).toEqual([
      ["Terno Slim Fit", 200],
      ["Terno Clássico", 1190.5],
      ["Gravata", 39.9],
    ]);
  });

  it("falha fechada se a construção da UniversalIR lançar exceção", async () => {
    const { runUniversalCreation } = await import("./universal-engine");
    const builder = vi.spyOn(builderModule, "buildUniversalIR").mockImplementationOnce(() => {
      throw new Error("IR_READ_FAILURE");
    });
    const legacy = vi.spyOn(engineModule, "runEngineV2");
    try {
      const result = runUniversalCreation({ prompt: ROUTINE });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.reason).toBe("INVALID_UNIVERSAL_IR: IR_READ_FAILURE");
      expect(result.stages).toEqual(["universal:ir"]);
      expect(legacy).not.toHaveBeenCalled();
    } finally {
      builder.mockRestore();
      legacy.mockRestore();
    }
  });

  it("falha fechada para lane não reconhecida sem executar o gerador legado", async () => {
    const { runUniversalCreation } = await import("./universal-engine");
    const validIR = buildUniversalIR({ prompt: ROUTINE });
    const unsupportedIR = {
      ...validIR,
      meta: { ...validIR.meta, intentLane: "unrecognized" },
      application: undefined,
    } as unknown as ReturnType<typeof buildUniversalIR>;
    const builder = vi.spyOn(builderModule, "buildUniversalIR").mockReturnValueOnce(unsupportedIR);
    const legacy = vi.spyOn(engineModule, "runEngineV2");
    try {
      const result = runUniversalCreation({ prompt: ROUTINE });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.reason).toBe("UNSUPPORTED_UNIVERSAL_LANE: unrecognized");
      expect(result.stages).toEqual(["universal:ir"]);
      expect(legacy).not.toHaveBeenCalled();
    } finally {
      builder.mockRestore();
      legacy.mockRestore();
    }
  });

  it("Website, Commerce e SaaS compilam sem ApplicationContract", async () => {
    const { runUniversalCreation } = await import("./universal-engine");
    const commerceIR = buildUniversalIR({ prompt: STORE });
    const websiteIR = buildUniversalIR({ prompt: SITE });
    const saasIR = buildUniversalIR({ prompt: SAAS });
    expect(commerceIR.application).toBeUndefined();
    expect(websiteIR.application).toBeUndefined();
    expect(saasIR.application).toBeUndefined();

    const commerce = runUniversalCreation({ prompt: STORE });
    const website = runUniversalCreation({ prompt: SITE });
    const saas = runUniversalCreation({ prompt: SAAS });
    expect(commerce.ok).toBe(true);
    expect(website.ok).toBe(true);
    expect(saas.ok).toBe(true);
    if (commerce.ok) expect(commerce.stages).toContain("universal:commerce");
    if (website.ok) expect(website.stages).toContain("universal:website");
    if (saas.ok) expect(saas.stages).toContain("saas:compiled");
  });

  it("loja sem produtos falha fechada sem executar o gerador legado", async () => {
    const { runUniversalCreation } = await import("./universal-engine");
    const legacy = vi.spyOn(engineModule, "runEngineV2");
    try {
      const result = runUniversalCreation({ prompt: "Crie uma loja virtual chamada Loja Vazia com carrinho e Pix." });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.reason).toBe("NEEDS_PRODUCTS");
      expect(legacy).not.toHaveBeenCalled();
    } finally {
      legacy.mockRestore();
    }
  });

  it("site institucional simples usa o compilador universal e guarda o manifesto", async () => {
    const { runUniversalCreation } = await import("./universal-engine");
    const result = runUniversalCreation({ prompt: "Crie um site institucional para a Oficina Horizonte. Sobre nós: Atendimento profissional desde 2012. WhatsApp (21) 98888-7777" });
    expect(result.ok).toBe(true);
    expect(result.stages).toContain("universal:website");
    expect(result.stages).not.toContain("briefing");
    if (result.ok) {
      expect(result.html).toContain("Atendimento profissional desde 2012");
      expect(result.html).toContain("wa.me/5521988887777");
      expect(result.html).toContain('id="nx-data"');
    }
  });

  it("site institucional multipágina preserva todas as telas no #nx-data", async () => {
    const { runUniversalCreation } = await import("./universal-engine");
    const prompt = "Crie um site institucional para a Escola Horizonte com abas: Início, Sobre, Cursos e Contato. Sobre: Educação desde 2005.";
    const result = runUniversalCreation({ prompt });
    expect(result.ok).toBe(true);
    expect(result.stages).toContain("universal:website");
    if (result.ok) {
      const raw = result.html.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/)?.[1];
      expect(raw).toBeTruthy();
      const data = JSON.parse(raw!) as { universalProject?: { screens: Array<{ path: string; html: string }> } };
      expect(data.universalProject?.screens.length).toBeGreaterThan(1);
      expect(data.universalProject?.screens.some((screen) => screen.path === "/")).toBe(true);
      expect(data.universalProject?.screens.some((screen) => screen.html.includes("Educação desde 2005"))).toBe(true);
    }
  });

  it("site institucional mapeia FAQ, contato e imagens HTTPS sem aceitar HTML executável", async () => {
    const { runUniversalCreation } = await import("./universal-engine");
    const result = runUniversalCreation({
      prompt: "Crie um site institucional para a Clínica Aurora. Sobre: Cuidado desde 2010. Perguntas frequentes:\\n- Atendem convênio? Sim, os principais. WhatsApp (21) 99700-2538 telefone (21) 3333-4444 contato@clinicaaurora.com",
      userImages: ["https://images.example.com/clinica.jpg", "javascript:alert(1)"],
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.html).toContain("Atendem convênio?");
      expect(result.html).toContain("Sim, os principais");
      expect(result.html).toContain("Telefone:");
      expect(result.html).toContain("mailto:contato@clinicaaurora.com");
      expect(result.html).toContain("https://images.example.com/clinica.jpg");
      expect(result.html).not.toContain("javascript:alert(1)");
      const dom = new JSDOM(result.html);
      expect(dom.window.document.querySelectorAll("[onerror],[onload],[onclick]").length).toBe(0);
      const raw = result.html.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/)?.[1];
      expect(raw).toBeTruthy();
      const data = JSON.parse(raw!) as { universalProject?: { screens: Array<{ html: string }> } };
      expect(data.universalProject?.screens[0]?.html).toContain("nx-universal-runtime");
    }
  });
  it("pedido vazio é recusado sem lançar erro", async () => {
    const { runUniversalCreation } = await import("./universal-engine");
    expect(runUniversalCreation({ prompt: "" }).ok).toBe(false);
  });
});

describe("Motor Universal — leitura do último item", () => {
  it("não cola WhatsApp e Pix no nome do último produto", () => {
    const run = runUniversalEngine({ prompt: "Crie uma loja virtual chamada Casa Tupi. Produtos: Tapete R$ 190,00, Luminária R$ 230,00. WhatsApp (21) 99700-2538. Pix: casatupi@pix.com" });
    if (!run.ok) throw new Error(run.issues.join("; "));
    expect(run.content.catalog?.map((i) => [i.title, i.price])).toEqual([["Tapete", 190], ["Luminária", 230]]);
  });
});



describe("Universal Commerce — precedência de varejo sobre App Blueprint", () => {
  it("compila pelo motor universal pedidos comerciais mesmo com menção a delivery ou nichos incidentais", async () => {
    const { runUniversalCreation } = await import("./universal-engine");
    const prompts = [
      [
        "Crie um app para minha loja de roupas com entrega delivery e Pix:",
        "- Camisa Slim: R$ 80,00",
        "- Calça Jeans: R$ 150,00",
      ].join("\n"),
      [
        "Crie uma loja de roupas com taxa de entrega:",
        "- Vestido Linho: R$ 120,00",
        "- Blusa Seda: R$ 95,00",
      ].join("\n"),
      [
        "Crie uma loja de acessórios para restaurantes com carrinho:",
        "- Avental Chef: R$ 75,00",
        "- Faca Inox: R$ 180,00",
      ].join("\n"),
    ];

    for (const prompt of prompts) {
      const result = runUniversalCreation({ prompt, projectName: "Loja Teste" });
      expect(result.ok).toBe(true);
      if (!result.ok) continue;
      expect(result.stages).toEqual(["universal:ir", "universal:content", "universal:compile", "universal:commerce", "gate"]);
      expect(result.html).toContain("nx-universal-runtime");
      const raw = result.html.split('id="nx-data">')[1]?.split("</script>")[0];
      expect(raw).toBeTruthy();
      const manifest = JSON.parse(raw!) as { kind: string; items: unknown[]; universalProject?: unknown };
      expect(manifest.kind).toBe("store");
      expect(manifest.items.length).toBeGreaterThan(0);
      expect(manifest.universalProject).toBeTruthy();
    }
  });
});

describe("Universal Commerce — desligamento da geração comercial legada e migração de /demo/loja (3.5.4.5)", () => {
  it("rota /demo/loja gera loja via compilador Universal Commerce", async () => {
    const { runUniversalCreation } = await import("./universal-engine");
    const DEMO_PROMPT = "Loja virtual Loja Demonstração Nexora. Produtos: Camiseta básica (exemplo) R$ 59,90; Calça jeans (exemplo) R$ 149,90; Tênis casual (exemplo) R$ 229,90; Boné (exemplo) R$ 39,90.";
    const result = runUniversalCreation({ prompt: DEMO_PROMPT, projectName: "Loja Demonstração Nexora" });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.stages).toEqual(["universal:ir", "universal:content", "universal:compile", "universal:commerce", "gate"]);
    expect(result.html).toContain("nx-universal-runtime");

    const raw = result.html.split('id="nx-data">')[1]?.split("</script>")[0];
    expect(raw).toBeTruthy();
    const manifest = JSON.parse(raw!) as { kind: string; items: Array<{ name: string; price: string }>; universalProject?: unknown };
    expect(manifest.kind).toBe("store");
    expect(manifest.items.length).toBe(4);
    expect(manifest.items.map(i => i.name)).toEqual([
      "Camiseta básica",
      "Calça jeans",
      "Tênis casual",
      "Boné",
    ]);
    expect(manifest.universalProject).toBeTruthy();
  });

  it("pedidos de loja virtual com catálogo vazio falham fechados sem recuar para o gerador legado", async () => {
    const { runUniversalCreation } = await import("./universal-engine");
    const result = runUniversalCreation({ prompt: "Crie uma loja virtual de calçados chamada Pé Quente", projectName: "Pé Quente" });

    expect(result.ok).toBe(false);
    if (result.ok) return;

    expect(result.reason).toBe("NEEDS_PRODUCTS");
    expect(result.stages).toEqual(["universal:ir"]);
    expect((result as { html?: string }).html).toBeUndefined();
  });
});

