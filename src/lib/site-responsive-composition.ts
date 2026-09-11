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

export const RESPONSIVE_COMPOSITION_VERSION = 1;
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

/* ---------- NAVEGAÇÃO RESPONSIVA ---------- */
details[data-nx-mobile-nav="true"]{display:contents}
details[data-nx-mobile-nav="true"]>summary{display:none}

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
main>section[data-nx-section-kind="process"] ol,main>section[data-nx-section-kind="process"] ul{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr));gap:2rem}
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
main>section:first-child>*{width:100%!important;max-width:100%!important;order:2}
main>section:first-child :is(h1,[class*="eyebrow"],[class*="kicker"]){order:1}
main>section:first-child :is(a[class*="btn"],a[class*="cta"],button,[class*="actions"]){order:3}
main>section:first-child figure[data-nx-hero-media="true"]{order:4}
main h1{font-size:clamp(2rem,8.6vw,2.5rem)!important;line-height:1.1!important;letter-spacing:-.02em!important;max-width:17ch!important;text-wrap:balance}
main>section:first-child p{font-size:1rem!important;line-height:1.55!important;max-width:38ch!important}

/* Navegação colapsada: logo | menu. Os links do desktop não ficam espremidos. */
:is(header,body>header,main>header) details[data-nx-mobile-nav="true"]{display:block!important;position:relative}
details[data-nx-mobile-nav="true"]>summary{display:inline-flex!important;align-items:center;gap:.4rem;min-height:44px;padding:.5rem .9rem;border-radius:.75rem;border:1px solid color-mix(in oklab,currentColor 22%,transparent);font-weight:650;list-style:none;cursor:pointer}
details[data-nx-mobile-nav="true"]>summary::-webkit-details-marker{display:none}
details[data-nx-mobile-nav="true"]>nav{display:none!important}
details[data-nx-mobile-nav="true"][open]>nav{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:.25rem!important;position:absolute;right:0;top:calc(100% + .5rem);z-index:50;min-width:min(78vw,16rem);padding:.6rem!important;border-radius:1rem;border:1px solid color-mix(in oklab,currentColor 16%,transparent);background:var(--nx-surface,var(--surface,var(--background,#0b0b0c)));box-shadow:0 24px 60px -28px rgb(0 0 0/.6)}
details[data-nx-mobile-nav="true"][open]>nav a{display:flex!important;align-items:center;min-height:44px;width:100%!important;padding:.35rem .6rem!important;white-space:normal!important}

/* GRIDS: 1 coluna por padrão; 2 colunas apenas onde o item é compacto. */
main section .nx-cards,main section [class*="grid"]:not(:has(figure[data-nx-organized-media="true"])){grid-template-columns:minmax(0,1fr)!important;gap:.75rem!important}
main section[data-nx-section-kind="gallery"] .nx-gallery,
main section[data-nx-section-kind="stats"] [class*="grid"],
main section[data-nx-section-kind="team"] .nx-cards{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:.65rem!important}

/* TIPOGRAFIA E TOQUE */
main section h2{font-size:clamp(1.5rem,6.4vw,1.9rem)!important;line-height:1.15!important}
main section h3{font-size:1.0625rem!important;line-height:1.3!important}
main section p,main section li{font-size:.9375rem!important;line-height:1.55!important}
main a[class*="btn"],main a[class*="cta"],main button:not([aria-label]){min-height:48px!important;width:100%!important;max-width:100%!important;justify-content:center!important;white-space:normal!important}
:is(header,footer) a[class*="btn"],:is(header,footer) a[class*="cta"]{width:auto!important}

/* IMAGENS: comportamento próprio, nunca deformadas nem com overflow. */
main figure img,main picture img,main section>img{width:100%!important;max-width:100%!important;height:auto!important;object-fit:cover!important}
main [style*="width:"][style*="px"]{max-width:100%!important}
}
</style>`;

/** Envolve o menu do cabeçalho num disclosure próprio para o mobile. */
export function applyMobileNavigation(html: string): string {
  if (!html || /data-nx-mobile-nav=/i.test(html)) return html;
  return html.replace(/<header\b[^>]*>[\s\S]*?<\/header>/i, (header) => {
    if (!/<nav\b/i.test(header)) return header;
    return header.replace(
      /<nav\b[\s\S]*?<\/nav>/i,
      (nav) =>
        `<details data-nx-mobile-nav="true"><summary aria-label="Abrir menu">Menu</summary>${nav}</details>`,
    );
  });
}

/**
 * Aplica a camada responsiva estrutural (idempotente).
 */
export function applyResponsiveComposition(html: string): string {
  if (!html) return html;
  let out = html.replace(LEGACY_RESPONSIVE_STYLE_RE, "");
  out = applyMobileNavigation(out);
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
