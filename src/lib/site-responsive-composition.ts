/**
 * NEXORA — RESPONSIVE COMPOSITION LAYER
 *
 * Desktop e mobile NÃO são a mesma composição reduzida. Esta camada aplica,
 * sobre o HTML canônico já organizado, três composições estruturais distintas
 * (desktop / tablet / mobile) compartilhando o MESMO conteúdo semântico:
 *
 *  - desktop: composição larga (hero split, grids multi-coluna, nav horizontal)
 *  - tablet : recomposição intermediária (2 colunas, hero empilhado)
 *  - mobile : recomposição estrutural real (ordem própria, 1–2 colunas,
 *             navegação colapsada, tipografia e espaçamento próprios)
 *
 * É idempotente: a versão anterior é removida antes de reaplicar.
 */

export const RESPONSIVE_COMPOSITION_VERSION = 11;
export const RESPONSIVE_STYLE_ID = `nexora-responsive-composition-v${RESPONSIVE_COMPOSITION_VERSION}`;
const LEGACY_RESPONSIVE_STYLE_RE =
  /<style\b[^>]*id=["']nexora-responsive-composition-v\d+["'][^>]*>[\s\S]*?<\/style>/gi;

const RESPONSIVE_STYLE = `<style id="${RESPONSIVE_STYLE_ID}">
/* ---------- BASE / ANTI-ERRO (todas as larguras) ---------- */
html,body{max-width:100%;overflow-x:hidden}
main img,main video,main iframe{max-width:100%}
main *{min-width:0}
main table{display:block;overflow-x:auto}
main pre,main code{white-space:pre-wrap;overflow-wrap:anywhere}

/* ---------- DESKTOP (composição larga) ---------- */
@media(min-width:1025px){
main>section{padding-block:6rem;--nx-rail:min(1200px,90vw)}
main>section:first-child{padding-block:7.5rem}
main h1{font-size:clamp(3rem,4.4vw,4.25rem);line-height:1.04;max-width:18ch}
main section h2{font-size:clamp(2rem,2.6vw,2.75rem);line-height:1.1}
main section h1+p,main section h2+p,main section>p{max-width:62ch}
main>section:first-child:has(figure[data-nx-hero-media="true"]){grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr)!important}
main section[data-nx-section-kind="services"] .nx-cards,
main section[data-nx-section-kind="benefits"] .nx-cards,
main section[data-nx-section-kind="testimonials"] .nx-cards{grid-template-columns:repeat(3,minmax(0,1fr))!important}
main section[data-nx-section-kind="gallery"] .nx-gallery{grid-template-columns:repeat(4,minmax(0,1fr))!important}
main section:is([data-nx-section-kind="about"],[data-section="about"]){display:block!important}
main section:is([data-nx-section-kind="about"],[data-section="about"]) :is(.split,.nx-grid2){display:grid!important;width:100%!important;max-width:none!important;grid-template-columns:minmax(0,2.7fr) minmax(14rem,.7fr)!important;align-items:start!important;gap:clamp(.65rem,1.2vw,1rem)!important}
main section:is([data-nx-section-kind="about"],[data-section="about"]) :is(.split,.nx-grid2)>div:first-child{width:100%!important;max-width:none!important;justify-self:stretch!important}
main section:is([data-nx-section-kind="about"],[data-section="about"]) :is(.split,.nx-grid2)>div:first-child h2{font-size:clamp(2.25rem,3vw,3rem)!important;line-height:1.08!important}
main section:is([data-nx-section-kind="about"],[data-section="about"]) :is(.split,.nx-grid2)>div:first-child :is(p,.lead){display:block!important;width:100%!important;max-width:none!important;font-size:clamp(1.2rem,1.55vw,1.48rem)!important;line-height:1.55!important}
main section:is([data-nx-section-kind="about"],[data-section="about"]) :is(.split-media,.nx-figure,figure,picture){grid-column:2!important;grid-row:1!important;width:100%!important;max-width:100%!important;margin:0!important}
main section:is([data-nx-section-kind="about"],[data-section="about"]) :is(.split-media,.nx-figure,figure,picture) img{width:100%!important;aspect-ratio:4/5!important;height:auto!important;object-fit:cover!important}
main>section[data-nx-section-kind="about-continuation"],main>section[data-section="about-continuation"]{display:block!important}
main>section[data-nx-section-kind="about-continuation"]>*,main>section[data-section="about-continuation"]>*{width:min(1100px,88vw)!important;max-width:none!important;margin-inline:auto!important}
main>section[data-nx-section-kind="about-continuation"] p,main>section[data-section="about-continuation"] p{width:100%!important;max-width:82ch!important;font-size:clamp(1.08rem,1.35vw,1.28rem)!important;line-height:1.75!important}
main>section[data-nx-section-kind="process"] .wrap{max-width:min(1100px,88vw)!important;margin-inline:auto!important}
main>section[data-nx-section-kind="process"] ol,main>section[data-nx-section-kind="process"] ul{display:grid;grid-template-columns:minmax(0,1fr)!important;gap:1rem!important;width:100%!important;margin-inline:auto!important}
main>section[data-nx-section-kind="process"] li{display:grid!important;grid-template-columns:auto minmax(0,1fr)!important;column-gap:1.5rem!important;width:100%!important;padding:1.5rem 1.75rem!important}
main>section[data-nx-section-kind="process"] li h3{font-size:clamp(1.3rem,1.8vw,1.65rem)!important;line-height:1.2!important;margin-bottom:.35rem!important}
main>section[data-nx-section-kind="process"] li p{font-size:clamp(1.05rem,1.25vw,1.18rem)!important;line-height:1.6!important;max-width:none!important}
main>section[data-nx-section-kind="process"] li>span:first-child{width:3rem!important;height:3rem!important;min-width:3rem!important;font-size:1rem!important}
}

/* ---------- TABLET (recomposição intermediária) ---------- */
@media(min-width:641px) and (max-width:1024px){
main>section{padding-block:4.25rem;padding-inline:2.25rem!important;--nx-rail:100%!important}
main>section:first-child{padding-block:4.75rem}
main h1{font-size:clamp(2.4rem,5.4vw,3.2rem);line-height:1.08;max-width:20ch}
main section h2{font-size:clamp(1.75rem,3.6vw,2.25rem)}
main>section:first-child:has(figure[data-nx-hero-media="true"]){grid-template-columns:minmax(0,1fr)!important}
main>section:first-child figure[data-nx-hero-media="true"]{grid-column:1!important;grid-row:auto!important}
main section .nx-cards,main section [class*="grid"]:not(:has(figure[data-nx-organized-media="true"])){grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:1.25rem!important}
main section[data-nx-section-kind="gallery"] .nx-gallery{grid-template-columns:repeat(2,minmax(0,1fr))!important}
main section:is([data-nx-section-kind="about"],[data-section="about"]) :is(.split,.nx-grid2){grid-template-columns:minmax(0,1fr)!important}
main section:is([data-nx-section-kind="about"],[data-section="about"]) :is(.split-media,.nx-figure,figure,picture){grid-column:1!important;grid-row:auto!important}
main>section[data-nx-section-kind="process"] .wrap{max-width:min(820px,88vw)!important;margin-inline:auto!important}
main section:has(figure[data-nx-organized-media="true"]:not(.img-fallback)){grid-template-columns:minmax(0,1fr)!important}
figure[data-nx-organized-media="true"]{grid-column:1!important;grid-row:auto!important}
}

/* ---------- MOBILE (composição própria, não é desktop reduzido) ---------- */
@media(max-width:640px){
/* Espaçamento vertical próprio: 56px/20px, não "metade do desktop". */
main>section{padding-block:3.5rem!important;padding-inline:1.25rem!important;--nx-rail:100%!important}
main>section:first-child{padding-block:2.5rem 3.5rem!important}

/* HERO: ordem estrutural própria — título, descrição, CTA e só então imagem. */
main>section:first-child{display:flex!important;flex-direction:column!important;align-items:stretch!important;text-align:left!important}
main>section:first-child>*:not(figure){width:100%!important;max-width:100%!important;order:2}
main>section:first-child>figure{order:4}
main>section:first-child :is(h1,[class*="eyebrow"],[class*="kicker"]){order:1}
main>section:first-child :is(a[class*="btn"],a[class*="cta"],button,[class*="actions"]){order:3}
main>section:first-child figure[data-nx-hero-media="true"]{order:4}
main h1{font-size:clamp(2rem,8.6vw,2.5rem)!important;line-height:1.1!important;letter-spacing:-.02em!important;max-width:17ch!important;text-wrap:balance}
main>section:first-child p{font-size:1rem!important;line-height:1.55!important;max-width:38ch!important}

/* Navegação: no celular quem manda é o menu colapsado (nx-menu-btn); os links
   horizontais do desktop nunca ficam espremidos no topo. */
.nx-primary-nav{display:none!important}
.nx-menu-btn{display:inline-flex!important}
:is(header,body>header,main>header) nav a{white-space:normal!important}

/* GRIDS: 1 coluna por padrão; 2 colunas apenas onde o item é compacto. */
main section .nx-cards,main section [class*="grid"]:not(:has(figure[data-nx-organized-media="true"])){grid-template-columns:minmax(0,1fr)!important;gap:.75rem!important}

/* SEÇÕES COM MÍDIA: nunca mantêm as 2 colunas do desktop no celular — o texto
   ficava empurrado para a coluna da direita e a imagem em meia largura. */
main section:has(figure[data-nx-organized-media="true"]),
main section:has(figure[data-nx-organized-media="true"]) [class*="grid"]{grid-template-columns:minmax(0,1fr)!important}
main section:has(figure[data-nx-organized-media="true"])>*{grid-column:1/-1!important;grid-row:auto!important;width:100%!important;max-width:100%!important;justify-self:stretch!important;margin-inline:0!important}
figure[data-nx-organized-media="true"],
figure[data-nx-organized-media="true"][data-nx-media-side="left"],
figure[data-nx-organized-media="true"][data-nx-media-side="right"],
figure[data-nx-organized-media="true"][data-nx-media-side="below"]{grid-column:1/-1!important;grid-row:auto!important;order:99!important;width:100%!important;max-width:100%!important;margin-inline:0!important}
figure[data-nx-organized-media="true"] img{width:100%!important;aspect-ratio:16/10!important;height:auto!important;object-fit:cover!important}
main section[data-nx-section-kind="gallery"] .nx-gallery,
main section[data-nx-section-kind="stats"] [class*="grid"],
main section[data-nx-section-kind="team"] .nx-cards{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:.65rem!important}

/* TIPOGRAFIA E TOQUE */
main section h2{font-size:clamp(1.5rem,6.4vw,1.9rem)!important;line-height:1.15!important}
main section h3{font-size:1.0625rem!important;line-height:1.3!important}
main section p,main section li{font-size:.9375rem!important;line-height:1.55!important}
main a[class*="btn"],main a[class*="cta"],main button:not([aria-label]){min-height:48px!important;width:100%!important;max-width:100%!important;justify-content:center!important;white-space:normal!important}
:is(header,footer) a[class*="btn"],:is(header,footer) a[class*="cta"]{width:auto!important}

/* COLUNA ÚNICA UNIVERSAL: nenhuma seção mantém colunas do desktop no celular,
   nem via classe, nem via style inline — o conteúdo nunca fica preso à direita. */
main>section,
main>section [style*="grid-template-columns"],
main>section [class*="grid"],
main>section [class*="cols"],
main>section .nx-cards{grid-template-columns:minmax(0,1fr)!important;column-gap:0!important}
main>section>*,
main>section [style*="grid-column"],
main>section [class*="col-"]{grid-column:1/-1!important;grid-row:auto!important;width:100%!important;max-width:100%!important;margin-inline:0!important;float:none!important}
main>section [style*="flex-direction:row"],
main>section [class*="flex-row"]{flex-direction:column!important}

/* SEGUNDA SEÇÃO: começa logo abaixo do hero, título no topo e texto em linhas
   longas da esquerda para a direita, ocupando toda a largura. */
main>section:nth-of-type(2){display:flex!important;flex-direction:column!important;align-items:stretch!important;text-align:left!important;padding-block:2.25rem 3rem!important}
main>section:nth-of-type(2)>*,
main>section:nth-of-type(2) :is(h2,h3,p,ul,ol,div,a){width:100%!important;max-width:100%!important;margin-inline:0!important;text-align:left!important}
main>section:nth-of-type(2) :is(h2,h3){order:1;text-wrap:balance}
main>section:nth-of-type(2) :is(p,ul,ol){order:2;max-width:none!important;font-size:1rem!important;line-height:1.55!important;text-wrap:pretty}
main>section:nth-of-type(2) :is(figure,picture,img){order:3}

/* SOBRE: no celular o texto continua legível e a imagem passa inteira para
   baixo, sem conservar a coluna estreita do desktop. */
main section:is([data-nx-section-kind="about"],[data-section="about"]) :is(.split,.nx-grid2){display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:1.5rem!important}
main section:is([data-nx-section-kind="about"],[data-section="about"]) :is(.split,.nx-grid2)>div:first-child{width:100%!important;max-width:100%!important}
main section:is([data-nx-section-kind="about"],[data-section="about"]) :is(.split,.nx-grid2)>div:first-child h2{font-size:clamp(1.75rem,7vw,2.15rem)!important}
main section:is([data-nx-section-kind="about"],[data-section="about"]) :is(.split,.nx-grid2)>div:first-child :is(p,.lead){font-size:1.125rem!important;line-height:1.65!important;max-width:none!important}
main section:is([data-nx-section-kind="about"],[data-section="about"]) :is(.split-media,.nx-figure,figure,picture){width:100%!important;max-width:100%!important;margin:0!important;order:2!important}
main section:is([data-nx-section-kind="about"],[data-section="about"]) :is(.split-media,.nx-figure,figure,picture) img{width:100%!important;height:auto!important;aspect-ratio:16/10!important;object-fit:cover!important}
main>section[data-nx-section-kind="about-continuation"],main>section[data-section="about-continuation"]{display:block!important;padding-block:2.25rem 3.5rem!important}
main>section[data-nx-section-kind="about-continuation"]>*,main>section[data-section="about-continuation"]>*,main>section[data-nx-section-kind="about-continuation"] p,main>section[data-section="about-continuation"] p{width:100%!important;max-width:none!important;margin-inline:0!important;text-align:left!important;font-size:1.0625rem!important;line-height:1.68!important}

/* PASSOS: fileira vertical central e larga; cada linha usa número + conteúdo. */
main>section[data-nx-section-kind="process"] .wrap{width:100%!important;max-width:34rem!important;margin-inline:auto!important}
main>section[data-nx-section-kind="process"] :is(ol,ul,[class*="step"],[class*="process"],[class*="timeline"],[class*="number"]){display:grid!important;grid-template-columns:minmax(0,1fr)!important;width:100%!important;max-width:100%!important;gap:.85rem!important;margin-inline:auto!important;padding-inline:0!important}
main>section[data-nx-section-kind="process"] li{display:grid!important;grid-template-columns:auto minmax(0,1fr)!important;grid-template-rows:auto auto!important;column-gap:1rem!important;row-gap:.25rem!important;width:100%!important;max-width:100%!important;margin:0!important;padding:1.1rem 1.2rem!important;text-align:left!important}
main>section[data-nx-section-kind="process"] li>:not(:first-child){grid-column:2!important;width:100%!important;max-width:none!important}
main>section[data-nx-section-kind="process"] li h3{font-size:1.2rem!important;line-height:1.25!important;margin-bottom:.25rem!important}
main>section[data-nx-section-kind="process"] li p{font-size:1rem!important;line-height:1.55!important;max-width:none!important}

/* A passagem entre áreas acontece por respiro e mudança sutil de superfície,
   nunca por uma linha horizontal delimitando cada seção. */
main section+section{border-top:0!important;border-bottom:0!important}

/* IMAGENS: comportamento próprio, nunca deformadas nem com overflow. */
main figure img,main picture img,main section>img{width:100%!important;max-width:100%!important;height:auto!important;object-fit:cover!important}
main [style*="width:"][style*="px"]{max-width:100%!important}
main figure,main picture{width:100%!important;max-width:100%!important;margin-inline:0!important;overflow:hidden!important}
main figure img,main picture img{aspect-ratio:16/10!important;object-position:center!important}
}
</style>`;

/**
 * Aplica a camada responsiva estrutural (idempotente).
 */
export function applyResponsiveComposition(html: string): string {
  if (!html) return html;
  let out = html.replace(LEGACY_RESPONSIVE_STYLE_RE, "");
  if (!/name=["']viewport["']/i.test(out) && /<head\b[^>]*>/i.test(out)) {
    out = out.replace(
      /<head\b[^>]*>/i,
      (open) => `${open}<meta name="viewport" content="width=device-width, initial-scale=1">`,
    );
  }
  out = /<\/head>/i.test(out)
    ? out.replace(/<\/head>/i, `${RESPONSIVE_STYLE}</head>`)
    : `${RESPONSIVE_STYLE}${out}`;
  return out;
}
