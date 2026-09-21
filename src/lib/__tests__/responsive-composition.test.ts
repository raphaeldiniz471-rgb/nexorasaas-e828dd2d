import { describe, it, expect } from "vitest";
import {
  applyResponsiveComposition,
  auditVisualOrganization,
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
    expect(layer).toContain('main>section[data-nx-layout^="media-"]{display:grid!important;grid-template-columns:minmax(20rem,.9fr) minmax(0,1.1fr)');
    expect(layer).toContain('data-nx-layout="media-left"');
    expect(layer).toContain('data-nx-layout="media-right"');
    expect(layer).toContain('figure[data-nx-hero-media="true"]){grid-column:2!important');
  });

  it("tablet recompõe em 2 colunas", () => {
    expect(layer).toContain("@media(min-width:641px) and (max-width:1024px)");
    expect(layer).toMatch(/max-width:1024px\)[\s\S]*repeat\(2,minmax\(0,1fr\)\)/);
  });

  it("mobile reordena o hero em vez de comprimir o desktop", () => {
    const mobile = layer.slice(layer.indexOf("@media(max-width:640px)"));
    expect(mobile).toContain("flex-direction:column");
    expect(mobile).toContain('figure[data-nx-hero-media="true"]),main>section[data-nx-layout^="media-"]');
    expect(mobile).toContain('order:2!important');
    expect(mobile).toContain('main>section[data-nx-layout="hero-split"]');
  });

  it("mobile adapta grids, tipografia, toque e imagens", () => {
    const mobile = layer.slice(layer.indexOf("@media(max-width:640px)"));
    expect(mobile).toContain("grid-template-columns:minmax(0,1fr)!important");
    expect(mobile).toMatch(/gallery"\] :is\([\s\S]*repeat\(2,minmax\(0,1fr\)\)/);
    expect(mobile).toContain("min-height:48px!important");
    expect(mobile).toContain("object-fit:cover!important");
  });

  it("bloqueia overflow horizontal e largura fixa em px", () => {
    expect(layer).toContain("overflow-x:hidden");
    expect(layer).toContain("main *{min-width:0;box-sizing:border-box}");
  });

  it("organiza Sobre com texto amplo e imagem à direita", () => {
    const organized = organizeSiteHtml(ABOUT_PROCESS_SITE);
    expect(organized).toContain('data-nx-section-kind="about"');
    const responsive = css(organized);
    expect(organized).toMatch(/data-nx-layout="media-(?:left|right)"/);
    expect(responsive).toContain('grid-template-columns:minmax(20rem,.9fr) minmax(0,1.1fr)');
    expect(responsive).toContain('--nx-reading:66ch');
    expect(responsive).toContain('max-width:34rem!important');
  });

  it("as mesmas regras de Sobre valem para o HTML do caminho alternativo (.nx-grid2)", () => {
    const fallbackAbout = `<!doctype html><html><head><title>X</title></head><body><main>
    <section class="nx-hero"><h1>Marca</h1></section>
    <section data-section="about" class="nx-block nx-split"><div class="nx-wrap nx-grid2"><div><h2>Sobre</h2><p>Texto de apresentação.</p></div><figure class="nx-figure"><img src="https://images.unsplash.com/photo-9?w=1200" alt=""></figure></div></section>
    </main></body></html>`;
    const organized = organizeSiteHtml(fallbackAbout);
    expect(organized).toContain('data-nx-section-kind="about"');
    expect(organized).toMatch(/data-nx-layout="media-(?:left|right)"/);
    expect(css(organized)).toContain('grid-template-columns:minmax(20rem,.9fr) minmax(0,1.1fr)');
  });

  it("mantém a sequência narrativa em um trilho confortável", () => {
    const organized = organizeSiteHtml(ABOUT_PROCESS_SITE);
    const visible = visibleHtml(organized);
    expect(visible).toContain('data-nx-section-kind="process"');
    const responsive = css(organized);
    expect(responsive).toContain('main>section[data-nx-layout="text"]>.wrap');
    expect(responsive).toContain('max-width:56rem!important');
  });

  it("prioriza imagem editorial na área Sobre", () => {
    const organized = organizeSiteHtml(
      ABOUT_PROCESS_SITE,
      4,
      ["https://images.unsplash.com/photo-3?w=1200", "https://images.unsplash.com/photo-4?w=1200"],
    );
    const about = organized.match(/<section\b[^>]*data-nx-section-kind="about"[\s\S]*?<\/section>/i)?.[0] ?? "";
    expect(about).toContain('data-nx-flow="media"');
    expect(about).toContain("photo-2");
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

  it("classifica o conteúdo real e aprova a organização visual final", () => {
    const organized = organizeSiteHtml(ABOUT_PROCESS_SITE);
    expect(organized).toContain('data-nx-flow="hero"');
    expect(organized).toContain('data-nx-flow="media"');
    expect(auditVisualOrganization(organized)).toEqual({ ok: true, score: 100, issues: [] });
  });

  it("reprova excesso de imagens e três composições idênticas seguidas", () => {
    const excessive = applyResponsiveComposition(`<!doctype html><html><head></head><body><main>
      <section><h1>Marca</h1></section>
      ${Array.from({ length: 6 }, (_, i) => `<section><h2>Área ${i}</h2><img src="https://cdn.test/${i}.jpg" alt="Área ${i}"></section>`).join("")}
    </main></body></html>`).replace(/data-nx-layout="media-(?:left|right)"/g, 'data-nx-layout="media-right"');
    const audit = auditVisualOrganization(excessive);
    expect(audit.ok).toBe(false);
    expect(audit.issues).toContain("limite de cinco imagens editoriais excedido");
    expect(audit.issues).toContain("composição repetida por mais de duas seções");
  });
});
