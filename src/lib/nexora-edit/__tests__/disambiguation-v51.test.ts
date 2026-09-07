import { describe, expect, it } from "vitest";
import { ensureSemanticIds } from "../semantic-map.server";
import { planSemanticChanges } from "../intent-parser.server";

const HTML = ensureSemanticIds(`<!doctype html><html><body>
<section id="hero"><h1>Navalha de Ouro</h1><a class="btn" href="#a">Agendar</a></section>
<section id="servicos"><h2>Serviços</h2><a class="btn" href="#b">Agendar</a></section>
<section id="contato"><h2>Contato</h2></section>
</body></html>`);

const plan = (p: string, opts?: any, session?: any) =>
  planSemanticChanges(p, HTML, session ?? {}, opts ?? {});

describe("Desambiguação V51", () => {
  it("pergunta quando existem dois botões possíveis", () => {
    const p = plan('Troque o botão Agendar para "Reservar agora"')!;
    expect(p.changes.length).toBe(0);
    expect(p.questions.length).toBe(1);
    const q = p.questions[0]!;
    expect(q.options.length).toBeGreaterThanOrEqual(3);
    expect(q.options.some((o) => o.id === "__other__")).toBe(true);
    expect(q.options.every((o) => !/data-nx|component_/.test(o.label))).toBe(true);
  });

  it("não pergunta quando o pedido é global", () => {
    const p = plan("Deixe todos os botões dourados")!;
    expect(p.questions.length).toBe(0);
    expect(p.changes.length).toBe(1);
  });

  it("não pergunta quando o pedido cita a seção", () => {
    const p = plan("Deixe o botão da seção de serviços dourado")!;
    expect(p.questions.length).toBe(0);
    expect(p.changes[0]!.affected_scope).not.toBe("global");
  });

  it("executa o que está claro e pergunta só o ambíguo", () => {
    const p = plan('Mude o título para "Seu estilo começa aqui"; troque o botão Agendar para "Reservar"')!;
    expect(p.changes.length).toBe(1);
    expect(p.questions.length).toBe(1);
  });

  it("aplica nos dois alvos quando o usuário responde", () => {
    const first = plan('Troque o botão Agendar para "Reservar agora"')!;
    const ids = first.questions[0]!.options.filter((o) => !o.id.startsWith("__")).map((o) => o.id);
    const second = plan('Troque o botão Agendar para "Reservar agora"', {
      resolutions: { [first.questions[0]!.clause]: ids },
    })!;
    expect(second.questions.length).toBe(0);
    expect(second.changes.length).toBe(2);
  });

  it("aceita a resolução mesmo com diferenças de caixa e espaços", () => {
    const first = plan('Troque o botão Agendar para "Reservar agora"')!;
    const id = first.questions[0]!.options[0]!.id;
    const second = plan('  TROQUE   O BOTÃO AGENDAR PARA "Reservar agora"  ', {
      resolutions: { [first.questions[0]!.clause]: [id] },
    })!;
    expect(second.questions.length).toBe(0);
    expect(second.changes).toHaveLength(1);
  });

  it("não remove silenciosamente um título ambíguo", () => {
    const p = plan("remova o título")!;
    expect(p.changes).toHaveLength(0);
    expect(p.questions).toHaveLength(1);
  });

  it("respeita o elemento selecionado no editor", () => {
    const first = plan('Troque o botão Agendar para "Reservar agora"')!;
    const id = first.questions[0]!.options[0]!.id;
    const p = plan("Deixe esse botão dourado", { selectedElementId: id })!;
    expect(p.questions.length).toBe(0);
    expect(p.changes.length).toBe(1);
  });
});
