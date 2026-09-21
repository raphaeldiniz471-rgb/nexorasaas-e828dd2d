/**
 * NEXORA — FINAL EDITORIAL COMPOSITION AUTHORITY.
 *
 * A última camada do HTML canônico. Classifica cada seção pelo conteúdo real e
 * define uma única geometria para desktop, tablet e celular. A estética vem do
 * Design System; esta camada governa somente leitura, contraste e composição.
 */

export const RESPONSIVE_COMPOSITION_VERSION = 15;
export const RESPONSIVE_STYLE_ID = `nexora-responsive-composition-v${RESPONSIVE_COMPOSITION_VERSION}`;
const LEGACY_RESPONSIVE_STYLE_RE =
  /<style\b[^>]*id=["']nexora-responsive-composition-v\d+["'][^>]*>[\s\S]*?<\/style>/gi;

export type VisualOrganizationAudit = {
  ok: boolean;
  score: number;
  issues: string[];
};

function plainText(html: string) {
  return html
    .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
    .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const CENTERED_KINDS = /^(?:cta|contact|contact_form|booking|stats|statistics|results|highlights)$/;
const COLLECTION_KINDS = /^(?:services|benefits|process|pricing|team|testimonials|faq|menu|products|portfolio|gallery)$/;

/**
 * O fluxo é derivado do conteúdo renderizado, não do nome de um template.
 * Seções editoriais com mídia alternam os lados; pausas curtas ocupam o centro.
 */
function annotateCompositionSignals(html: string) {
  let index = -1;
  let mediaIndex = 0;
  let narrativeIndex = 0;
  return html.replace(/<section\b[^>]*>[\s\S]*?<\/section>/gi, (section) => {
    index += 1;
    const images = (section.match(/<(?:img|picture|figure)\b/gi) ?? []).length;
    const items = (section.match(/<(?:article|li|details|blockquote)\b/gi) ?? []).length;
    const words = plainText(section).split(/\s+/).filter(Boolean).length;
    const kind = section.match(/data-(?:nx-section-kind|section)=["']([^"']+)/i)?.[1]?.toLowerCase() ?? "";
    const collection = COLLECTION_KINDS.test(kind) || items >= 2;
    const hasMedia = images > 0 && kind !== "gallery";
    const flow = index === 0 ? "hero" : kind === "gallery" || collection ? "collection" : hasMedia ? "media" : "narrative";
    let layout = index === 0 ? (hasMedia ? "hero-split" : "hero-overlay") : collection ? "cards" : CENTERED_KINDS.test(kind) || (!hasMedia && words < 70) ? "center" : "text";
    if (hasMedia && index > 0) {
      const declaredSide = section.match(/data-nx-media-side=["'](left|right)["']/i)?.[1];
      // Padrão Nexora: primeira área editorial = texto à esquerda/imagem à
      // direita; segunda = imagem à esquerda/texto à direita; depois alterna.
      layout = declaredSide ? `media-${declaredSide}` : mediaIndex % 2 === 0 ? "media-right" : "media-left";
      mediaIndex += 1;
    } else if (index > 0 && !collection && !CENTERED_KINDS.test(kind)) {
      narrativeIndex += 1;
      // A terceira pausa narrativa ganha composição central, quando o próprio
      // conteúdo não pede grade, etapas, FAQ ou mídia.
      if (narrativeIndex % 3 === 0) layout = "center";
    }
    const density = words > 180 || items >= 6 ? "rich" : words < 55 && items < 2 ? "compact" : "balanced";
    return section.replace(/<section\b([^>]*)>/i, (_open, attrs: string) => {
      const clean = attrs
        .replace(/\sdata-nx-flow=["'][^"']*["']/gi, "")
        .replace(/\sdata-nx-layout=["'][^"']*["']/gi, "")
        .replace(/\sdata-nx-density=["'][^"']*["']/gi, "");
      return `<section${clean} data-nx-flow="${flow}" data-nx-layout="${layout}" data-nx-density="${density}">`;
    });
  });
}

const RESPONSIVE_STYLE = `<style id="${RESPONSIVE_STYLE_ID}">
 /* V14 — única autoridade geométrica final. */
html,body{max-width:100%;overflow-x:hidden}
main{--nx-page:min(76rem,100%);--nx-reading:66ch;--nx-gutter:clamp(1.25rem,4vw,3.25rem);--nx-section:clamp(4.5rem,8vw,7.5rem);--nx-gap:clamp(1.25rem,3vw,2.5rem)}
main *{min-width:0;box-sizing:border-box}
main img,main video,main iframe{display:block;max-width:100%}
main table{display:block;max-width:100%;overflow-x:auto}
main pre,main code{white-space:pre-wrap;overflow-wrap:anywhere}
main>section{position:relative!important;width:100%!important;max-width:none!important;min-height:0!important;margin:0!important;padding:var(--nx-section) max(var(--nx-gutter),calc((100% - 76rem)/2))!important;box-sizing:border-box!important}
main>section:first-child{min-height:min(44rem,76vh)!important}
.nx-mobile-cta{display:none!important}
main>section>.wrap,main>section>.nx-wrap,main>section>[class*="container"]{width:100%!important;max-width:76rem!important;margin-inline:auto!important;padding-inline:0!important}
main section h1,main section h2,main section h3{width:auto!important;max-width:100%!important;letter-spacing:0!important;overflow-wrap:normal!important;word-break:normal!important;hyphens:none!important;text-wrap:balance}
main section p,main section li{overflow-wrap:break-word;text-wrap:pretty}
main section :is(.sec-head,.lead,.section-close)>p,main section h1+p,main section h2+p,main section>p{max-width:var(--nx-reading)!important}
main section [data-nx-head],main section .sec-head{width:100%!important;max-width:var(--nx-reading)!important;margin:0 0 clamp(1.5rem,3vw,2.5rem)!important}
main>section[data-nx-density="compact"]{--nx-section:clamp(3.5rem,6vw,5.5rem)}
main section+section{border:0!important}
main figure,main picture{overflow:hidden;margin:0}
main figure img,main picture img{width:100%!important;height:100%!important;object-fit:cover!important}

/* Superfícies preservam o fundo e garantem contraste local. */
main>section:nth-of-type(even)::before{content:"";position:absolute;inset:clamp(.75rem,1.5vw,1.5rem) max(.5rem,calc((100% - 82rem)/2));z-index:-1;border-radius:clamp(.75rem,1.4vw,1.25rem);background:var(--nx-band,rgba(8,10,14,.44));backdrop-filter:blur(10px)}
main :is(.card,.nx-card,.panel,details,blockquote,.ed-list>li,.show,.rich-menu-category){color:var(--nx-card-text,var(--nx-page-text,currentColor))!important;background:var(--nx-card-bg,rgba(8,10,14,.76))!important;border:1px solid var(--nx-card-border,rgba(255,255,255,.14))!important;box-shadow:0 18px 50px -36px rgba(0,0,0,.72)!important}
main :is(.card,.nx-card,.panel,details,blockquote,.ed-list>li,.show,.rich-menu-category) :is(h3,h4,strong,b,p,span,li,summary){color:inherit!important;-webkit-text-fill-color:currentColor!important}

@media(min-width:1025px){
 main>section[data-nx-layout="hero-overlay"]{display:flex!important;align-items:center!important}
 main>section[data-nx-layout="hero-overlay"]>.wrap,main>section[data-nx-layout="hero-overlay"]>.nx-wrap{width:100%!important;max-width:58rem!important;margin-inline:auto!important}
 main>section[data-nx-layout="hero-overlay"] h1{font-size:clamp(3.4rem,6vw,6.25rem)!important;line-height:.98!important;max-width:13ch!important}
 main>section[data-nx-layout="hero-split"]>.wrap,main>section[data-nx-layout="hero-split"]>.nx-wrap,main>section[data-nx-layout="hero-split"]{display:grid!important;grid-template-columns:minmax(20rem,.9fr) minmax(0,1.1fr)!important;gap:clamp(2.5rem,6vw,6rem)!important;align-items:center!important}
 main>section[data-nx-layout="hero-split"] :is(.hero-grid,.nx-grid2){display:contents!important}
 main>section[data-nx-layout="hero-split"] :is(.hero-media,figure[data-nx-hero-media="true"],img[data-nx-hero-image="true"],>img){grid-column:2!important;grid-row:1!important;width:100%!important;max-width:34rem!important;justify-self:end!important}
 main>section[data-nx-layout="hero-split"] .hero-copy,main>section[data-nx-layout="hero-split"]>*:not(:is(.hero-media,figure[data-nx-hero-media="true"],img[data-nx-hero-image="true"],img)){grid-column:1!important;grid-row:1!important}
 main>section[data-nx-layout="hero-split"] h1{font-size:clamp(3.4rem,6vw,6.25rem)!important;line-height:.98!important;max-width:13ch!important}
 main>section[data-nx-layout="hero-split"] :is(.hero-media,figure[data-nx-hero-media="true"]) img,main>section[data-nx-layout="hero-split"] :is(img[data-nx-hero-image="true"],>img){width:100%!important;height:auto!important;aspect-ratio:4/5!important;object-fit:cover!important}
 main>section[data-nx-layout^="media-"]{display:grid!important;grid-template-columns:minmax(20rem,.9fr) minmax(0,1.1fr)!important;gap:clamp(2.5rem,6vw,6rem)!important;align-items:center!important}
 main>section[data-nx-layout^="media-"]>.wrap,main>section[data-nx-layout^="media-"]>.nx-wrap{display:contents!important}
 main>section[data-nx-layout^="media-"] :is(figure,picture,.split-media,.hero-media,>img){width:100%!important;max-width:34rem!important;grid-row:1!important;align-self:center!important}
 main>section[data-nx-layout="media-left"] :is(figure,picture,.split-media,.hero-media,>img){grid-column:1!important;justify-self:start!important}
 main>section[data-nx-layout="media-left"]>*:not(:is(figure,picture,.split-media,.hero-media,img)),main>section[data-nx-layout="media-left"]>.wrap>*:not(:is(figure,picture,.split-media,.hero-media,img)){grid-column:2!important}
 main>section[data-nx-layout="media-right"] :is(figure,picture,.split-media,.hero-media,>img){grid-column:2!important;justify-self:end!important}
 main>section[data-nx-layout="media-right"]>*:not(:is(figure,picture,.split-media,.hero-media,img)),main>section[data-nx-layout="media-right"]>.wrap>*:not(:is(figure,picture,.split-media,.hero-media,img)){grid-column:1!important}
 main>section[data-nx-layout^="media-"] :is(figure,picture,.split-media,.hero-media) img,main>section[data-nx-layout^="media-"]>img{width:100%!important;height:auto!important;aspect-ratio:4/5!important;object-fit:cover!important}
 main>section[data-nx-layout="center"]>.wrap,main>section[data-nx-layout="center"]>.nx-wrap,main>section[data-nx-layout="center"]>*{max-width:52rem!important;margin-inline:auto!important;text-align:center!important}
 main>section[data-nx-layout="center"] :is(p,.sec-head,[data-nx-head]){margin-inline:auto!important}
 main>section[data-nx-layout="cards"] :is(.grid,.cards,.nx-cards,.bento,.showcase,.icons,.ribbon,.steps,.quotes,.team,.price-grid,.ed-list){display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:clamp(1rem,2vw,1.5rem)!important;columns:1!important}
 main>section[data-nx-layout="cards"] :is(.card,.nx-card,article,li,details,blockquote,.show){min-height:0!important;aspect-ratio:auto!important;padding:clamp(1.1rem,2vw,1.65rem)!important}
 main>section[data-nx-layout="text"]>.wrap,main>section[data-nx-layout="narrative"]>.wrap{max-width:56rem!important}
}

@media(min-width:641px) and (max-width:1024px){
 main{--nx-gutter:clamp(1.75rem,5vw,3rem);--nx-section:clamp(4rem,8vw,5.5rem)}
 main>section[data-nx-layout="hero-split"] :is(.hero-grid,.nx-grid2),main>section[data-nx-layout^="media-"]{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(16rem,.7fr)!important;gap:2.25rem!important;align-items:center!important}
 main>section[data-nx-layout="cards"] :is(.grid,.cards,.nx-cards,.bento,.showcase,.icons,.ribbon,.steps,.quotes,.team,.price-grid,.ed-list){display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:1rem!important}
}

@media(max-width:640px){
 main{--nx-page:100%;--nx-reading:100%;--nx-gutter:1.125rem;--nx-section:clamp(3rem,13vw,4.25rem);--nx-gap:.875rem}
 main>section{display:block!important;min-height:0!important;padding:var(--nx-section) var(--nx-gutter)!important;text-align:left!important}
 main>section:first-child{min-height:0!important}
 main>section:nth-of-type(even)::before{inset:.4rem;border-radius:.75rem}
 main>section>.wrap,main>section>.nx-wrap,main>section>[class*="wrap"],main>section>[class*="container"]{display:block!important;width:100%!important;max-width:100%!important;margin-inline:0!important;padding-inline:0!important}
 main>section *,main>section>*{max-width:100%!important}
 main h1{font-size:clamp(2.35rem,11vw,3.35rem)!important;line-height:1.02!important;max-width:15ch!important}
 main section h2{font-size:clamp(1.8rem,8vw,2.45rem)!important;line-height:1.08!important}
 main section h3{font-size:1.125rem!important;line-height:1.28!important}
 main section p,main section li{font-size:1rem!important;line-height:1.6!important}
  main>section[data-nx-layout="hero-split"] :is(.hero-grid,.nx-grid2),main>section[data-nx-layout^="media-"]{display:flex!important;flex-direction:column!important;gap:1.5rem!important}
 main>section[data-nx-layout="hero-split"] .hero-copy{order:1!important}
  main>section[data-nx-layout="hero-split"] :is(.hero-media,figure[data-nx-hero-media="true"],img[data-nx-hero-image="true"],>img),main>section[data-nx-layout^="media-"] :is(figure,picture,.split-media,.hero-media,>img){order:2!important;width:100%!important;margin:1.25rem 0 0!important}
  main>section[data-nx-layout="hero-split"] :is(.hero-media,figure[data-nx-hero-media="true"]) img,main>section[data-nx-layout="hero-split"] :is(img[data-nx-hero-image="true"],>img),main>section[data-nx-layout^="media-"] :is(figure,picture,.split-media,.hero-media) img,main>section[data-nx-layout^="media-"]>img{width:100%!important;height:auto!important;aspect-ratio:16/10!important;object-fit:cover!important;border-radius:clamp(.6rem,3vw,1rem)!important}
 main>section[data-nx-layout="cards"] :is(.grid,.cards,.nx-cards,.bento,.showcase,.icons,.ribbon,.steps,.quotes,.team,.price-grid,.ed-list){display:grid!important;grid-template-columns:minmax(0,1fr)!important;columns:1!important;gap:.75rem!important;width:100%!important}
 main>section[data-nx-layout="cards"] :is(.card,.nx-card,article,li,details,blockquote,.show){display:block!important;width:100%!important;max-width:100%!important;min-height:0!important;aspect-ratio:auto!important;margin:0!important;padding:1rem 1.1rem!important}
 main section .nx-card:has(.nx-price),main section .card:has(.nx-price){display:grid!important;grid-template-columns:minmax(0,1fr) auto!important;align-items:baseline!important;column-gap:.75rem!important;row-gap:.35rem!important}
 main section :is(.nx-card,.card):has(.nx-price)>h3{grid-column:1!important;margin:0!important}
 main section :is(.nx-card,.card):has(.nx-price)>.nx-price{grid-column:2!important;grid-row:1!important;justify-self:end!important;white-space:nowrap!important}
 main section :is(.nx-card,.card):has(.nx-price)>:not(h3):not(.nx-price){grid-column:1/-1!important}
 main section[data-nx-section-kind="gallery"] :is(.nx-gallery,.gal,.mosaic){display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:.625rem!important}
 main section[data-nx-section-kind="gallery"] figure:first-child{grid-column:1/-1!important}
 main .actions{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:.75rem!important;width:100%!important}
 main a[class*="btn"],main a[class*="cta"],main button:not([aria-label]){width:100%!important;max-width:100%!important;min-height:48px!important;justify-content:center!important;white-space:normal!important;text-align:center!important}
}
@media(prefers-reduced-motion:reduce){main *{transition:none!important;transform:none!important}}
</style>`;

/** Sinais objetivos usados pelo gate de qualidade visual final. */
export function auditVisualOrganization(html: string): VisualOrganizationAudit {
  const issues: string[] = [];
  if (!html.includes(RESPONSIVE_STYLE_ID)) issues.push("autoridade responsiva ausente");
  if (!/data-nx-flow=["'](?:hero|media|collection|narrative)["']/.test(html)) issues.push("seções sem classificação de fluxo");
  if (!/data-nx-layout=["'](?:hero-split|hero-overlay|media-left|media-right|center|cards|text)["']/.test(html)) issues.push("seções sem direção editorial");
  if (!/--nx-reading:66ch/.test(html)) issues.push("largura de leitura não controlada");
  if (!/@media\(min-width:1025px\)/.test(html) || !/@media\(max-width:640px\)/.test(html)) issues.push("experiências desktop/mobile incompletas");
  if (/min-height:\s*(?:100vh|[6-9]\drem)/i.test(html)) issues.push("altura rígida capaz de criar vazio excessivo");
  const visible = html.replace(/<style\b[\s\S]*?<\/style>/gi, "");
  const editorialImages = (visible.match(/<img\b(?![^>]*data-nx-pruned=["']true["'])[^>]*>/gi) ?? []).filter(
    (tag) => !/\b(?:logo|favicon|icon|avatar|author|person|testimonial)\b/i.test(tag),
  );
  if (editorialImages.length > 5) issues.push("limite de cinco imagens editoriais excedido");
  const layouts = [...visible.matchAll(/data-nx-layout=["']([^"']+)["']/gi)].map((match) => match[1]);
  if (layouts.some((layout, i) => i >= 2 && layout === layouts[i - 1] && layout === layouts[i - 2])) {
    issues.push("composição repetida por mais de duas seções");
  }
  return { ok: issues.length === 0, score: Math.max(0, 100 - issues.length * 20), issues };
}

/** Aplica a autoridade responsiva final de forma idempotente. */
export function applyResponsiveComposition(html: string): string {
  if (!html) return html;
  let out = annotateCompositionSignals(html.replace(LEGACY_RESPONSIVE_STYLE_RE, ""));
  if (!/name=["']viewport["']/i.test(out) && /<head\b[^>]*>/i.test(out)) {
    out = out.replace(/<head\b[^>]*>/i, (open) => `${open}<meta name="viewport" content="width=device-width, initial-scale=1">`);
  }
  return /<\/head>/i.test(out) ? out.replace(/<\/head>/i, `${RESPONSIVE_STYLE}</head>`) : `${RESPONSIVE_STYLE}${out}`;
}