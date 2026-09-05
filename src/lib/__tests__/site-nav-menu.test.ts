import { describe, expect, it } from "vitest";
import { applyHamburgerNav } from "../site-nav-menu";

const html = `<html><body><nav class="nx-nav"><div class="nx-wrap nx-navin"><span class="nx-logo">Blackline</span><div class="nx-links"><a href="#servicos">Serviços</a><a href="#depoimentos">Depoimentos</a><a href="#contato">Contato</a></div><a class="nx-btn" href="#contato">Agendar</a></div></nav><main><section id="servicos">s</section><section id="depoimentos">d</section><section id="contato">c</section></main></body></html>`;

describe("regra global de navegação", () => {
  const out = applyHamburgerNav(html);

  it("remove os links secundários do topo", () => {
    const header = out.match(/<nav [^>]*class="nx-nav"[\s\S]*?<\/nav>/i)?.[0] ?? "";
    expect(header).not.toMatch(/>Serviços</);
    expect(header).not.toMatch(/>Depoimentos</);
    expect(header).toContain("nx-logo");
  });

  it("insere o botão ☰ como último elemento do header", () => {
    const header = out.match(/<nav [^>]*class="nx-nav"[\s\S]*?<\/nav>/i)?.[0] ?? "";
    expect(header).toMatch(/data-nx-menu-toggle[\s\S]*<\/nav>$/);
  });

  it("cria o painel com as três áreas", () => {
    expect(out).toContain('id="nx-menu"');
    expect(out).toContain('<a href="#servicos">Serviços</a>');
    expect(out).toContain('<a href="#depoimentos">Depoimentos</a>');
    expect(out).toContain('<a href="#contato">Contato</a>');
  });

  it("mantém as áreas secundárias fora da apresentação principal", () => {
    expect(out).toContain('<section data-nx-secondary-area="servicos" id="servicos">');
    expect(out).toContain('<section data-nx-secondary-area="depoimentos" id="depoimentos">');
    expect(out).toContain('<section data-nx-secondary-area="contato" id="contato">');
    expect(out).toContain('body:not([data-nx-area]) main>section[data-nx-secondary-area]');
  });

  it("é idempotente", () => {
    const twice = applyHamburgerNav(out);
    expect((twice.match(/class="nx-menu-btn"/g) ?? []).length).toBe(1);
    expect((twice.match(/id="nx-menu-script"/g) ?? []).length).toBe(1);
  });

  it("não altera html sem header", () => {
    expect(applyHamburgerNav("<main><p>oi</p></main>")).toBe("<main><p>oi</p></main>");
  });
});
