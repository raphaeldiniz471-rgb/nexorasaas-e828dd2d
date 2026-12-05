import { describe, expect, it } from "vitest";
import { JSDOM } from "jsdom";
import { presentationCopy, presentationModel } from "./presentation";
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