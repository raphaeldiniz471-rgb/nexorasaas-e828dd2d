import { describe, it, expect } from "vitest";
import { buildSemanticMap, ensureSemanticIds } from "../semantic-map.server";
import { planSemanticChanges, splitClauses } from "../intent-parser.server";
import { compileChanges } from "../change-engine.server";
import { applyOps } from "../../site-chat-edit.server";

const HTML = `<!doctype html><html><head><title>Navalha de Ouro</title></head><body>
<header class="nav"><a class="btn" href="#agendar">Agendar</a></header>
<section id="hero" class="hero"><h1>Seu estilo começa aqui</h1><p>Barbearia premium no centro.</p><a class="btn" href="#agendar">Agendar horário</a><img src="a.jpg" alt="corte"></section>
<section id="servicos" class="services"><h2>Serviços</h2><div class="card"><h3>Corte</h3><p>R$ 60</p><a class="btn" href="#">Agendar</a></div><div class="card"><h3>Barba</h3><p>R$ 40</p></div></section>
<section id="contato" class="contact"><h2>Contato</h2><p>(11) 99999-0000</p></section>
<footer><p>© Navalha de Ouro</p></footer>
</body></html>`;

const plan = (prompt: string, session = {}) => planSemanticChanges(prompt, HTML, session);

describe("Mapa semântico", () => {
  it("dá identidade persistente e idempotente às seções", () => {
    const once = ensureSemanticIds(HTML);
    expect(ensureSemanticIds(once)).toBe(once);
    const map = buildSemanticMap(HTML);
    expect(map.sections.length).toBe(5);
    expect(map.sections.map((s) => s.role)).toContain("hero");
    expect(map.sections.map((s) => s.role)).toContain("services");
    expect(map.sections.map((s) => s.role)).toContain("footer");
  });

  it("classifica elementos por papel", () => {
    const map = buildSemanticMap(HTML);
    const hero = map.sections.find((s) => s.role === "hero")!;
    expect(hero.elements.some((e) => e.role === "title")).toBe(true);
    expect(hero.elements.some((e) => e.role === "button")).toBe(true);
    expect(hero.elements.some((e) => e.role === "image")).toBe(true);
  });
});

describe("Escopo preciso", () => {
  it("aplica global quando o pedido é global", () => {
    const p = plan("Deixe todos os botões dourados.")!;
    expect(p.changes[0]!.affected_scope).toBe("global");
  });

  it("aplica local quando o pedido cita a seção", () => {
    const p = plan("Deixe o botão da seção principal dourado.")!;
    expect(p.changes[0]!.affected_scope).toBe("element");
    expect(p.changes[0]!.target.selector).toMatch(/data-nx-id/);
  });
});

describe("Operações", () => {
  it("troca o texto do título sem IDs técnicos", () => {
    const p = plan('Mude o título para "Estilo que fica"')!;
    expect(p.changes[0]!.op).toBe("SET_TEXT");
    expect(p.changes[0]!.old_value).toContain("Seu estilo");
    const c = compileChanges(p.map.html, p.changes);
    const out = applyOps(c.html, c.ops);
    expect(out.html).toContain("Estilo que fica");
  });

  it("troca o fundo da primeira seção para preto", () => {
    const p = plan("Troque o fundo da primeira seção para preto.")!;
    expect(p.changes[0]!.op).toBe("SET_BACKGROUND");
    const c = compileChanges(p.map.html, p.changes);
    expect(applyOps(c.html, c.ops).applied).toBe(1);
  });

  it("remove seção citada", () => {
    const p = plan("Remova a seção de contato.")!;
    expect(p.changes[0]!.op).toBe("REMOVE_SECTION");
  });

  it("adiciona seção de depoimentos", () => {
    const p = plan("Adicione uma seção de depoimentos.")!;
    expect(p.changes[0]!.op).toBe("ADD_SECTION");
    expect(p.changes[0]!.meta!["kind"]).toBe("depoimentos");
  });
});

describe("Comandos compostos e contexto", () => {
  it("separa múltiplas intenções em uma mensagem", () => {
    expect(splitClauses("Deixe os botões dourados e centralize os títulos").length).toBe(2);
    const p = plan("Deixe os botões dourados e centralize os títulos")!;
    expect(p.changes.length).toBe(2);
    expect(p.label).toContain("combinada");
  });

  it("resolve 'essa seção' com o contexto da edição anterior", () => {
    const first = plan("Troque o fundo da seção de serviços para preto.")!;
    expect(first.session.lastSectionId).toBeTruthy();
    const second = planSemanticChanges("Centralize os textos dessa seção.", HTML, first.session)!;
    expect(second.changes[0]!.target.id).toBe(first.session.lastSectionId);
  });
});
