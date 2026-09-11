import { describe, it, expect } from "vitest";
import {
  applyResponsiveComposition,
  RESPONSIVE_STYLE_ID,
} from "@/lib/site-responsive-composition";
import { organizeSiteHtml, SITE_ORGANIZATION_VERSION } from "@/lib/site-image-utils";

const SITE = `<!doctype html><html><head><title>X</title></head><body>
<header><nav class="nx-primary-nav"><a href="#s">Serviços</a></nav></header>
<main>
<section><h1>Título do site</h1><p>Descrição</p><a class="btn" href="#c">Agendar</a><img src="https://images.unsplash.com/photo-1?w=2400" alt=""></section>
<section data-nx-section-kind="services"><h2>Serviços</h2><div class="nx-cards"><article>A</article><article>B</article></div></section>
</main></body></html>`;

function css(html: string) {
  return html.match(new RegExp(`<style id="${RESPONSIVE_STYLE_ID}">([\\s\\S]*?)</style>`))?.[1] ?? "";
}

describe("Responsive Composition Layer", () => {
  const out = applyResponsiveComposition(SITE);
  const layer = css(out);

  it("injeta a camada responsiva e o viewport", () => {
    expect(layer.length).toBeGreaterThan(200);
    expect(out).toContain('name="viewport"');
  });

  it("é idempotente: reaplicar não duplica a camada", () => {
    const twice = applyResponsiveComposition(out);
    expect(twice.split(RESPONSIVE_STYLE_ID).length - 1).toBe(2); // id no <style> + fim da tag não conta
    expect((twice.match(new RegExp(`<style id="${RESPONSIVE_STYLE_ID}">`, "g")) ?? []).length).toBe(1);
  });

  it("desktop tem composição própria de tela larga", () => {
    expect(layer).toContain("@media(min-width:1025px)");
    expect(layer).toMatch(/@media\(min-width:1025px\)[\s\S]*repeat\(3,minmax\(0,1fr\)\)/);
  });

  it("tablet recompõe em 2 colunas", () => {
    expect(layer).toContain("@media(min-width:641px) and (max-width:1024px)");
    expect(layer).toMatch(/max-width:1024px\)[\s\S]*repeat\(2,minmax\(0,1fr\)\)/);
  });

  it("mobile reordena o hero em vez de comprimir o desktop", () => {
    const mobile = layer.slice(layer.indexOf("@media(max-width:640px)"));
    expect(mobile).toContain("flex-direction:column");
    expect(mobile).toContain('figure[data-nx-hero-media="true"]{order:4}');
    expect(mobile).toContain("main>section:first-child>*:not(figure)");
  });

  it("mobile adapta grids, tipografia, toque e imagens", () => {
    const mobile = layer.slice(layer.indexOf("@media(max-width:640px)"));
    expect(mobile).toContain("grid-template-columns:minmax(0,1fr)!important");
    expect(mobile).toMatch(/gallery"\] \.nx-gallery,[\s\S]*repeat\(2,minmax\(0,1fr\)\)/);
    expect(mobile).toContain("min-height:48px!important");
    expect(mobile).toContain("object-fit:cover!important");
    expect(mobile).toContain(".nx-menu-btn{display:inline-flex!important}");
  });

  it("bloqueia overflow horizontal e largura fixa em px", () => {
    expect(layer).toContain("overflow-x:hidden");
    expect(layer).toContain('main [style*="width:"][style*="px"]{max-width:100%!important}');
  });

  it("organizeSiteHtml entrega a camada responsiva na versão atual", () => {
    const organized = organizeSiteHtml(SITE);
    expect(SITE_ORGANIZATION_VERSION).toBeGreaterThanOrEqual(50);
    expect(organized).toContain(RESPONSIVE_STYLE_ID);
    // desktop e mobile continuam no mesmo conteúdo, sem duplicar páginas
    expect(organized).toContain("Título do site");
    expect((organized.match(/<h1\b/g) ?? []).length).toBe(1);
    // reorganizar de novo não acumula camadas
    const again = organizeSiteHtml(organized);
    expect((again.match(new RegExp(`<style id="${RESPONSIVE_STYLE_ID}">`, "g")) ?? []).length).toBe(1);
  });
});
