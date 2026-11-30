import { describe, expect, it } from "vitest";
import { JSDOM } from "jsdom";
import { parseRequirements } from "../structure";
import { nativeSemanticPlan, type SemanticPlan } from "./semantic-contract";
import { auditCompiledApp, compileSemanticApp } from "./visual-compiler";
import type { Composition } from "./screen-synthesis";

const prompt = "Equipamentos (Nome, Horímetro, Status: Disponível/Locado, Região: Sul/Norte).";
function plan(): SemanticPlan {
  const p = nativeSemanticPlan(parseRequirements(prompt), prompt);
  const entity = p.requirements.entities[0];
  if (!entity) throw new Error("Equipamentos ausentes");
  entity.fields = [
    { name: "nome", label: "Nome", type: "text", required: true },
    { name: "horimetro", label: "Horímetro", type: "number", required: false },
    { name: "status", label: "Status", type: "status", required: false, options: ["Disponível", "Locado"] },
    { name: "regiao", label: "Região", type: "status", required: false, options: ["Sul", "Norte"] },
  ];
  const c: Composition = { version: "nexora.composition.v1", topology: "Dossiê da frota", density: "compact", zones: [
    { id: "root", parent: null, layout: "grid", columns: 3, span: 1, content: "container" },
    { id: "records", parent: "root", layout: "grid", columns: 2, span: 2, content: "records" },
    { id: "inspector", parent: "root", layout: "flow", columns: 1, span: 1, content: "inspector" },
  ], metrics: [{ id: "hours", entity: "Equipamentos", title: "Média", unit: "h", numerator: { operation: "average", field: "Horímetro" }, denominator: null }],
  facets: [{ field: "Status", values: ["Disponível", "Locado"] }, { field: "Região", values: ["Sul", "Norte"] }], inspector: { fields: ["Nome", "Horímetro", "Status"] } };
  p.semantic.screens = p.semantic.screens.map((s) => s.entity ? { ...s, composition: c } : s);
  const list = p.semantic.screens.find((s) => s.kind === "list");
  if (!list) throw new Error("Lista ausente");
  p.semantic.screens.push({ ...list, id: "secondary", path: "/secondary" });
  return p;
}
function open() {
  const p = plan(), html = compileSemanticApp({ brand: "Frota", prompt, plan: p });
  if (!html) throw new Error("Contrato inválido");
  const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://frota.test/#s-ent_equipamentos", beforeParse(w) { w.scrollTo = () => {}; w.confirm = () => true; w.matchMedia = () => ({ matches: false }) as MediaQueryList; } });
  const w = dom.window, d = w.document;
  const get = <T extends Element>(sel: string) => { const el = d.querySelector<T>(sel); if (!el) throw new Error(sel); return el; };
  const click = (sel: string) => get<HTMLElement>(sel).click();
  const add = (nome: string, horas: string, status: string, regiao: string) => {
    click('[data-nx-new="equipamentos"]');
    const f = get<HTMLFormElement>("dialog form");
    for (const [name, value] of Object.entries({ nome, horimetro: horas, status, regiao })) {
      const el = f.elements.namedItem(name);
      if (!(el instanceof w.HTMLInputElement || el instanceof w.HTMLSelectElement)) throw new Error(name);
      el.value = value;
    }
    f.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
  };
  return { p, html, d, w, get, click, add };
}
describe("composição conectada ao runtime existente", () => {
  it("cadastro atualiza média real; edição mantém campos, identidade e ficha", () => {
    const x = open();
    expect(x.get('[data-nx-metric]').textContent).toBe("—");
    x.add("Escavadeira", "120", "Disponível", "Sul"); x.add("Guindaste", "240", "Locado", "Norte");
    expect(x.get('[data-nx-metric]').textContent).toBe("180");
    x.click('[data-nx-inspect]');
    expect(x.get('[data-nx-inspector] h2').textContent).toBe("Guindaste");
    x.click('[data-nx-inspector] [data-nx-edit]');
    const f = x.get<HTMLFormElement>("dialog form"), el = f.elements.namedItem("horimetro");
    if (!(el instanceof x.w.HTMLInputElement)) throw new Error("Horímetro ausente");
    el.value = "360"; f.dispatchEvent(new x.w.Event("submit", { bubbles: true, cancelable: true }));
    expect(x.get('[data-nx-metric]').textContent).toBe("240");
    expect(x.get('[data-nx-inspector]').textContent).toContain("360");
    const rows = JSON.parse(x.w.localStorage.getItem("nx:frota:equipamentos") ?? "[]");
    expect(rows).toHaveLength(2); expect(rows[0]).toMatchObject({ nome: "Guindaste", horimetro: 360, regiao: "Norte" });
    x.w.close();
  });
  it("facetas combinam campos, não vazam para outra tela e não mudam média global", () => {
    const x = open(); x.add("Escavadeira", "120", "Disponível", "Sul"); x.add("Guindaste", "240", "Locado", "Norte");
    x.click('#s-ent_equipamentos [data-field="status"][data-value="Disponível"]');
    x.click('#s-ent_equipamentos [data-field="regiao"][data-value="Norte"]');
    expect(x.d.querySelectorAll('#s-ent_equipamentos .nx-synth-record')).toHaveLength(0);
    expect(x.d.querySelectorAll('#s-secondary .nx-synth-record')).toHaveLength(2);
    expect(x.get('[data-nx-metric]').textContent).toBe("180");
    expect(x.get('#s-ent_equipamentos [data-nx-inspector]').textContent).not.toContain("Guindaste");
    x.click('#s-ent_equipamentos [data-field="regiao"][data-value="Sul"]');
    expect(x.get('#s-ent_equipamentos [data-nx-inspector] h2').textContent).toBe("Escavadeira");
    x.w.close();
  });
  it("exclusão elimina ficha antiga; auditoria rejeita zona removida", () => {
    const x = open(); x.add("Escavadeira", "120", "Disponível", "Sul");
    x.click('[data-nx-inspector] [data-nx-del]');
    expect(JSON.parse(x.w.localStorage.getItem("nx:frota:equipamentos") ?? "[]")).toEqual([]);
    expect(x.get('[data-nx-inspector]').textContent).not.toContain("Escavadeira");
    expect(auditCompiledApp(x.html, x.p, prompt)).toEqual([]);
    expect(auditCompiledApp(x.html.replace('data-nx-zone="records"', 'data-removed="records"'), x.p, prompt)).toContain("Zona ausente: ent_equipamentos.records");
    x.w.close();
  });
  it("busca é isolada por tela, mesmo quando as telas compartilham a entidade", () => {
    const x = open(); x.add("Escavadeira", "120", "Disponível", "Sul"); x.add("Guindaste", "240", "Locado", "Norte");
    const input = x.get<HTMLInputElement>('#s-ent_equipamentos [data-nx-q]');
    input.value = "Escavadeira"; input.dispatchEvent(new x.w.Event("input", { bubbles: true }));
    expect(x.d.querySelectorAll('#s-ent_equipamentos .nx-synth-record')).toHaveLength(1);
    expect(x.d.querySelectorAll('#s-secondary .nx-synth-record')).toHaveLength(2);
    x.w.close();
  });
  it("formulário parcial mantém os campos que não foram apresentados", () => {
    const x = open(); x.add("Escavadeira", "120", "Disponível", "Sul");
    x.click('[data-nx-edit]');
    const f = x.get<HTMLFormElement>("dialog form");
    f.querySelector('[name="regiao"]')?.remove();
    const input = f.elements.namedItem("horimetro");
    if (!(input instanceof x.w.HTMLInputElement)) throw new Error("Campo ausente");
    input.value = "360";
    f.dispatchEvent(new x.w.Event("submit", { bubbles: true, cancelable: true }));
    const rows = JSON.parse(x.w.localStorage.getItem("nx:frota:equipamentos") ?? "[]");
    expect(rows[0]).toMatchObject({ regiao: "Sul", horimetro: 360 });
    x.w.close();
  });
  it("envio repetido do formulário fechado não duplica o cadastro", () => {
    const x = open(); x.add("Escavadeira", "120", "Disponível", "Sul");
    x.get<HTMLFormElement>("dialog form").dispatchEvent(new x.w.Event("submit", { bubbles: true, cancelable: true }));
    expect(JSON.parse(x.w.localStorage.getItem("nx:frota:equipamentos") ?? "[]")).toHaveLength(1);
    x.w.close();
  });
  it("atualização direta pelo adaptador reflete métricas e ficha sem novo clique", () => {
    const x = open();
    const store = (x.w as unknown as { nxStore: { put: (s: string, r: object) => boolean; del: (s: string, id: string) => boolean } }).nxStore;
    store.put("equipamentos", { id: "one", nome: "Escavadeira", horimetro: 120 });
    expect(x.get('[data-nx-metric]').textContent).toBe("120");
    expect(x.get('[data-nx-inspector] h2').textContent).toBe("Escavadeira");
    store.del("equipamentos", "one");
    expect(x.get('[data-nx-metric]').textContent).toBe("—");
    expect(x.d.querySelectorAll('.nx-synth-record')).toHaveLength(0);
    x.w.close();
  });
  it("transição só aceita a etapa adjacente declarada e preserva os outros campos", () => {
    const x = open(); x.add("Escavadeira", "120", "Disponível", "Sul");
    const button = x.get<HTMLButtonElement>('[data-nx-move]');
    const action = button.dataset['nxMove']; if (!action) throw new Error("Ação ausente");
    button.dataset['nxMove'] = action.replace(/:\d+$/, ":99"); button.click();
    expect(JSON.parse(x.w.localStorage.getItem("nx:frota:equipamentos") ?? "[]")[0]?.status).toBe("Disponível");
    button.dataset['nxMove'] = action; button.click();
    expect(JSON.parse(x.w.localStorage.getItem("nx:frota:equipamentos") ?? "[]")[0]).toMatchObject({ status: "Locado", regiao: "Sul", horimetro: 120 });
    x.w.close();
  });
});