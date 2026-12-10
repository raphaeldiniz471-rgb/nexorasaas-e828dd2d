import { describe, expect, it } from "vitest";
import { JSDOM } from "jsdom";
import { contextualCopy, presentationCopy, presentationModel, sampleRows } from "./presentation";
import { nativeSemanticPlan, validateSemantic } from "./semantic-contract";
import { parseRequirements } from "../structure";
import { compileSemanticApp, auditCompiledApp } from "./visual-compiler";
import { editCompiledApp } from "./compiled-editor";

const prompt = `SaaS RotaSync, plataforma de gestão para frotas e manutenções.
Objetivo: centralizar veículos e ordens de serviço.
Headline: Sua frota organizada em um só lugar
Descrição da apresentação: Consulte veículos e acompanhe as ordens de serviço.
Benefício da apresentação: Histórico de manutenções organizado.
Veículos (Placa, Modelo, Quilometragem).
Ordens (Veículo, Valor R$, Status: Aberta/Em oficina/Concluída).
Página de planos.`;
function required<T>(v: T | undefined | null): T { if (v == null) throw new Error("Ausente"); return v; }
function fixture(p = prompt) {
  const plan = nativeSemanticPlan(parseRequirements(p), p);
  const html = required(compileSemanticApp({ brand: "RotaSync", prompt: p, plan }));
  return { plan, html };
}
describe("Apresentação comercial · contrato e regressões", () => {
  it("salva a copy explícita com evidência verificável, não um banco de frases por nicho", () => {
    const { plan } = fixture();
    expect(presentationCopy(prompt).map((b) => b.text)).toEqual(["Sua frota organizada em um só lugar", "Consulte veículos e acompanhe as ordens de serviço.", "Histórico de manutenções organizado."]);
    expect(validateSemantic(plan.semantic, plan.requirements, prompt)).toEqual([]);
  });
  it("rejeita código nas declarações de copy", () => {
    expect(presentationCopy('Headline: <script>alert(1)</script>')).toEqual([]);
  });
  it("deriva etapas reais e não anuncia entidades sem tela executável", () => {
    const { plan } = fixture();
    const m = presentationModel(plan.requirements, plan.semantic.screens);
    expect(required(m.modules.find((x) => x.entity.label === "Ordens")).stages).toEqual(["Aberta", "Em oficina", "Concluída"]);
    const filtered = presentationModel(plan.requirements, plan.semantic.screens.filter((s) => s.entity !== "ordens"));
    expect(filtered.modules.map((x) => x.entity.slug)).not.toContain("ordens");
  });
  it("demonstra somente campos expostos pela tela real", () => {
    const { plan } = fixture();
    const orders = required(plan.semantic.screens.find((s) => s.entity === "ordens"));
    orders.fields = ["valor_r"];
    const module = required(presentationModel(plan.requirements, plan.semantic.screens).modules.find((m) => m.entity.slug === "ordens"));
    expect(module.fields.map((f) => f.name)).toEqual(["valor_r"]);
    expect(module.stages).toEqual([]);
  });
  it("não oferece ao cliente uma área exclusiva do dono", () => {
    const { plan } = fixture();
    required(plan.semantic.screens.find((s) => s.entity === "ordens")).audience = "owner";
    expect(presentationModel(plan.requirements, plan.semantic.screens).modules.map((m) => m.entity.slug)).toEqual(["veiculos"]);
  });
  it("a prévia segue as zonas compiladas do produto em vez de assumir tabela", () => {
    const { plan } = fixture();
    required(plan.semantic.screens.find((s) => s.entity === "ordens")).composition = {
      version: "nexora.composition.v1", topology: "Estúdio de ordens", density: "comfortable",
      zones: [
        { id: "root", parent: null, layout: "flow", columns: 1, span: 1, content: "container" },
        { id: "controls", parent: "root", layout: "flow", columns: 1, span: 1, content: "controls" },
        { id: "stage", parent: "root", layout: "flow", columns: 1, span: 1, content: "stage" },
      ], metrics: [], facets: [], inspector: null,
    };
    expect(required(presentationModel(plan.requirements, plan.semantic.screens).modules.find((m) => m.entity.slug === "ordens")).view).toBe("studio");
  });
  it("respeita a proibição da página pública", () => {
    const { plan } = fixture(prompt + "\nNão crie apresentação.");
    expect(plan.semantic.screens.some((s) => s.id === "sobre")).toBe(false);
  });
  it("não muda dados, tabelas, rotas, nem o runtime na compilação da apresentação", () => {
    const { plan, html } = fixture();
    const before = JSON.stringify(plan);
    compileSemanticApp({ brand: "Outra marca", prompt, plan });
    expect(JSON.stringify(plan)).toBe(before);
    expect(auditCompiledApp(html, plan, prompt)).toEqual([]);
  });
  it("não expõe registros privados na página pública mesmo com uma conta e dados carregados", () => {
    const { html } = fixture();
    const dom = new JSDOM(html, { url: "https://app.test", runScripts: "dangerously", beforeParse(w) {
      w.scrollTo = () => {};
      w.localStorage.setItem("nx:rotasync:veiculos", JSON.stringify([{ id: "private", placa: "SEGREDO-123", modelo: "MODELO-PRIVADO" }]));
    } });
    const pub = required(dom.window.document.getElementById("s-sobre"));
    expect(pub.textContent).not.toContain("SEGREDO-123");
    expect(pub.textContent).not.toContain("MODELO-PRIVADO");
    expect(dom.window.document.getElementById("s-ent_veiculos")?.textContent).toContain("SEGREDO-123");
    dom.window.close();
  });
  it("edição de cor e estrutura conserva evidências públicas e chave de dados", () => {
    const { html } = fixture();
    const color = editCompiledApp(html, "mude a cor principal para verde", "#15803d");
    expect(color.missing).toEqual([]);
    const edited = editCompiledApp(color.html, "adicione a tela Fornecedores com Nome e Telefone", null);
    expect(edited.missing).toEqual([]);
    const doc = new JSDOM(edited.html).window.document;
    const d = JSON.parse(required(doc.getElementById("nx-data")).textContent ?? "{}");
    expect(d.key).toBe("rotasync");
    expect(d.semantic.screens.find((s: { id: string }) => s.id === "sobre").blocks.some((b: { text: string }) => b.text === "Sua frota organizada em um só lugar")).toBe(true);
  });
});

const bare = `SaaS BarberFlow para barbearias.
Clientes (Nome, Telefone).
Agendamentos (Cliente, Serviço, Data, Status: Agendado/Confirmado/Concluído).
Serviços (Nome, Preço R$).`;
describe("Apresentação comercial · copy contextual e exemplos da vitrine", () => {
  it("o título escrito pelo dono vence a copy gerada", () => {
    const { html } = fixture();
    const pub = required(new JSDOM(html).window.document.getElementById("s-sobre"));
    expect(required(pub.querySelector(".nx-hero h2")).textContent).toBe("Sua frota organizada em um só lugar");
  });
  it("sem título do dono, a copy cita só cadastros, campos e etapas do contrato", () => {
    const { plan, html } = fixture(bare);
    const c = contextualCopy(bare, plan.requirements, plan.semantic.screens);
    const allowed = new Set(plan.requirements.entities.flatMap((e) => [e.label, e.singular, ...e.fields.flatMap((f) => [f.label, ...(f.options ?? [])])]).join(" ").toLocaleLowerCase("pt-BR").split(/[^\p{L}$]+/u));
    const fixed = new Set("acompanhe cada de a até e em um só lugar sob controle cadastro cadastre registre avance por etapa data com valores crie sua conta acesso mail senha preencha consulte dia sem planilha nem caderno tudo na mesma hoje organizar comece só para entrar vê hora o que ainda está pendente você nada parado ordem ficha completa ficam guardados conversa antiga procurar sempre à mão vista encontre lista segundos total registro aconteceu módulo gestão avança".split(" "));
    const words = [c.headline, c.lead, ...c.pillars.flatMap((p) => [p.title, p.text]), ...c.steps.flatMap((p) => [p.title, p.text])].join(" ").toLocaleLowerCase("pt-BR").split(/[^\p{L}$]+/u).filter(Boolean);
    expect(words.filter((w) => !allowed.has(w) && !fixed.has(w))).toEqual([]);
    expect(c.headline).not.toBe("");
    expect(c.lead).not.toBe(c.headline);
    expect(required(new JSDOM(html).window.document.querySelector("#s-sobre .nx-hero h2")).textContent).toBe(c.headline);
  });
  it("não anuncia pilar de cadastro sem tela executável", () => {
    const { plan } = fixture(bare);
    const c = contextualCopy(bare, plan.requirements, plan.semantic.screens.filter((s) => s.entity !== "servicos"));
    expect(c.pillars.map((p) => p.entity)).toEqual(["clientes", "agendamentos"]);
  });
  it("os exemplos usam opções reais, combinam com o cadastro citado e não são gravados", () => {
    const { plan, html } = fixture(bare);
    const before = JSON.stringify(plan), req = plan.requirements;
    const ag = required(req.entities.find((e) => e.slug === "agendamentos")), cl = required(req.entities.find((e) => e.slug === "clientes"));
    const rows = sampleRows(req, ag), names = sampleRows(req, cl).map((r) => r[0]);
    expect(rows.map((r) => r[3])).toEqual(["Agendado", "Confirmado", "Concluído"]);
    expect(rows.map((r) => r[0])).toEqual(names);
    expect(sampleRows(req, ag)).toEqual(rows);
    expect(JSON.stringify(plan)).toBe(before);
    const doc = new JSDOM(html).window.document, data = required(doc.getElementById("nx-data")).textContent ?? "";
    expect(required(doc.getElementById("s-sobre")).textContent).toContain(required(names[0]));
    expect(data).not.toContain(required(names[0]));
    expect(required(doc.getElementById("s-ent_clientes")).textContent).not.toContain(required(names[0]));
  });
  it("etapa de desfecho negativo nunca vira a promessa da copy", () => {
    const p = bare.replace("Agendado/Confirmado/Concluído", "Marcado/Atendido/Cancelado");
    const { plan } = fixture(p);
    const c = contextualCopy(p, plan.requirements, plan.semantic.screens);
    expect([c.headline, c.lead, ...c.pillars.map((x) => x.text)].join(" ")).not.toMatch(/cancelado/i);
    expect(required(c.pillars.find((x) => x.entity === "agendamentos")).text).toContain("de marcado até atendido");
  });
});

describe("Apresentação comercial · módulos abertos, como funciona e rodapé", () => {
  const page = (p = bare) => { const f = fixture(p); return { ...f, pub: required(new JSDOM(f.html).window.document.getElementById("s-sobre")) }; };
  it("mostra todos os módulos abertos, sem abas recolhidas nem traços vazios", () => {
    const { pub } = page();
    expect(pub.querySelectorAll(".nx-modules details").length).toBe(0); // só as perguntas frequentes recolhem
    expect(pub.querySelectorAll(".nx-module").length).toBe(3);
    expect(pub.querySelectorAll(".nx-module .nx-module-view").length).toBe(3);
    expect(required(pub.querySelector(".nx-public-modules")).textContent).not.toContain("—");
  });
  it("como funciona mostra exatamente os passos gerados do contrato", () => {
    const { plan, pub } = page();
    const steps = contextualCopy(bare, plan.requirements, plan.semantic.screens).steps;
    expect(steps.length).toBe(3);
    expect([...pub.querySelectorAll(".nx-public-flow > li h3")].map((h) => h.textContent)).toEqual(steps.map((s) => s.title));
  });
  it("fechamento e rodapé não repetem a marca nem o título do topo", () => {
    const { pub } = page();
    const brand = required(pub.querySelector(".nx-hero h1")).textContent, close = required(pub.querySelector(".nx-public-close h2")).textContent;
    expect(close).not.toBe(brand);
    expect(close).not.toBe(required(pub.querySelector(".nx-hero h2")).textContent);
    expect(pub.querySelectorAll(".nx-public-footer [data-nx-brand]").length).toBe(1);
    expect(pub.querySelectorAll(".nx-public-footer .nx-brand, .nx-public-footer .nx-btn").length).toBe(0);
  });
  it("opções que não são andamento (forma de pagamento) nunca viram etapa na copy", () => {
    const p = `${bare}\nCaixa (Descrição, Valor R$, Forma de pagamento: Pix/Cartão/Dinheiro).`;
    const { plan } = page(p);
    const pillar = required(contextualCopy(p, plan.requirements, plan.semantic.screens).pillars.find((x) => x.entity === "caixa"));
    expect(`${pillar.title} ${pillar.text}`).not.toMatch(/avance|etapa/i);
  });
});
