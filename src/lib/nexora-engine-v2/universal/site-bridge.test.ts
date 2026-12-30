import { describe, expect, it } from "vitest";
import { readFreeSite } from "../site/free";
import { auditFreeSite, renderFreeSite } from "../site/free-render";
import { editSite } from "../site/site-editor";
import { applySiteSynthesis, readSiteDoc, savedSiteComposition, SITE_HOME, validateSiteSynthesis } from "./site-bridge";
import type { UniversalSynthesis } from "./synthesis";
const prompt = "Crie um site para Movimento.\nTítulo: Movimento no seu ritmo\nSobre: Fisioterapia para adultos\nServiços: Pilates; RPG\nContato: Fale conosco";
function fixture() {
  const spec = readFreeSite(prompt)!;
  const html = renderFreeSite(spec, { brand: "Movimento", contact: { whatsapp: "5531998887766" } });
  const doc = readSiteDoc(html)!;
  const node = (id: string, tag: "div" | "h1" | "a", text: string | null, target: string | null = null) => ({ id, tag, text, styles: [], mobile: [], children: [] as string[], binding: null, block: null, target });
  const nodes: UniversalSynthesis["screens"][number]["nodes"] = [node("root", "div", null), node("title", "h1", doc.title), node("cta", "a", "Chamar no WhatsApp", doc.actions[0]!.key), ...doc.sections.map((s, i) => ({ ...node(`slot_${i}`, "div", null), slot: s.key }))];
  nodes[0]!.children = nodes.slice(1).map(n => n.id);
  const composition: UniversalSynthesis = { version: "nexora.synthesis.v1", warnings: [], bindings: [], screens: [{ id: SITE_HOME, root: "root", nodes }] };
  return { html, doc, composition };
}
describe("Sites compostos sobre ações nativas", () => {
  it("preserva contatos, seções e dados sem segundo executor", () => {
    const f = fixture(), out = applySiteSynthesis(f.html, f.composition)!;
    expect(out).toBeTruthy(); expect(auditFreeSite(out)).toEqual([]);
    for (const s of f.doc.sections) expect(out).toContain(s.html);
    expect(out).toContain('rel="noopener noreferrer"');
    expect(savedSiteComposition(out)).toEqual(f.composition);
  });
  it("recusa remoção de contato funcional e título do dono", () => {
    const f = fixture(), c = structuredClone(f.composition);
    const removed = c.screens[0]!.nodes.pop()!;
    c.screens[0]!.nodes[0]!.children = c.screens[0]!.nodes[0]!.children.filter(id => id !== removed.id);
    expect(validateSiteSynthesis(c, f.doc).ok).toBe(false);
    c.screens[0]!.nodes[1]!.text = "Título inventado";
    expect(applySiteSynthesis(f.html, c)).toBeNull();
  });
  it("recusa título ou texto de apoio reescritos após a leitura", () => {
    const f = fixture();
    const withLead = f.html.replace(`<h1>${f.doc.title}</h1>`, `<h1>${f.doc.title}</h1><p>Copy validada para o visitante</p>`);
    expect(applySiteSynthesis(withLead, f.composition)).toBeNull();
    const good = structuredClone(f.composition);
    good.screens[0]!.nodes.push({ id: "lead", tag: "p", text: "Copy validada para o visitante", styles: [], mobile: [], children: [], binding: null, block: null, target: null });
    good.screens[0]!.nodes[0]!.children.push("lead");
    expect(applySiteSynthesis(withLead, good)).not.toBeNull();
    good.screens[0]!.nodes[1]!.text = "Outra redação";
    expect(applySiteSynthesis(withLead, good)).toBeNull();
  });
  it("edição de cor e de título preserva a composição", () => {
    const f = fixture(), html = applySiteSynthesis(f.html, f.composition)!;
    const color = editSite(html, "Mude a cor para azul", () => "#2563eb");
    expect(color.changes.length).toBeGreaterThan(0); expect(savedSiteComposition(color.html)).toEqual(f.composition);
    const title = editSite(color.html, "Mude o título para Movimento com cuidado", () => null);
    expect(title.changes.length).toBeGreaterThan(0); expect(title.html).toContain("Movimento com cuidado");
    expect(savedSiteComposition(title.html)).not.toBeNull();
  });


});

describe("Leitura de documentos universais", () => {
  const universal = (access: "public" | "authenticated" = "public") => `<!doctype html><html><body class="nx-universal"><header class="nu-header"><strong>Aura Prime</strong></header><main id="screen_inicio"><section class="nu-hero"><div><h1>Aura Prime Imóveis</h1><p class="nu-lead">Imóveis com atendimento consultivo</p><a class="nu-cta" href="https://example.com">Conheça</a></div></section><div class="nu-layout"><section class="nu-block" data-nx-block="presentation" aria-labelledby="block_inicio_presentation"><h2 id="block_inicio_presentation">Sobre a empresa</h2><p>Atendimento consultivo.</p></section><section class="nu-block" data-nx-block="booking" aria-labelledby="block_inicio_booking"><h2 id="block_inicio_booking">Agendamento</h2><a href="https://example.com/agenda">Agendar</a></section></div></main><script type="application/json" id="nx-data">{"screen":{"id":"inicio","path":"/","access":"${access}"}}</script></body></html>`;
  it("lê seções nativas mesmo quando a composição as envolve em divs de layout", () => {
    const doc = readSiteDoc(universal());
    expect(doc).not.toBeNull();
    expect(doc?.brand).toBe("Aura Prime");
    expect(doc?.title).toBe("Aura Prime Imóveis");
    expect(doc?.sections.map(section => section.title)).toEqual(["Sobre a empresa", "Agendamento"]);
  });
  it("recusa páginas universais privadas ou com manifesto inválido", () => {
    expect(readSiteDoc(universal("authenticated"))).toBeNull();
    expect(readSiteDoc(universal().replace('"access":"public"', '"access":'))).toBeNull();
  });
});
