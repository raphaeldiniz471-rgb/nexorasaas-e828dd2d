import { describe, expect, it } from "vitest";
import { organizeSiteHtml, sanitizeSiteHtmlImages } from "../site-image-utils";

describe("organização final comum do site", () => {
  it("mantém uma imagem ao lado do título no hero e distribui no máximo uma imagem por área", () => {
    const images = Array.from({ length: 7 }, (_, index) => `<figure><img src="https://cdn.test/${index}.jpg" alt="ambiente ${index}"></figure>`).join("");
    const areas = Array.from({ length: 6 }, (_, index) => `<section><h2>Área profissional número ${index + 1}</h2>${index === 0 ? images : ""}</section>`).join("");
    const html = `<!doctype html><html><head></head><body><main><section class="hero"><div class="grid"><h1>Corte Nobre</h1><figure><img src="https://cdn.test/hero.jpg" alt="hero"></figure></div></section>${areas}</main></body></html>`;
    const organized = organizeSiteHtml(html);

    expect(organized).toContain('id="nexora-layout-organization-v42"');
    expect(organized.match(/<figure data-nx-hero-media="true">/g)).toHaveLength(1);
    expect(organized.match(/<figure data-nx-organized-media="true" data-nx-media-side=/g)).toHaveLength(3);
    expect(organized.match(/<img data-nx-pruned="true"/g)).toHaveLength(8);
    const firstSection = organized.match(/<section\b[^>]*>[\s\S]*?<\/section>/i)?.[0] ?? "";
    expect(firstSection).toContain('data-nx-hero-media="true"');
    expect(firstSection).toContain('data-nx-hero-image="true"');
    for (const section of organized.match(/<section\b[^>]*>[\s\S]*?<\/section>/gi) ?? []) {
      expect(section.match(/<figure data-nx-organized-media="true" data-nx-media-side=/g)?.length ?? 0).toBeLessThanOrEqual(1);
    }
    expect(organized).toContain("figure[data-nx-hero-media");
    expect(organized).toContain("main section *:has(>h2:first-child)");
  });

  it("é idempotente ao carregar uma versão já salva", () => {
    const html = "<!doctype html><html><head></head><body><main><section><h1>Marca</h1></section></main></body></html>";
    const once = sanitizeSiteHtmlImages(html);
    const twice = sanitizeSiteHtmlImages(once);

    expect(twice.match(/id="nexora-layout-organization-v42"/g)).toHaveLength(1);
  });

  it("recalcula sem duplicar imagens distribuídas", () => {
    const html = `<!doctype html><html><head></head><body><main><section><h1>Marca</h1></section>${Array.from({ length: 5 }, (_, index) => `<section><h2>Área ${index}</h2><img src="https://cdn.test/${index}.jpg" alt="área"></section>`).join("")}</main></body></html>`;
    const once = organizeSiteHtml(html);
    const twice = organizeSiteHtml(once);

    expect(twice.match(/<figure data-nx-hero-media="true">/g)).toHaveLength(1);
    expect(twice.match(/<figure data-nx-organized-media="true" data-nx-media-side=/g)).toHaveLength(3);
  });

  it("organiza o celular sem cortar imagens de depoimentos", () => {
    const html = `<!doctype html><html><head></head><body><header><nav><a href="#depoimentos">Depoimentos</a></nav></header><main><section><h1>Marca</h1><img src="https://cdn.test/hero.jpg" alt="hero"></section><section id="depoimentos"><h2>Depoimentos</h2><div class="testimonial-grid"><article><img class="avatar" src="https://cdn.test/pessoa.jpg" alt="Cliente"><p>Excelente atendimento.</p></article></div><img src="https://cdn.test/clientes.jpg" alt="Clientes"></section></main></body></html>`;
    const organized = organizeSiteHtml(html, 3);

    expect(organized).toContain('data-nx-section-kind="testimonials"');
    expect(organized).toContain('main section[data-nx-section-kind="testimonials"] figure[data-nx-organized-media="true"] img{width:100%!important;height:auto!important');
    expect(organized).toContain('object-fit:contain!important');
    expect(organized).toContain(':not(.nx-person):not(.nx-actions)');
    expect(organized).toContain('grid-template-columns:3rem minmax(0,1fr)!important');
  });
});