import { describe, expect, it } from "vitest";
import {
  applyOps,
  extractPlanJson,
  planDeterministic,
  SiteEditError,
  validateStructure,
} from "./site-chat-edit.server";

const HTML = `<!DOCTYPE html><html><head><style>h1{color:#111111}</style></head><body>
<header><a href="#">Início</a></header>
<section id="hero"><h1>Barbearia Style</h1><p>Corte com estilo</p><button style="background:#ff0000">Agendar</button></section>
<section id="sobre"><h2>Sobre</h2><p>Somos os melhores da cidade e temos muitos anos de experiência atendendo clientes exigentes.</p></section>
<footer><p>© 2026</p></footer>
</body></html>`;

describe("site chat edit engine", () => {
  it("troca apenas o texto pedido", () => {
    const r = applyOps(HTML, [{ op: "replace_text", find: "Barbearia Style", replace: "Barbearia Diniz" }]);
    expect(r.applied).toBe(1);
    expect(r.html).toContain("Barbearia Diniz");
    expect(r.html).toContain("Corte com estilo");
    expect(() => validateStructure(HTML, r.html, [])).not.toThrow();
  });

  it("rejeita busca inexistente sem alterar o HTML", () => {
    const r = applyOps(HTML, [{ op: "replace_text", find: "Pizzaria", replace: "X" }]);
    expect(r.applied).toBe(0);
    expect(r.html).toBe(HTML);
  });

  it("bloqueia injeção de script na substituição", () => {
    const r = applyOps(HTML, [
      { op: "replace_html", find: "<h1>Barbearia Style</h1>", replace: "<h1 onclick=\"x\">Hack</h1>" },
    ]);
    expect(r.applied).toBe(0);
  });

  it("aplica cor determinística sem IA", () => {
    const ops = planDeterministic("muda a cor do título para vermelho");
    expect(ops).not.toBeNull();
    const r = applyOps(HTML, ops!);
    expect(r.applied).toBe(1);
    expect(r.html).toContain("#ef4444");
    expect(r.html).toContain("data-nx-chat-edit");
  });

  it("substitui cor existente", () => {
    const r = applyOps(HTML, [{ op: "replace_color", from: "#ff0000", to: "#00aa00" }]);
    expect(r.applied).toBe(1);
    expect(r.html).toContain("#00aa00");
  });

  it("remove bloco quando pedido", () => {
    const r = applyOps(HTML, [{ op: "remove_block", find: "Sobre" }]);
    expect(r.applied).toBe(1);
    expect(r.html).not.toContain("Somos os melhores");
    expect(r.html).toContain("Barbearia Style");
  });

  it("blinda contra remoção estrutural não pedida", () => {
    const broken = HTML.replace(/<section id="sobre">[\s\S]*?<\/section>/, "");
    expect(() => validateStructure(HTML, broken, [])).toThrow(SiteEditError);
  });

  it("blinda contra perda do body", () => {
    expect(() => validateStructure(HTML, HTML.replace("</body>", ""), [])).toThrow(SiteEditError);
  });

  it("interpreta plano JSON com cercas de código", () => {
    const ops = extractPlanJson('```json\n{"summary":"ok","operations":[{"op":"replace_text","find":"a","replace":"b"}]}\n```');
    expect(ops).toHaveLength(1);
  });

  it("falha quando o plano não tem operações válidas", () => {
    expect(() => extractPlanJson('{"summary":"x","operations":[{"op":"drop_database"}]}')).toThrow(SiteEditError);
  });
});
