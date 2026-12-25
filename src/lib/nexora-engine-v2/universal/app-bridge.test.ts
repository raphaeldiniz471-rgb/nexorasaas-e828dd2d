import { describe, expect, it, vi } from "vitest";
import { nativeBookingSpec, renderBookingApp } from "../booking";
import { extractDeclaredTabs, renderTabbedApp } from "../prompt-tabs";
import { actionText, applyAppSynthesis, readAppDoc, validateAppSynthesis, type AppDoc } from "./app-bridge";
import { renderModularApp } from "../app-modular";
import { renderAppV2 } from "../apps";
import { fallbackBlueprint, renderBlueprintApp } from "../app-blueprint";
import { buildChameleonSpec, renderChameleonApp } from "../chameleon";
import { CARD_HOOK_JS } from "./app-cards";
import type { UniversalSynthesis } from "./synthesis";
const mock = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("./synthesis.server", () => ({ requestUniversalSynthesis: mock.request }));
import { composeApp } from "./app-compose.server";
import { editAppDesign, isAppDesignAsk } from "./app-edit";
import { appDesignMode } from "./app-edit-ask";
import { readAppSynthesis, reapplyAppSynthesis } from "./app-bridge";

const prompt = "Crie um app chamado Obsidian para agendamento. Serviços:\n- Corte - R$ 40 (30 min)\n- Barba - R$ 30 (30 min)\nProfissionais: Lia\nHorário: 8h às 20h";
const booking = renderBookingApp(nativeBookingSpec(prompt), { prompt });
const tabPrompt = "Quero um aplicativo chamado Barber Prime. Abas: Início, Serviços, Perfil\nServiços:\n- Corte R$ 40\n- Barba R$ 30";
const tabs = renderTabbedApp("Barber Prime", tabPrompt, extractDeclaredTabs(tabPrompt));
export function specimen(doc: AppDoc): UniversalSynthesis {
  return { version: "nexora.synthesis.v1", bindings: [], warnings: [], screens: doc.templates.map(t => {
    const tokens = [...new Set([t.title, ...t.tokens])];
    const nodes: UniversalSynthesis["screens"][number]["nodes"] = tokens.map((k, i) => ({ id: `text${i}`, tag: i ? "p" : "h1", text: `{{${k}}}`, styles: [], mobile: [], children: [], binding: null, block: null, target: null }));
    if (t.actions[0]) nodes.push({ id: "cta", tag: "a", text: actionText(t.actions[0]), styles: [], mobile: [], children: [], binding: null, block: null, target: `action_${t.actions[0]}` });
    return { id: t.id, root: "root", nodes: [{ id: "root", tag: "div", text: null, styles: [{ property: "display", value: "grid" }, { property: "gap", value: "12px" }, { property: "padding", value: "20px" }, { property: "background", value: "var(--nu-surface)" }], mobile: [{ property: "padding", value: "16px" }], children: nodes.map(n => n.id), binding: null, block: null, target: null }, ...nodes] };
  }) };
}
const scripts = (h: string) => h.match(/<script(?![^>]*type="application\/json")[^>]*>[\s\S]*?<\/script>/g);
describe("Bloco 4 — árvores livres com execução nativa", () => {
  it("agenda preserva dados, horários e o executor byte a byte", () => {
    const doc = readAppDoc(booking)!;
    const out = applyAppSynthesis(booking, specimen(doc))!;
    expect(out).not.toBeNull();
    expect(scripts(out)).toEqual(scripts(booking));
    expect(out.match(/id="bk-data">([\s\S]*?)<\/script>/)?.[1]).toBe(booking.match(/id="bk-data">([\s\S]*?)<\/script>/)?.[1]);
    expect(out).toContain('id="bk-tpl"');
    expect(out).toContain('id="nx-app-composition"');
    expect(out).toContain('data-act=\\"book\\"');
    expect(out).not.toContain('href=\\"#action_');
  });
  it("abas preservam catálogo, fotos e as ações reais, sem novos scripts", () => {
    const withPhoto = tabs.replace(/(<article class="c[^\"]*" data-k="item"[^>]*>)/, '$1<img src="https://example.org/corte.jpg" alt="Corte">');
    const out = applyAppSynthesis(withPhoto, specimen(readAppDoc(withPhoto)!))!;
    expect(out).not.toBeNull();
    expect(scripts(out)).toEqual(scripts(withPhoto));
    expect(out).toContain('<img src="https://example.org/corte.jpg" alt="Corte">');
    expect(out).toContain('class="c hl x-card"');
    expect(out).toMatch(/<h3[^>]*>Corte<\/h3>/);
    expect(out).toMatch(/data-act="(?:reserve|order|plan)" data-item="Corte"/);
  });
  it("recusa preço, nome ou recurso inventado e ausência de ação/campo", () => {
    const doc = readAppDoc(booking)!;
    for (const change of [
      (s: UniversalSynthesis) => { s.screens[1]!.nodes[1]!.text = "Produto inventado"; },
      (s: UniversalSynthesis) => { s.screens[1]!.nodes.find(n => n.text === "{{price}}")!.text = "R$ 999"; },
      (s: UniversalSynthesis) => { s.screens[0]!.nodes.find(n => n.target)!.target = "action_detail"; },
      (s: UniversalSynthesis) => { s.screens[0]!.nodes[0]!.styles.push({ property: "display", value: "none" }); },
      (s: UniversalSynthesis) => { s.screens[0]!.nodes[0]!.styles.push({ property: "background", value: "url(https://evil.test)" }); },
    ]) { const s = specimen(doc); change(s); expect(validateAppSynthesis(s, doc).ok).toBe(false); expect(applyAppSynthesis(booking, s)).toBeNull(); }
  });
  it("não toma loja, mídia ou SaaS como cartões migrados nem aplica duas vezes", () => {
    expect(readAppDoc('<body data-app="store">')).toBeNull();
    expect(readAppDoc('<body data-app="media">')).toBeNull(); // saved before the card hook
    expect(readAppDoc('<body data-app="saas">')).toBeNull();
    const s = specimen(readAppDoc(booking)!);
    expect(applyAppSynthesis(applyAppSynthesis(booking, s)!, s)).toBeNull();
  });
  it("cartão informativo com formulário de cargas permanece inteiro", () => {
    const form = '<article class="c ex w" data-k="info" data-d="Treino"><img src="https://example.org/treino.gif" alt="Treino"><form class="lg"><input name="c"><button>Salvar carga</button></form></article>';
    const html = tabs.replace('</body>', form + '</body>');
    const doc = readAppDoc(html)!;
    const out = applyAppSynthesis(html, specimen(doc))!;
    expect(out).not.toBeNull();
    expect(out).toContain(form);
  });
  it("rotina só pede os tipos existentes e preserva controles, estado e o executor", () => {
    const html = renderModularApp({ brand: "Minha Rotina", lead: "Organize o dia", theme: "dark", color: "#2563eb", timer: 60, flow: null, features: [{ name: "Tarefa", detail: "", k: "task" }, { name: "Água", detail: "", k: "water" }] });
    const doc = readAppDoc(html)!;
    expect(doc.templates.map(t => t.id)).toEqual(["task", "water", "chrome"]);
    const s = specimen(doc);
    // The runtime's rich placeholders are optional; unused controls are not rendered by this specimen.
    s.screens.forEach(sc => { const root = sc.nodes[0]!; const keep = sc.id === "chrome" ? new Set(sc.nodes.map(n => n.id)) : new Set(["root", "text0", "cta"]); root.children = root.children.filter(k => keep.has(k)); sc.nodes = sc.nodes.filter(n => keep.has(n.id)); });
    const out = applyAppSynthesis(html, s)!;
    expect(out).not.toBeNull();
    expect(scripts(out)).toEqual(scripts(html));
    expect(out.match(/id="m-data">([\s\S]*?)<\/script>/)?.[1]).toBe(html.match(/id="m-data">([\s\S]*?)<\/script>/)?.[1]);
    expect(out).toContain('id="nx-cards"');
    expect(out).toContain('data-act=\\"water\\"');
  });
  it("uma chamada aceita o contrato; uma falha nunca chama o desenho antigo nem repete IA", async () => {
    mock.request.mockResolvedValueOnce({ ok: true, synthesis: specimen(readAppDoc(booking)!) });
    expect((await composeApp(booking, prompt)).applied).toBe(true);
    expect(mock.request).toHaveBeenCalledTimes(1);
    mock.request.mockResolvedValueOnce({ ok: false, reason: "unavailable" });
    expect(await composeApp(booking, prompt)).toEqual({ applied: false, reason: "unavailable" });
    expect(mock.request).toHaveBeenCalledTimes(2);
  });
  const cases: Array<[string, string, string]> = [
    ["store", renderAppV2({ kind: "store", brand: "Urban", items: [{ name: "Tênis", price: "R$ 200,00", description: null }], wa: "", prompt: "loja de calçados" } as never), "product"],
    ["delivery", renderBlueprintApp(fallbackBlueprint("Aplicativo de delivery da Burger Top.\n- X-Burger R$ 20\n- X-Salada R$ 22\nTaxa de entrega R$ 5")!, { prompt: "delivery" }), "dish"],
    ["personal", renderChameleonApp(buildChameleonSpec("app de notas", "Notas")), "record"],
    ["media", renderAppV2({ kind: "media", brand: "Onda", items: [], wa: "", prompt: "App de streaming de músicas.\nFaixas:\n- Aurora" } as never), "track"],
  ];
  it.each(cases)("%s recebe o cartão livre sem trocar o executor", (kind, html, id) => {
    const doc = readAppDoc(html)!;
    expect(doc.kind).toBe(kind);
    expect(doc.templates.map(t => t.id)).toEqual([id, "chrome"]);
    const out = applyAppSynthesis(html, specimen(doc))!;
    expect(out).not.toBeNull();
    expect(scripts(out)).toEqual(scripts(html));
    expect(out.match(/id="nx-data">([\s\S]*?)<\/script>/)?.[1]).toBe(html.match(/id="nx-data">([\s\S]*?)<\/script>/)?.[1]);
    const cards = JSON.parse(out.match(/id="nx-cards">([\s\S]*?)<\/script>/)![1]!) as Record<string, string>;
    expect(cards[id]).toContain(`data-act="${doc.templates[0]!.actions[0]}"`);
    expect(applyAppSynthesis(out, specimen(doc))).toBeNull();
    const bad = specimen(doc); bad.screens[0]!.nodes[1]!.text = "R$ 1,00";
    expect(applyAppSynthesis(html, bad)).toBeNull();
  });
  it.each(cases)("%s: topo, menu e gavetas recebem só aparência segura e a edição pelo chat reaplica o contrato", (_kind, html, id) => {
    const doc = readAppDoc(html)!, s = specimen(doc), chrome = s.screens.find(x => x.id === "chrome")!;
    const part = doc.templates.find(t => t.id === "chrome")!.tokens[1]!;
    const node = chrome.nodes.find(n => n.text === `{{${part}}}`)!;
    node.styles = [{ property: "background", value: "var(--nu-surface)" }, { property: "color", value: "var(--nu-fg)" }, { property: "display", value: "block" }, { property: "width", value: "40%" }, { property: "padding", value: "90px" }, { property: "border-radius", value: "18px" }];
    const lone = chrome.nodes.find(n => n.text && n !== node && n.tag === "p"); if (lone) lone.styles = [{ property: "background", value: "var(--nu-primary)" }];
    const out = applyAppSynthesis(html, s)!;
    expect(out).not.toBeNull();
    expect(scripts(out)).toEqual(scripts(html));
    const css = out.match(/<style id="nx-app-free-style">([\s\S]*?)<\/style>/)![1]!;
    expect(css).toContain("background:var(--nu-surface);color:var(--nu-fg);border-radius:18px}");
    expect(css).not.toMatch(/width:40%|padding:90px|\{background:var\(--nu-primary\)\}/);
    // Chat: hide an optional field, refuse a required one, and keep scripts and data.
    expect(isAppDesignAsk("mude a cor para azul")).toBe(false);
    expect(appDesignMode("Redesenhe o visual")).toBe("redraw");
    expect(appDesignMode("Oculte a descrição do cartão")).toBe("local");
    expect(isAppDesignAsk("adicione o produto Bota R$ 90")).toBe(false);
    expect(editAppDesign(out, "redesenhe o visual do aplicativo")).toEqual({ kind: "redraw" });
    const optional = doc.templates[0]!.tokens.find(k => ["detail", "category", "by"].includes(k))!;
    const word = ({ detail: "descrição", category: "categoria", by: "artista" } as Record<string, string>)[optional]!;
    const hidden = editAppDesign(out, `oculte a ${word} do cartão`);
    if (hidden?.kind !== "local" || !hidden.html) throw new Error("edição local esperada");
    expect(scripts(hidden.html)).toEqual(scripts(html));
    expect(readAppSynthesis(hidden.html)!.screens.find(x => x.id === id)!.nodes.some(n => n.text === `{{${optional}}}`)).toBe(false);
    const back = editAppDesign(hidden.html, `mostre a ${word} no cartão`);
    if (back?.kind !== "local" || !back.html) throw new Error("retorno do campo esperado");
    expect(readAppSynthesis(back.html)!.screens.find(x => x.id === id)!.nodes.some(n => n.text === `{{${optional}}}`)).toBe(true);
    const req = editAppDesign(out, "remova o preço do cartão");
    if (doc.templates[0]!.required.includes("price")) expect(req).toMatchObject({ kind: "local", html: null });
    expect(reapplyAppSynthesis(html, s)).toBeNull();
  });
  it("uma moldura incompleta é recusada em vez de fingir desenho livre", () => {
    const doc = readAppDoc(booking)!, s = specimen(doc), sc = s.screens.find(x => x.id === "chrome")!;
    const n = sc.nodes.find(x => x.text === "{{nav}}")!; n.text = null;
    expect(applyAppSynthesis(booking, s)).toBeNull();
  });
  it("o encaixe só coloca valores e ações nativos no desenho", () => {
    const run = new Function("window", "document", `${CARD_HOOK_JS};return nxCard`) as (w: object, d: object) => (k: string, m: Record<string, string>, a: Record<string, string>) => string;
    const nx = run({}, { getElementById: () => ({ textContent: JSON.stringify({ product: '<h3>{{name}}</h3><p>{{ghost}}</p><button data-act="buy">{{label}}</button><button data-act="steal">x</button>' }) }) });
    expect(nx("product", { name: "Tênis", label: "Comprar" }, { buy: 'data-buy="0"' })).toBe('<h3>Tênis</h3><p></p><button data-buy="0">Comprar</button><button >x</button>');
    expect(nx("missing", {}, {})).toBe("");
  });
});