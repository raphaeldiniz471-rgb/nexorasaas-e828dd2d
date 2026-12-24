import { describe, expect, it, vi } from "vitest";
import { nativeBookingSpec, renderBookingApp } from "../booking";
import { extractDeclaredTabs, renderTabbedApp } from "../prompt-tabs";
import { actionText, applyAppSynthesis, readAppDoc, validateAppSynthesis, type AppDoc } from "./app-bridge";
import { renderModularApp } from "../app-modular";
import type { UniversalSynthesis } from "./synthesis";
const mock = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("./synthesis.server", () => ({ requestUniversalSynthesis: mock.request }));
import { composeApp } from "./app-compose.server";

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
    expect(readAppDoc('<body data-app="media">')).toBeNull();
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
    expect(doc.templates.map(t => t.id)).toEqual(["task", "water"]);
    const s = specimen(doc);
    // The runtime's rich placeholders are optional; unused controls are not rendered by this specimen.
    s.screens.forEach(sc => { const root = sc.nodes[0]!; const keep = new Set(["root", "text0", "cta"]); root.children = root.children.filter(k => keep.has(k)); sc.nodes = sc.nodes.filter(n => keep.has(n.id)); });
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
});