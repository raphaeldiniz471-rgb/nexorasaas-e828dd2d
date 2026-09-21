import { describe, expect, it } from "vitest";
import { organizeSiteHtml, sanitizeSiteHtmlImages, SITE_ORGANIZATION_VERSION } from "../site-image-utils";

describe("organização final comum do site", () => {
  it("limita imagens editoriais e classifica cada área pelo conteúdo real", () => {
    const images = Array.from({ length: 7 }, (_, index) => `<figure><img src="https://cdn.test/${index}.jpg" alt="ambiente ${index}"></figure>`).join("");
    const areas = Array.from({ length: 6 }, (_, index) => `<section><h2>Área profissional número ${index + 1}</h2><p>Conteúdo real desta área com informação suficiente para existir no site.</p>${index === 0 ? images : ""}</section>`).join("");
    const html = `<!doctype html><html><head></head><body><main><section class="hero"><div class="grid"><h1>Corte Nobre</h1><figure><img src="https://cdn.test/hero.jpg" alt="hero"></figure></div></section>${areas}</main></body></html>`;
    const organized = organizeSiteHtml(html);

    expect(organized).toContain(`id="nexora-layout-organization-v${SITE_ORGANIZATION_VERSION}"`);
    const visible = organized.replace(/<style\b[\s\S]*?<\/style>/gi, "");
    expect(visible.match(/<img\b(?![^>]*data-nx-pruned=["']true["'])[^>]*https:\/\/cdn\.test\//g)).toHaveLength(5);
    const firstSection = organized.match(/<section\b[^>]*>[\s\S]*?<\/section>/i)?.[0] ?? "";
    expect(firstSection).toContain('data-nx-flow="hero"');
    for (const section of organized.match(/<section\b[^>]*>[\s\S]*?<\/section>/gi) ?? []) {
      expect(section.match(/<figure data-nx-organized-media="true" data-nx-media-side=/g)?.length ?? 0).toBeLessThanOrEqual(1);
    }
    expect(organized).toContain('--nx-reading:66ch');
    expect(organized).toContain('data-nx-flow="media"');
  });

  it("é idempotente ao carregar uma versão já salva", () => {
    const html = "<!doctype html><html><head></head><body><main><section><h1>Marca</h1></section></main></body></html>";
    const once = sanitizeSiteHtmlImages(html);
    const twice = sanitizeSiteHtmlImages(once);

    expect(twice.match(new RegExp(`id="nexora-layout-organization-v${SITE_ORGANIZATION_VERSION}"`, "g"))).toHaveLength(1);
  });

  it("substitui a organização persistida antiga pela versão atual", () => {
    const html = '<!doctype html><html><head><style id="nexora-layout-organization-v42">.old{width:50%}</style></head><body><main><section><h1>Marca</h1></section></main></body></html>';
    const organized = organizeSiteHtml(html);

    expect(organized).not.toContain('id="nexora-layout-organization-v42"');
    expect(organized).not.toContain(".old{width:50%}");
    expect(organized.match(new RegExp(`id="nexora-layout-organization-v${SITE_ORGANIZATION_VERSION}"`, "g"))).toHaveLength(1);
  });

  it("recalcula sem duplicar imagens existentes", () => {
    const html = `<!doctype html><html><head></head><body><main><section><h1>Marca</h1></section>${Array.from({ length: 5 }, (_, index) => `<section><h2>Área ${index}</h2><img src="https://cdn.test/${index}.jpg" alt="área"></section>`).join("")}</main></body></html>`;
    const once = organizeSiteHtml(html);
    const twice = organizeSiteHtml(once);
    const visible = twice.replace(/<style\b[\s\S]*?<\/style>/gi, "");

    expect(twice.match(/https:\/\/cdn\.test\//g)).toHaveLength(5);
    expect(visible.match(/data-nx-flow=/g)).toHaveLength(6);
  });

  it("prioriza texto/imagem, imagem/texto e mantém variações semânticas", () => {
    const html = `<!doctype html><html><head></head><body><main>
    <section><h1>Marca</h1></section>
    <section data-section="about"><h2>Apresentação</h2><p>Texto completo.</p><img src="https://cdn.test/one.jpg" alt="apresentação"></section>
    <section><h2>Demonstração</h2><p>Texto completo.</p><img src="https://cdn.test/two.jpg" alt="demonstração"></section>
    <section data-section="benefits"><h2>Benefícios</h2><div><article>A</article><article>B</article></div></section>
    <section data-section="faq"><h2>Perguntas frequentes</h2><details><summary>Dúvida?</summary><p>Resposta.</p></details></section>
    </main></body></html>`;
    const organized = organizeSiteHtml(html);
    const visible = organized.replace(/<style\b[\s\S]*?<\/style>/gi, "");
    const layouts = [...visible.matchAll(/data-nx-layout=["']([^"']+)["']/g)].map((match) => match[1]);

    expect(layouts).toEqual(["hero-overlay", "media-right", "media-left", "cards", "cards"]);
  });

  it("remove valores duplicados quando os serviços já exibem preço", () => {
    const html = `<!doctype html><html><head></head><body><main>
      <section><h1>Marca</h1></section>
      <section id="servicos"><h2>Serviços e valores</h2><div><article>Corte <strong>R$ 40</strong></article><article>Barba <strong>R$ 35</strong></article></div></section>
      <section id="planos"><h2>Valores</h2><article>Corte R$ 40</article><article>Barba R$ 35</article></section>
    </main></body></html>`;
    const organized = organizeSiteHtml(html);

    expect(organized).toContain('data-nx-section-kind="services"');
    expect(organized).not.toContain('id="planos"');
  });

  it("organiza imagem direta da seção como mídia alternada", () => {
    const html = `<!doctype html><html><head></head><body><main>
      <section><h1>Marca</h1></section>
      <section><h2>Sobre</h2><p>Texto sobre o negócio.</p><img src="https://cdn.test/sobre.jpg" alt="sobre"></section>
    </main></body></html>`;
    const organized = organizeSiteHtml(html);

    expect(organized).toContain('data-nx-layout="media-right"');
    expect(organized).toContain('main>section[data-nx-layout="media-right"] :is(figure,picture,.split-media,.hero-media,>img)');
  });

  it("empilha toda mídia editorial na largura útil do celular sem reservar coluna vazia", () => {
    const html = `<!doctype html><html><head></head><body><main><section><h1>Marca</h1><img src="https://cdn.test/hero.jpg" alt="hero"></section><section><h2>Serviços</h2><div class="cards"><article>Serviço completo</article></div><img src="https://cdn.test/service.jpg" alt="serviço"></section></main></body></html>`;
    const organized = organizeSiteHtml(html);

    expect(organized).toContain("@media(max-width:860px)");
    expect(organized).toContain('main section,main section [class*="grid"],main section [style*="grid-template-columns"]{grid-template-columns:minmax(0,1fr)!important}');
    expect(organized).toContain('main section:has(figure[data-nx-organized-media="true"]:not(.img-fallback)){grid-template-columns:minmax(0,1fr)!important}');
    expect(organized).toContain('figure[data-nx-organized-media="true"][data-nx-media-side="right"]{grid-column:1!important;grid-row:auto!important');
  });

  it("não mantém a grade dividida quando uma imagem falha", () => {
    const html = `<!doctype html><html><head></head><body><main><section><h1>Marca</h1><img src="https://cdn.test/hero.jpg" alt="hero"></section><section><h2>Processo</h2><p>Etapas claras.</p><img src="https://cdn.test/process.jpg" alt="processo"></section></main></body></html>`;
    const organized = organizeSiteHtml(html);

    expect(organized).toContain('figure[data-nx-organized-media="true"]:not(.img-fallback):not([data-nx-media-side="below"])');
    expect(organized).not.toContain('section:has(figure[data-nx-organized-media="true"]:not([data-nx-media-side="below"]))');
  });

  it("usa toda a largura no celular e deixa a primeira imagem de borda a borda", () => {
    const html = `<!doctype html><html><head></head><body><main><section><h1>Marca</h1><img src="https://cdn.test/hero.jpg" alt="hero"></section><section><h2>Dúvidas</h2><div class="faq-grid"><details><summary>Quanto custa?</summary></details></div></section></main></body></html>`;
    const organized = organizeSiteHtml(html);

    expect(organized).toContain('main>section [class*="faq"]>*');
    expect(organized).toContain('main>section details{width:100%!important;max-width:100%!important;min-width:0!important}');
    expect(organized).toContain('main>section:first-child figure[data-nx-hero-media="true"]{width:calc(100% + 2.5rem)!important');
    expect(organized).toContain('margin-inline:-1.25rem!important');
    expect(organized).toContain('aspect-ratio:16/10!important');
  });

  it("expande serviços, perguntas, localização e mídia inferior no celular", () => {
    const html = `<!doctype html><html><head></head><body><main><section><h1>Marca</h1><img src="https://cdn.test/hero.jpg" alt="hero"></section><section id="servicos"><h2>Serviços</h2><div><article>Serviço 1</article><article>Serviço 2</article></div></section><section id="faq"><h2>Perguntas frequentes</h2><div><details><summary>Quanto custa?</summary></details></div></section><section><h2>Onde estamos e horários</h2><ul><li>Endereço completo</li></ul><img src="https://cdn.test/location.jpg" alt="local"></section></main></body></html>`;
    const organized = organizeSiteHtml(html);

    expect(organized).toContain('data-nx-section-kind="services"');
    expect(organized).toContain('data-nx-section-kind="faq"');
    expect(organized).toContain('data-nx-section-kind="location"');
    expect(organized).toContain('main>section[data-nx-section-kind="faq"] details{padding:1rem 1.15rem!important}');
    expect(organized).toContain('main>section figure[data-nx-organized-media="true"]{width:calc(100% + 2.5rem)!important');
  });

  it("remove a imagem do FAQ móvel e limita perguntas largas a duas linhas", () => {
    const html = `<!doctype html><html><head></head><body><main><section><h1>Marca</h1><img src="https://cdn.test/hero.jpg" alt="hero"></section><section id="faq"><h2>Perguntas frequentes</h2><div><details><summary>Por que escolher esta barbearia para cuidar do meu visual?</summary><p>Resposta.</p></details><details><summary>Como faço para agendar?</summary><p>Resposta.</p></details></div><img src="https://cdn.test/faq.jpg" alt="barbearia"></section></main></body></html>`;
    const organized = organizeSiteHtml(html);

    expect(organized).toContain('data-nx-section-kind="faq"');
    expect(organized).toContain('main>section[data-nx-section-kind="faq"] :is(figure,picture,img,[class*="media"],[class*="image"]){display:none!important}');
    expect(organized).toContain('main>section[data-nx-section-kind="faq"] details{display:block!important;min-height:0!important;aspect-ratio:auto!important');
    expect(organized).toContain('-webkit-line-clamp:2!important');
    const faq = organized.match(/<section\b[^>]*data-nx-section-kind="faq"[^>]*>[\s\S]*?<\/section>/i)?.[0] ?? "";
    expect(faq).not.toContain('data-nx-organized-media="true"');
  });

  it("preserva passos informados e os organiza como coleção legível", () => {
    const html = `<!doctype html><html><head></head><body><main><section><h1>Marca</h1><img src="https://cdn.test/hero.jpg" alt="hero"></section><section><h2>Diferenciais</h2><div><article>Atendimento marcado</article><article>Corte e barba</article></div></section><section><h2>Como funciona</h2><ol><li><span>1</span><h3>Passo 1</h3><p>Agende pelo WhatsApp</p></li><li><span>2</span><h3>Passo 2</h3><p>Chegue no horário</p></li></ol></section></main></body></html>`;
    const organized = organizeSiteHtml(html);

    expect(organized).toContain('data-nx-section-kind="benefits"');
    const visible = organized.replace(/<style\b[\s\S]*?<\/style>/gi, "");
    expect(visible).toContain('data-nx-section-kind="process"');
    expect(visible).toContain('data-nx-flow="collection"');
    expect(organized).toContain('main>section[data-nx-section-kind="benefits"] :is(article,li):not(#nx){display:block!important;width:100%!important');
    expect(visible).toContain("Passo 1");
  });

  it("remove definitivamente a imagem dos benefícios e limita seus textos a duas linhas", () => {
    const removedSrc = "https://cdn.test/benefits.jpg";
    const html = `<!doctype html><html><head></head><body><main><section><h1>Marca</h1><img src="https://cdn.test/hero.jpg" alt="hero"></section><section><h2>Diferenciais</h2><div><div><h3>Corte e barba com hora marcada</h3></div><div><h3>Valores a partir de R$ 30</h3></div></div><img src="${removedSrc}" alt="barbearia"></section><section><h2>Sobre</h2><p>História.</p></section></main></body></html>`;
    const organized = organizeSiteHtml(html);

    expect(organized).not.toContain(removedSrc);
    expect(organized).toContain('main>section[data-nx-section-kind="benefits"] :is(div,ul,ol):has(>:is(article,li,div):nth-child(2))>:is(article,li,div)');
    expect(organized).toContain('-webkit-line-clamp:2!important');
  });

  it("fixa localização à esquerda, título em duas linhas e imagem retangular", () => {
    const html = `<!doctype html><html><head></head><body><main><section><h1>Marca</h1><img src="https://cdn.test/hero.jpg" alt="hero"></section><section><h2>Onde estamos e horários</h2><ul><li><strong>Endereço:</strong> Rua das Palmeiras, 245 — Centro</li><li><strong>Horário:</strong> Terça a sexta: 09:00 às 20:00</li></ul><img src="https://cdn.test/location.jpg" alt="local"></section></main></body></html>`;
    const organized = organizeSiteHtml(html);

    expect(organized).toContain('<h2>Onde estamos<br>e horários</h2>');
    expect(organized).toContain('main>section[data-nx-section-kind="location"]{display:block!important;text-align:left!important}');
    expect(organized).toContain('main>section[data-nx-section-kind="location"] h2{width:100%!important;line-height:1.08!important');
    expect(organized).toContain('aspect-ratio:16/10!important;object-fit:cover!important;border-radius:0!important');
  });

  it("aplica fundo em qualquer site e escurece o texto quando o fundo é claro", () => {
    const light = '<!doctype html><html><head><style>:root{--nx-surface:#ffffff;--nx-primary:#2f6df6}</style></head><body><main><section><h1>Estúdio</h1><p>Texto</p></section><section><h2>Serviços</h2></section></main></body></html>';
    const out = organizeSiteHtml(light);
    expect(out).toContain('id="nexora-hero-bg"');
    expect(out).toContain("body::before");
    expect(out).toContain("#17202a");
    expect(out).not.toContain("color:#f8fafc");

    const dark = light.replace("#ffffff", "#0a0b14");
    const outDark = organizeSiteHtml(dark);
    expect(outDark).toContain('id="nexora-hero-bg"');
    expect(outDark).toContain("rgba(247,243,234,.84)");
  });

});
describe("preservação estrutural", () => {
  it("não apaga silenciosamente conteúdo recebido durante a organização", () => {
    const html = `<!doctype html><html><head></head><body><main>
<section class="hero"><h1>Patas & Cia</h1><p>Cuidado completo para o seu pet em um só lugar.</p></section>
<section><h2>Sobre a Patas &amp; Cia</h2><p>Profissionais especializados</p><p>Profissionais especializados</p></section>
<section><h2>Quem atende você</h2><div class="nx-card"><p>Ambiente seguro</p></div></section>
<section id="servicos"><h2>Serviços</h2><ul><li>Início</li><li>Sobre nós</li><li>serviços pensados para manter seu pet saudável</li><li>confortável</li><li>bem cuidado</li></ul></section>
</main></body></html>`;
    const organized = organizeSiteHtml(html);
    expect(organized).toContain("Profissionais especializados");
    expect(organized).not.toContain("Quem atende você");
    expect(organized).toContain("Sobre nós</li>");
    expect(organized).toContain('data-nx-flow="collection"');
  });
});
