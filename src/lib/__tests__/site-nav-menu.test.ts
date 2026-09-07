import { describe, expect, it } from "vitest";
import { applySiteNavigation } from "../site-nav-menu";

const html = `<html><body><nav class="nx-nav"><div class="nx-wrap nx-navin"><span class="nx-logo">Blackline</span><div class="nx-links"><a href="#servicos">Serviços</a><a href="#depoimentos">Depoimentos</a><a href="#contato">Contato</a></div><a class="nx-btn" href="#contato">Agendar</a></div></nav><main><section id="servicos">s</section><section id="depoimentos">d</section><section id="contato">c</section></main></body></html>`;

describe("regra global de navegação", () => {
  const out = applySiteNavigation(html);

  it("mantém as áreas essenciais visíveis no topo", () => {
    const header = out.match(/<nav [^>]*class="nx-nav"[\s\S]*?<\/nav>/i)?.[0] ?? "";
    expect(header).toMatch(/>Serviços</);
    expect(header).toMatch(/>Depoimentos</);
    expect(header).toContain("nx-logo");
  });

  it("mantém o CTA principal acessível no header", () => {
    const header = out.match(/<nav [^>]*class="nx-nav"[\s\S]*?<\/nav>/i)?.[0] ?? "";
    expect(header).toContain('class="nx-btn"');
  });

  it("insere o botão ☰ apenas como recurso mobile", () => {
    const header = out.match(/<nav [^>]*class="nx-nav"[\s\S]*?<\/nav>/i)?.[0] ?? "";
    expect(header).toContain("data-nx-menu-toggle");
    expect(out).toContain("@media(max-width:960px)");
  });

  it("cria o painel mobile com as áreas reais da página", () => {
    expect(out).toContain('id="nx-menu"');
    expect(out).toContain('<a href="#servicos">Serviços</a>');
    expect(out).toContain('<a href="#depoimentos">Depoimentos</a>');
    expect(out).toContain('<a href="#contato">Contato</a>');
  });

  it("nunca esconde seções do conteúdo principal", () => {
    expect(out).not.toContain("data-nx-secondary-area");
    expect(out).not.toContain("data-nx-area-hidden");
    expect(out).toContain('<section id="servicos">s</section>');
  });

  it("é idempotente", () => {
    const twice = applySiteNavigation(out);
    expect((twice.match(/class="nx-menu-btn"/g) ?? []).length).toBe(1);
    expect((twice.match(/id="nx-menu-script"/g) ?? []).length).toBe(1);
  });

  it("não altera html sem header", () => {
    expect(applySiteNavigation("<main><p>oi</p></main>")).toBe("<main><p>oi</p></main>");
  });
});
