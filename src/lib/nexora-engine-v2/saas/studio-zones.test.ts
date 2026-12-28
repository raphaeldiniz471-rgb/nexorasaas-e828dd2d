import { describe, expect, it } from "vitest";
import { JSDOM } from "jsdom";
import { normalizeSemanticPlan } from "./semantic-contract";
import { auditCompiledApp, compileSemanticApp } from "./visual-compiler";

const PROMPT = `Cinematix Studio.
Projetos de Vídeo (Título, Formato: 16:9/9:16/1:1, Status: Rascunho/Na Fila/Concluído).
Telas: Estúdio de Criação e Galeria de Vídeos`;
type Zone = { id: string; parent: string | null; layout: "flow" | "grid" | "split"; columns: number; span: number; content: string };
const comp = (zones: Zone[]) => ({ version: "nexora.composition.v1", topology: "Estúdio", density: "comfortable", zones, metrics: [], facets: [], inspector: null });
const root: Zone = { id: "root", parent: null, layout: "split", columns: 3, span: 1, content: "container" };
const fields = ["Título", "Formato", "Status"];
const screen = (id: string, label: string, zones: Zone[]) => ({ id, path: `/${id}`, label, purpose: label, kind: "list", access: "authenticated", entity: "Projetos de Vídeo", fields, blocks: [], actions: [], composition: comp(zones) });
const manifest = {
  version: "nexora.semantic.v1", intent: "saas", questions: [], dashboard: [],
  entities: [{ label: "Projetos de Vídeo", singular: "Projeto de vídeo", view: "cards", fields: [
    { label: "Título", type: "text", required: true, options: null },
    { label: "Formato", type: "status", required: false, options: ["16:9", "9:16", "1:1"] },
    { label: "Status", type: "status", required: false, options: ["Rascunho", "Na Fila", "Concluído"] },
  ] }],
  screens: [
    { id: "conta", path: "/conta", label: "Entrar", purpose: "Acesso", kind: "auth", access: "public", entity: null, fields: [], blocks: [], actions: [], composition: null },
    screen("estudio", "Estúdio de Criação", [root,
      { id: "parametros", parent: "root", layout: "flow", columns: 1, span: 1, content: "controls" },
      { id: "palco", parent: "root", layout: "flow", columns: 1, span: 2, content: "stage" },
      { id: "fila", parent: "root", layout: "flow", columns: 1, span: 3, content: "queue" }]),
    screen("galeria", "Galeria de Vídeos", [root, { id: "vitrine", parent: "root", layout: "flow", columns: 1, span: 3, content: "gallery" }]),
  ],
};

function open() {
  const r = normalizeSemanticPlan(manifest, PROMPT);
  if (!r.ok) throw new Error(r.issues.join("; "));
  const html = compileSemanticApp({ brand: "Cinematix Studio", prompt: PROMPT, plan: r.plan });
  if (!html) throw new Error("Contrato inválido");
  const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://cine.test/#s-estudio", beforeParse(w) { w.scrollTo = () => {}; w.matchMedia = () => ({ matches: false }) as MediaQueryList; } });
  const d = dom.window.document, w = dom.window;
  const get = <T extends Element>(sel: string) => { const el = d.querySelector<T>(sel); if (!el) throw new Error(sel); return el; };
  return { r, html, d, w, get };
}

describe("zonas de estúdio (Bloco 2)", () => {
  it("compila parâmetros com seletores, palco, fila por etapa e galeria sem violar a auditoria", () => {
    const x = open();
    expect(auditCompiledApp(x.html, x.r.plan, PROMPT)).toEqual([]);
    expect(x.d.querySelectorAll("#s-estudio h1")).toHaveLength(1);
    expect(x.d.querySelector("#s-estudio .nx-topbar .nx-acts")).toBeNull();
    expect(x.d.querySelector("#s-estudio .nx-command, #s-estudio .nx-bar")).toBeNull();
    expect([...x.d.querySelectorAll('#s-estudio .nx-side .nx-nav:not([data-nx-aud="owner"])')].map((n) => n.getAttribute("aria-label"))).toEqual(["Estúdio de Criação", "Galeria de Vídeos"]);
    expect(x.d.querySelectorAll('#s-estudio [data-nx-chip]')).toHaveLength(6);
    expect(x.get('#s-estudio [data-nx-stage]').getAttribute("data-ratio-field")).toBe("formato");
    // the queue groups by the workflow field, never by the format field
    expect(x.get('#s-estudio [data-nx-view="queue"]').getAttribute("data-nx-group")).toBe("status");
    expect(x.get('#s-galeria [data-nx-view="gallery"]').getAttribute("data-nx-badge")).toBe("status");
  });
  it("seletor grava o valor real; palco adota o formato; fila separa por etapa; galeria mostra o item", () => {
    const x = open();
    const form = x.get<HTMLFormElement>('#s-estudio form[data-entity]');
    const title = form.elements.namedItem("titulo");
    if (!(title instanceof x.w.HTMLInputElement)) throw new Error("Título ausente");
    title.value = "Trailer";
    x.get<HTMLElement>('#s-estudio [data-nx-chip][data-value="9:16"]').click();
    x.get<HTMLElement>('#s-estudio [data-nx-chip][data-value="Na Fila"]').click();
    expect(x.get('#s-estudio [data-nx-chip][data-value="9:16"]').getAttribute("aria-pressed")).toBe("true");
    form.dispatchEvent(new x.w.Event("submit", { bubbles: true, cancelable: true }));
    const stage = x.get<HTMLElement>('#s-estudio [data-nx-stage]');
    expect(stage.dataset["state"]).toBe("ready");
    expect(stage.dataset["orient"]).toBe("tall");
    expect(x.get('#s-estudio [data-nx-stage-title]').textContent).toBe("Trailer");
    expect(x.get('#s-estudio [data-nx-stage-status]').textContent).toBe("Na Fila");
    expect(x.get('#s-estudio .nx-synth-col[aria-label="Na Fila"] header span').textContent).toBe("1");
    expect(x.get('#s-estudio .nx-synth-col[aria-label="Rascunho"] header span').textContent).toBe("0");
    expect(x.get('#s-galeria .nx-synth-gallery .nx-synth-thumb .nx-badge').textContent).toBe("Na Fila");
  });
});

describe("estúdio de alto nível (Bloco 3 unificado)", () => {
  const P2 = `${PROMPT}\nBotão Gerar vídeo no estúdio.`;
  const m2 = structuredClone(manifest);
  m2.entities[0]!.fields.push({ label: "Duração", type: "number", required: false, options: null });
  m2.screens[1]!.fields = [...fields, "Duração"];
  (m2.screens[1]!.actions as unknown[]) = [{ kind: "execute", label: "Gerar vídeo", target: null }];
  function open2() {
    const r = normalizeSemanticPlan(m2, P2);
    if (!r.ok) throw new Error(r.issues.join("; "));
    const html = compileSemanticApp({ brand: "Cinematix Studio", prompt: P2, plan: r.plan });
    if (!html) throw new Error("Contrato inválido");
    const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://cine.test/#s-estudio", beforeParse(w) { w.scrollTo = () => {}; w.matchMedia = () => ({ matches: false }) as MediaQueryList; } });
    return { r, html, d: dom.window.document, w: dom.window };
  }
  it("botão principal usa a ação do dono e avisa que não há provedor; etapas e especificações vêm dos campos", () => {
    const x = open2();
    expect(auditCompiledApp(x.html, x.r.plan, P2)).toEqual([]);
    const cta = x.d.querySelector("#s-estudio [data-nx-run]");
    expect(cta?.textContent).toBe("Gerar vídeo");
    expect(x.d.querySelector("#s-estudio .nx-console-note")?.textContent).toContain("Nenhum provedor conectado");
    expect([...x.d.querySelectorAll("#s-estudio [data-nx-steps] li span")].map((n) => n.textContent)).toEqual(["Rascunho", "Na Fila", "Concluído"]);
    expect([...x.d.querySelectorAll("#s-estudio [data-nx-spec]")].map((n) => n.getAttribute("data-nx-spec"))).toEqual(["duracao"]);
  });
  it("salvar no console abre o item no palco, acende a etapa real e preenche a especificação", () => {
    const x = open2();
    const form = x.d.querySelector<HTMLFormElement>("#s-estudio form[data-entity]");
    if (!form) throw new Error("form");
    const t = form.elements.namedItem("titulo"), dur = form.elements.namedItem("duracao");
    if (!(t instanceof x.w.HTMLInputElement) || !(dur instanceof x.w.HTMLInputElement)) throw new Error("campos");
    t.value = "Teaser"; dur.value = "45";
    x.d.querySelector<HTMLElement>('#s-estudio [data-nx-chip][data-value="Na Fila"]')?.click();
    form.dispatchEvent(new x.w.Event("submit", { bubbles: true, cancelable: true }));
    expect(x.d.querySelector("#s-estudio [data-nx-stage-title]")?.textContent).toBe("Teaser");
    expect(x.d.querySelector('#s-estudio [data-nx-steps] li[data-step="0"]')?.getAttribute("data-state")).toBe("done");
    expect(x.d.querySelector('#s-estudio [data-nx-steps] li[data-step="1"]')?.getAttribute("data-state")).toBe("current");
    expect(x.d.querySelector('#s-estudio [data-nx-steps] li[data-step="2"]')?.getAttribute("data-state")).toBe("");
    expect(x.d.querySelector('#s-estudio [data-nx-spec="duracao"]')?.textContent).toBe("45");
    expect(x.w.location.hash).toBe("#s-estudio");
  });
});

describe("monitor vivo e galeria de mídia (Bloco 2 · palco)", () => {
  const P3 = `${PROMPT.replace("Status:", "Resolução: 1080p/4K, Duração, Status:")}\nBotão Gerar vídeo no estúdio.`;
  const m3 = structuredClone(manifest);
  m3.entities[0]!.fields.splice(2, 0, { label: "Resolução", type: "status", required: false, options: ["1080p", "4K"] }, { label: "Duração", type: "text", required: false, options: null });
  for (const i of [1, 2]) m3.screens[i]!.fields = ["Título", "Formato", "Resolução", "Duração", "Status"];
  (m3.screens[1]!.actions as unknown[]) = [{ kind: "execute", label: "Gerar vídeo", target: null }];
  function open3() {
    const r = normalizeSemanticPlan(m3, P3);
    if (!r.ok) throw new Error(r.issues.join("; "));
    const html = compileSemanticApp({ brand: "Cinematix Studio", prompt: P3, plan: r.plan });
    if (!html) throw new Error("Contrato inválido");
    const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://cine.test/#s-estudio", beforeParse(w) { w.scrollTo = () => {}; w.matchMedia = () => ({ matches: false }) as MediaQueryList; } });
    const d = dom.window.document, w = dom.window;
    const form = d.querySelector<HTMLFormElement>("#s-estudio form[data-entity]");
    if (!form) throw new Error("form");
    const input = (n: string) => { const el = form.elements.namedItem(n); if (!(el instanceof w.HTMLInputElement)) throw new Error(n); return el; };
    const type = (n: string, v: string) => { const el = input(n); el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); };
    const q = (sel: string) => d.querySelector<HTMLElement>(sel);
    return { r, html, d, w, form, type, q };
  }
  it("palco vazio não repete aviso, não inventa registro e o botão do console não herda a classe da página pública", () => {
    const x = open3();
    expect(auditCompiledApp(x.html, x.r.plan, P3)).toEqual([]);
    expect(x.q("#s-estudio [data-nx-stage]")?.dataset["state"]).toBe("empty");
    expect(x.q("#s-estudio [data-nx-stage]")?.textContent).not.toContain("Nenhum registro selecionado");
    expect(x.q("#s-estudio [data-nx-stage-title]")?.textContent).toBe("Pré-visualização");
    expect(x.d.querySelectorAll("#s-estudio .nx-synth-record")).toHaveLength(0);
    expect(x.q("#s-estudio [data-nx-run]")?.classList.contains("nx-cta")).toBe(false);
    // edit/delete live inside the framed dock, never loose under it
    expect(x.q("#s-estudio .nx-stage-dock [data-nx-inspector]")).not.toBeNull();
  });
  it("prévia ao vivo mostra só o que a pessoa digitou e some ao limpar", () => {
    const x = open3();
    x.type("titulo", "Teaser Neon");
    x.q('#s-estudio [data-nx-chip][data-value="9:16"]')?.click();
    const st = x.q("#s-estudio [data-nx-stage]");
    expect(st?.dataset["state"]).toBe("draft");
    expect(st?.dataset["orient"]).toBe("tall");
    expect(x.q("#s-estudio [data-nx-stage-title]")?.textContent).toBe("Teaser Neon");
    expect(x.q("#s-estudio [data-nx-stage-live]")?.hidden).toBe(false);
    expect(x.q('#s-estudio [data-nx-hud="ratio"]')?.textContent).toBe("9:16");
    expect(x.d.querySelectorAll("#s-estudio .nx-synth-record")).toHaveLength(0);
    x.form.reset();
    return new Promise<void>((done) => setTimeout(() => {
      expect(st?.dataset["state"]).toBe("empty");
      expect(x.q("#s-estudio [data-nx-stage-title]")?.textContent).toBe("Pré-visualização");
      done();
    }, 5));
  });
  it("painel técnico e miniatura usam formato, resolução, duração e etapa reais; atividade só em etapa intermediária", () => {
    const x = open3();
    x.type("titulo", "Teaser Neon"); x.type("duracao", "00:45");
    x.q('#s-estudio [data-nx-chip][data-value="4K"]')?.click();
    x.q('#s-estudio [data-nx-chip][data-value="Na Fila"]')?.click();
    x.form.dispatchEvent(new x.w.Event("submit", { bubbles: true, cancelable: true }));
    const st = x.q("#s-estudio [data-nx-stage]");
    expect(st?.dataset["state"]).toBe("ready");
    expect(x.q('#s-estudio [data-nx-hud="res"]')?.textContent).toBe("4K");
    expect(x.q('#s-estudio [data-nx-hud="state"]')?.textContent).toBe("Na Fila");
    expect(x.q('#s-estudio [data-nx-hud="dur"]')?.textContent).toBe("00:00:45");
    expect(st?.dataset["active"]).toBe("1");
    const thumb = x.q("#s-galeria .nx-media-thumb");
    expect(thumb?.querySelector(".nx-thumb-tc")?.textContent).toBe("00:00:45");
    expect([...(thumb?.querySelectorAll(".nx-thumb-hud b") ?? [])].map((b) => b.textContent)).toEqual(["16:9", "4K"]);
    // title is the card heading, never repeated as a field row
    expect(x.d.querySelectorAll("#s-galeria .nx-synth-record dt")).toHaveLength(0);
    // the card moves the workflow (Status), not Resolução
    expect(x.q('#s-galeria [data-nx-move$=":2"]')).not.toBeNull();
    x.q('#s-galeria [data-nx-move$=":2"]')?.click();
    expect(x.q('#s-estudio [data-nx-hud="state"]')?.textContent).toBe("Concluído");
    expect(st?.dataset["active"]).toBeUndefined();
  });
});

describe("leitura do pedido para estúdio", () => {
  it("frase depois da lista de telas não vira tela", async () => {
    const { declaredScreens } = await import("./prompt-rules");
    expect(declaredScreens("Telas: Estúdio de Criação e Galeria de Vídeos. Botão Gerar vídeo no estúdio.")).toEqual(["Estúdio de Criação", "Galeria de Vídeos"]);
  });
  it("formato 16:9/9:16 nunca é tratado como etapa de fluxo", async () => {
    const { inferAnatomy } = await import("./composition");
    const f = (label: string, options: string[]) => ({ name: label.toLowerCase(), label, type: "status" as const, required: false, options });
    expect(inferAnatomy({ slug: "v", label: "V", singular: "V", fields: [{ name: "t", label: "Título", type: "text", required: true }, f("Formato", ["16:9", "9:16"]), f("Status", ["Rascunho", "Concluído"])] }).status).toBe("status");
  });
  it("cor âmbar citada no pedido vira a cor de destaque", async () => {
    const { citedAccents } = await import("../apps");
    expect(citedAccents("tema escuro com âmbar")).toEqual(["#f59e0b"]);
  });
});
