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
