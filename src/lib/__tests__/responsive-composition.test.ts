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

const ABOUT_PROCESS_SITE = `<!doctype html><html><head><title>X</title></head><body><main>
<section><h1>Marca</h1><p>Uma apresentação completa do negócio, da experiência e do atendimento oferecido ao público.</p></section>
<section data-section="about"><div class="split"><div><h2>Sobre o negócio</h2><p>Uma apresentação completa.</p></div><div class="split-media"><img src="https://images.unsplash.com/photo-2?w=1200" alt="Negócio"></div></div></section>
<section data-section="process"><h2>Como funciona</h2><ol class="steps"><li><span>1</span><h3>Contato</h3><p>Conteúdo</p></li></ol></section>
</main></body></html>`;

function css(html: string) {
  return html.match(new RegExp(`<style id="${RESPONSIVE_STYLE_ID}">([\\s\\S]*?)</style>`))?.[1] ?? "";
}

function visibleHtml(html: string) {
  return html.replace(/<style\b[\s\S]*?<\/style>/gi, "");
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

  it("organiza Sobre com texto amplo e imagem à direita", () => {
    const organized = organizeSiteHtml(ABOUT_PROCESS_SITE);
    expect(organized).toContain('data-nx-section-kind="about"');
    const responsive = css(organized);
    expect(responsive).toContain('main section:is([data-nx-section-kind="about"],[data-section="about"]) :is(.split,.nx-grid2){display:grid!important;width:100%!important;max-width:none!important;grid-template-columns:minmax(0,2.15fr) minmax(16rem,.85fr)');
    expect(responsive).toContain('main section:is([data-nx-section-kind="about"],[data-section="about"]) :is(.split,.nx-grid2)>div:first-child :is(p,.lead){display:block!important;width:100%!important;max-width:none!important;font-size:clamp(1.08rem,1.35vw,1.28rem)');
    expect(responsive).toContain('main section:is([data-nx-section-kind="about"],[data-section="about"]) :is(.split-media,.nx-figure,figure,picture){grid-column:2!important');
  });

  it("as mesmas regras de Sobre valem para o HTML do caminho alternativo (.nx-grid2)", () => {
    const fallbackAbout = `<!doctype html><html><head><title>X</title></head><body><main>
    <section class="nx-hero"><h1>Marca</h1></section>
    <section data-section="about" class="nx-block nx-split"><div class="nx-wrap nx-grid2"><div><h2>Sobre</h2><p>Texto de apresentação.</p></div><figure class="nx-figure"><img src="https://images.unsplash.com/photo-9?w=1200" alt=""></figure></div></section>
    </main></body></html>`;
    const organized = organizeSiteHtml(fallbackAbout);
    expect(organized).toContain('data-nx-section-kind="about"');
    expect(css(organized)).toContain(':is(.split,.nx-grid2){display:grid!important;width:100%!important;max-width:none!important;grid-template-columns:minmax(0,2.15fr)');
  });

  it("substitui Passos pela continuação ampla de Sobre", () => {
    const organized = organizeSiteHtml(ABOUT_PROCESS_SITE);
    const visible = visibleHtml(organized);
    expect(visible).not.toContain('data-nx-section-kind="process"');
    expect(visible).not.toContain("Como funciona");
    expect(visible).not.toContain("Contato");
    const responsive = css(organized);
    expect(responsive).toContain('main>section[data-nx-section-kind="about-continuation"]>*,main>section[data-section="about-continuation"]>*{width:min(1100px,88vw)!important');
    expect(responsive).toContain('main>section[data-nx-section-kind="about-continuation"] p,main>section[data-section="about-continuation"] p{width:100%!important;max-width:82ch!important');
  });

  it("prioriza imagem editorial na área Sobre", () => {
    const organized = organizeSiteHtml(
      ABOUT_PROCESS_SITE,
      4,
      ["https://images.unsplash.com/photo-3?w=1200", "https://images.unsplash.com/photo-4?w=1200"],
    );
    const about = organized.match(/<section\b[^>]*data-nx-section-kind="about"[\s\S]*?<\/section>/i)?.[0] ?? "";
    expect(about).toContain('data-nx-organized-media="true"');
  });

  it("remove linhas divisórias entre áreas", () => {
    const organized = organizeSiteHtml(ABOUT_PROCESS_SITE);
    expect(organized).toContain("main section+section{border-top:0!important;border-bottom:0!important}");
  });

  it("organizeSiteHtml entrega a camada responsiva na versão atual", () => {
    const organized = organizeSiteHtml(SITE);
    expect(SITE_ORGANIZATION_VERSION).toBeGreaterThanOrEqual(50);
    expect(organized).toContain(RESPONSIVE_STYLE_ID);
    // desktop e mobile continuam no mesmo conteúdo, sem duplicar páginas
    expect(organized.replace(/<[^>]+>/g, "")).toContain("Título do site");
    expect((organized.match(/<h1\b/g) ?? []).length).toBe(1);
    // reorganizar de novo não acumula camadas
    const again = organizeSiteHtml(organized);
    expect((again.match(new RegExp(`<style id="${RESPONSIVE_STYLE_ID}">`, "g")) ?? []).length).toBe(1);
  });
});
