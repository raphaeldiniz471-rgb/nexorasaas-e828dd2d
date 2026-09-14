/**
 * NEXORA — RESPONSIVE COMPOSITION AUTHORITY.
 *
 * Esta é a última autoridade geométrica do site canônico. Ela não escolhe a
 * estética: organiza o conteúdo real em trilhos de leitura confortáveis e
 * composições próprias para desktop, tablet e celular.
 */

export const RESPONSIVE_COMPOSITION_VERSION = 12;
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

/**
 * Anota sinais de composição a partir do conteúdo que realmente chegou ao
 * renderer. Assim, texto, coleções e mídia não recebem a mesma geometria.
 */
function annotateCompositionSignals(html: string) {
  let index = -1;
  return html.replace(/<section\b[^>]*>[\s\S]*?<\/section>/gi, (section) => {
    index += 1;
    const images = (section.match(/<(?:img|picture|figure)\b/gi) ?? []).length;
    const items = (section.match(/<(?:article|li|details|blockquote)\b/gi) ?? []).length;
    const words = plainText(section).split(/\s+/).filter(Boolean).length;
    const kind = section.match(/data-(?:nx-section-kind|section)=["']([^"']+)/i)?.[1]?.toLowerCase() ?? "";
    const textOnly = /^(?:benefits|process|faq|location)$/.test(kind);
    const flow = index === 0 ? "hero" : items >= 2 ? "collection" : images > 0 && !textOnly ? "media" : "narrative";
    const density = words > 180 || items >= 6 ? "rich" : words < 55 && items < 2 ? "compact" : "balanced";
    return section.replace(/<section\b([^>]*)>/i, (_open, attrs: string) => {
      const clean = attrs
        .replace(/\sdata-nx-flow=["'][^"']*["']/gi, "")
        .replace(/\sdata-nx-density=["'][^"']*["']/gi, "");
      return `<section${clean} data-nx-flow="${flow}" data-nx-density="${density}">`;
    });
  });
}

const RESPONSIVE_STYLE = `<style id="${RESPONSIVE_STYLE_ID}">
/* AUTORIDADE COMUM: um trilho coerente, linhas legíveis e nenhuma altura vazia. */
html,body{max-width:100%;overflow-x:hidden}
main{--nx-page:74rem;--nx-reading:68ch;--nx-gutter:clamp(1.125rem,4vw,3rem);--nx-section:clamp(4rem,7vw,6.5rem);--nx-flow:clamp(1rem,2vw,1.75rem)}
main *{min-width:0;box-sizing:border-box}
main img,main video,main iframe{display:block;max-width:100%}
main table{display:block;max-width:100%;overflow-x:auto}
main pre,main code{white-space:pre-wrap;overflow-wrap:anywhere}
main>section{width:100%!important;max-width:none!important;min-height:0!important;margin:0!important;padding:var(--nx-section) max(var(--nx-gutter),calc((100% - var(--nx-page))/2))!important;box-sizing:border-box!important}
main>section>.wrap,main>section>.nx-wrap,main>section>[class*="container"]{width:100%!important;max-width:var(--nx-page)!important;margin-inline:auto!important;padding-inline:0!important}
main section h1,main section h2,main section h3{width:auto!important;max-width:100%!important;letter-spacing:0!important;overflow-wrap:normal!important;word-break:normal!important;hyphens:none!important;text-wrap:balance}
main section p,main section li{overflow-wrap:break-word;text-wrap:pretty}
main section :is(.sec-head,.lead,.section-close)>p,main section h1+p,main section h2+p,main section>p{max-width:var(--nx-reading)!important}
main section [data-nx-head],main section .sec-head{width:100%!important;max-width:var(--nx-reading)!important;margin:0 0 clamp(1.5rem,3vw,2.5rem)!important}
main>section[data-nx-density="compact"]{--nx-section:clamp(3.25rem,5.5vw,5rem)}
main>section[data-nx-density="rich"]{--nx-flow:clamp(1.25rem,2.4vw,2rem)}
main section+section{border-top:0!important;border-bottom:0!important}
main figure,main picture{overflow:hidden}
main figure img,main picture img{width:100%!important;height:auto!important;object-fit:cover!important}

/* DESKTOP: texto e imagem formam uma composição, não duas ilhas. */
@media(min-width:1025px){
 main>section[data-nx-flow="hero"]{padding-block:clamp(5.5rem,9vw,8rem)!important}
 main>section[data-nx-flow="hero"] :is(.hero-grid,.nx-grid2,.grid){display:grid!important;grid-template-columns:minmax(0,1.12fr) minmax(19rem,.88fr)!important;gap:clamp(2.5rem,5vw,5rem)!important;align-items:center!important}
 main>section[data-nx-flow="hero"] h1{font-size:clamp(3.25rem,5.6vw,5.5rem)!important;line-height:1.02!important;max-width:15ch!important}
 main>section[data-nx-flow="hero"] :is(.lead,p){max-width:58ch!important}
 main>section[data-nx-flow="media"]{display:grid!important;grid-template-columns:minmax(0,1.25fr) minmax(19rem,.75fr)!important;column-gap:clamp(2.5rem,5vw,5rem)!important;align-items:center!important}
 main>section[data-nx-flow="media"]>*:not(figure[data-nx-organized-media="true"]){grid-column:1!important;width:100%!important;max-width:100%!important;margin-inline:0!important}
 main>section[data-nx-flow="media"]>figure[data-nx-organized-media="true"]{grid-column:2!important;grid-row:1/-1!important;width:100%!important;max-width:30rem!important;margin:0!important;justify-self:end!important;align-self:center!important}
 main>section[data-nx-flow="media"]>figure[data-nx-media-side="left"]{grid-column:1!important;justify-self:start!important}
 main>section[data-nx-flow="media"]:has(>figure[data-nx-media-side="left"])>*:not(figure){grid-column:2!important}
 main>section[data-nx-flow="media"]>figure[data-nx-media-side="below"]{grid-column:1/-1!important;grid-row:auto!important;max-width:none!important;margin-top:var(--nx-flow)!important}
 main section:is([data-nx-section-kind="about"],[data-section="about"]) :is(.split,.nx-grid2){display:grid!important;grid-template-columns:minmax(0,1.55fr) minmax(18rem,.75fr)!important;gap:clamp(2rem,4vw,4rem)!important;align-items:center!important}
 main section:is([data-nx-section-kind="about"],[data-section="about"]) :is(.split-media,.nx-figure,figure,picture){width:100%!important;max-width:28rem!important;margin:0!important;justify-self:end!important}
 main section:is([data-nx-section-kind="about"],[data-section="about"]) :is(.split-media,.nx-figure,figure,picture) img{aspect-ratio:4/5!important;height:auto!important;object-fit:cover!important}
 main>section[data-nx-flow="collection"] :is(.nx-cards,.grid,.cards,.quotes,.team,.price-grid){display:grid!important;grid-template-columns:repeat(auto-fit,minmax(min(100%,17rem),1fr))!important;gap:var(--nx-flow)!important}
 main>section[data-nx-flow="narrative"]>*{max-width:min(var(--nx-reading),100%)!important}
 main>section[data-nx-flow="narrative"]>.wrap{max-width:min(56rem,100%)!important;margin-inline:auto!important}
}

/* TABLET: duas colunas somente quando há espaço útil para leitura. */
@media(min-width:641px) and (max-width:1024px){
 main{--nx-page:54rem;--nx-gutter:clamp(1.75rem,5vw,3rem);--nx-section:clamp(3.75rem,7vw,5rem)}
 main>section[data-nx-flow="hero"] :is(.hero-grid,.nx-grid2,.grid),main>section[data-nx-flow="media"],main section:is([data-nx-section-kind="about"],[data-section="about"]) :is(.split,.nx-grid2){display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:2rem!important}
 main>section[data-nx-flow="media"]>*,main>section[data-nx-flow="media"]>figure[data-nx-organized-media="true"]{grid-column:1!important;grid-row:auto!important;width:100%!important;max-width:100%!important;margin-inline:0!important}
 main>section[data-nx-flow="collection"] :is(.nx-cards,.grid,.cards,.quotes,.team,.price-grid){display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:1.25rem!important}
 main section:is([data-nx-section-kind="about"],[data-section="about"]) :is(.split-media,.nx-figure,figure,picture){max-width:36rem!important;justify-self:start!important}
}

/* MOBILE: sequência natural — contexto, conteúdo, ação e mídia relacionada. */
@media(max-width:640px){
 main{--nx-page:100%;--nx-reading:100%;--nx-gutter:1.125rem;--nx-section:clamp(3rem,13vw,4.25rem);--nx-flow:.875rem}
 /* Se uma seção surgir no repair final e não estiver no plano mobile original,
    ela entra depois da jornada principal — nunca antes do hero por order:auto. */
 main>section{display:block!important;order:50;padding:var(--nx-section) var(--nx-gutter)!important;text-align:left!important}
 main>section:first-child{padding-block:clamp(2.75rem,12vw,4rem)!important}
 main>section>.wrap,main>section>.nx-wrap,main>section>[class*="wrap"],main>section>[class*="container"]{display:block!important;width:100%!important;max-width:100%!important;margin-inline:0!important;padding-inline:0!important}
 main>section *,main>section>*{max-width:100%!important}
 main h1{font-size:clamp(2.2rem,10vw,3.15rem)!important;line-height:1.05!important;max-width:16ch!important}
 main section h2{font-size:clamp(1.75rem,7.7vw,2.35rem)!important;line-height:1.1!important}
 main section h3{font-size:1.125rem!important;line-height:1.28!important}
 main section p,main section li{font-size:1rem!important;line-height:1.62!important}
 main>section[data-nx-flow="hero"] :is(.hero-grid,.nx-grid2,.grid),main>section[data-nx-flow="media"],main>section [class*="grid"],main>section .nx-cards{display:flex!important;flex-direction:column!important;gap:var(--nx-flow)!important}
 main>section[data-nx-flow="hero"] :is(.hero-copy,.actions){order:1!important;width:100%!important}
 main>section[data-nx-flow="hero"] :is(.hero-media,figure[data-nx-hero-media="true"]){order:2!important;width:100%!important;max-width:100%!important;margin:1.5rem 0 0!important}
 main>section[data-nx-flow="media"]>*:not(figure[data-nx-organized-media="true"]){display:block!important;width:100%!important;margin-inline:0!important}
 main>section[data-nx-flow="media"]>figure[data-nx-organized-media="true"],main>section figure[data-nx-organized-media="true"]{display:block!important;order:99!important;width:100%!important;max-width:100%!important;margin:1.5rem 0 0!important;grid-column:1/-1!important;grid-row:auto!important}
 main>section :is(figure[data-nx-organized-media="true"],figure[data-nx-hero-media="true"]) img{width:100%!important;min-height:0!important;height:auto!important;aspect-ratio:16/10!important;object-fit:cover!important;border-radius:clamp(.65rem,3vw,1rem)!important}
 main section:is([data-nx-section-kind="about"],[data-section="about"]) :is(.split,.nx-grid2){display:flex!important;flex-direction:column!important;gap:1.5rem!important}
 main section:is([data-nx-section-kind="about"],[data-section="about"]) :is(.split-media,.nx-figure,figure,picture){order:2!important;width:100%!important;max-width:100%!important;margin:0!important}
 main section:is([data-nx-section-kind="about"],[data-section="about"]) :is(.split-media,.nx-figure,figure,picture) img{width:100%!important;height:auto!important;aspect-ratio:16/10!important;object-fit:cover!important;border-radius:clamp(.65rem,3vw,1rem)!important}
 main>section[data-nx-flow="collection"] :is(.nx-cards,.grid,.cards,.quotes,.team,.price-grid,.bento,.showcase,.ribbon,.ed-list,.acc){display:grid!important;grid-template-columns:minmax(0,1fr)!important;columns:1!important;gap:.875rem!important;width:100%!important}
 main>section[data-nx-flow="collection"] :is(article,li,details,blockquote,.card,.show){width:100%!important;max-width:100%!important;min-height:0!important;aspect-ratio:auto!important;margin-inline:0!important}
 main>section[data-nx-flow="collection"] :is(h3,p,summary){display:block!important;width:100%!important;max-width:none!important;overflow:visible!important;-webkit-line-clamp:unset!important;line-clamp:unset!important}
 main section[data-nx-section-kind="gallery"] :is(.nx-gallery,.gal,.mosaic){display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:.625rem!important}
 main section[data-nx-section-kind="gallery"] figure:first-child{grid-column:1/-1!important}
 main .actions{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:.75rem!important;width:100%!important}
 main a[class*="btn"],main a[class*="cta"],main button:not([aria-label]){width:100%!important;max-width:100%!important;min-height:48px!important;justify-content:center!important;white-space:normal!important}
 main section+section{border-top:0!important;border-bottom:0!important}
}
</style>`;

/** Sinais objetivos usados pelo gate de qualidade visual final. */
export function auditVisualOrganization(html: string): VisualOrganizationAudit {
  const issues: string[] = [];
  if (!html.includes(RESPONSIVE_STYLE_ID)) issues.push("autoridade responsiva ausente");
  if (!/data-nx-flow=["'](?:hero|media|collection|narrative)["']/.test(html)) issues.push("seções sem classificação de fluxo");
  if (!/--nx-reading:68ch/.test(html)) issues.push("largura de leitura não controlada");
  if (!/@media\(min-width:1025px\)/.test(html) || !/@media\(max-width:640px\)/.test(html)) issues.push("experiências desktop/mobile incompletas");
  if (/min-height:\s*(?:100vh|[6-9]\drem)/i.test(html)) issues.push("altura rígida capaz de criar vazio excessivo");
  return { ok: issues.length === 0, score: Math.max(0, 100 - issues.length * 24), issues };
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