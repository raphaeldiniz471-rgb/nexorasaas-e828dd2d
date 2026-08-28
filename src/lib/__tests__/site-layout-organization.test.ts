import { describe, expect, it } from "vitest";
import { organizeSiteHtml, sanitizeSiteHtmlImages } from "../site-image-utils";

describe("organização final comum do site", () => {
  it("aplica abertura tipográfica e limita mídia editorial também no HTML da IA", () => {
    const images = Array.from({ length: 7 }, (_, index) => `<figure><img src="https://cdn.test/${index}.jpg" alt="ambiente ${index}"></figure>`).join("");
    const html = `<!doctype html><html><head></head><body><main><section class="hero"><div class="grid"><h1>Corte Nobre</h1><figure><img src="https://cdn.test/hero.jpg" alt="hero"></figure></div></section><section>${images}</section></main></body></html>`;
    const organized = organizeSiteHtml(html);

    expect(organized).toContain('id="nexora-layout-organization-v41"');
    expect(organized.match(/<img data-nx-pruned="true"/g)).toHaveLength(4);
    expect(organized).toContain("main>section:first-child img");
  });

  it("é idempotente ao carregar uma versão já salva", () => {
    const html = "<!doctype html><html><head></head><body><main><section><h1>Marca</h1></section></main></body></html>";
    const once = sanitizeSiteHtmlImages(html);
    const twice = sanitizeSiteHtmlImages(once);

    expect(twice.match(/id="nexora-layout-organization-v41"/g)).toHaveLength(1);
  });
});