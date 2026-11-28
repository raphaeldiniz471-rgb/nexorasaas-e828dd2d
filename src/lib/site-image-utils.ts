import { matchHeroBackground, type HeroBackground } from "./hero-backgrounds";
import { applyHamburgerNav } from "./site-nav-menu";
import { applyResponsiveComposition } from "./site-responsive-composition";

const BAD_URL_RE =
  /loremflickr\.com|image\.pollinations\.ai|via\.placeholder\.com|placehold\.it|placekitten\.com|placeimg\.com|images\.unsplash\.com\/photo-x+|example\.com\/.+\.(?:jpe?g|png|webp|gif|svg)/i;

// Termos que indicam imagem fora do nicho (moda/bolsas/roupas) — usados como
// filtro de segurança antes do preview/publicação para nichos não-moda.
const OFF_NICHE_RE =
  /\b(fashion|moda|clothing|clothes|apparel|boutique|handbag|purse|bag|bags|dress|runway|model|shoe|shoes|sneaker|jeans|jacket|coat|blouse|skirt|outfit|wardrobe|loja de roupa|roupa|bolsa)\b/i;

const NON_FASHION_HINT_RE =
  /\b(curso|venda|vendas|vender|sales|money|dinheiro|renda|lucro|receita|revenue|cozinha|chef|culinaria|culinária|barber|barbearia|salao|salão|restaurante|restaurant|pet|vet|academia|gym|fitness|clinic|clínica|dentist|advog|law|imobili|real estate|saas|dashboard|agencia|agência|marketing)\b/i;

const CURATED_IMAGE_PACKS: Record<string, string[]> = {
  curso_vendas: [
    "https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=2400&q=90&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?w=2400&q=90&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=2400&q=90&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1553729459-efe14ef6055d?w=2400&q=90&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1579621970588-a35d0e7ab9b6?w=2400&q=90&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=2400&q=90&auto=format&fit=crop",
  ],
  culinaria: [
    "https://images.unsplash.com/photo-1556910103-1c02745aae4d?w=2400&q=90&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1556911220-bff31c812dba?w=2400&q=90&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1507048331197-7d4ac70811cf?w=2400&q=90&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1600891964599-f61ba0e24092?w=2400&q=90&auto=format&fit=crop",
  ],
  barbearia: ["https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=2400&q=90&auto=format&fit=crop", "https://images.unsplash.com/photo-1599351431202-1e0f0137899a?w=2400&q=90&auto=format&fit=crop"],
  restaurante: ["https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=2400&q=90&auto=format&fit=crop", "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=2400&q=90&auto=format&fit=crop"],
  pet: ["https://images.unsplash.com/photo-1601758228041-f3b2795255f1?w=2400&q=90&auto=format&fit=crop", "https://images.unsplash.com/photo-1583337130417-3346a1be7dee?w=2400&q=90&auto=format&fit=crop"],
  academia: ["https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=2400&q=90&auto=format&fit=crop", "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=2400&q=90&auto=format&fit=crop"],
  clinica: ["https://images.unsplash.com/photo-1576091160550-2173dba999ef?w=2400&q=90&auto=format&fit=crop", "https://images.unsplash.com/photo-1606811971618-4486d14f3f99?w=2400&q=90&auto=format&fit=crop"],
  advogado: ["https://images.unsplash.com/photo-1589994965851-a8f479c573a9?w=2400&q=90&auto=format&fit=crop", "https://images.unsplash.com/photo-1505664194779-8beaceb93744?w=2400&q=90&auto=format&fit=crop"],
  imobiliaria: ["https://images.unsplash.com/photo-1568605114967-8130f3a36994?w=2400&q=90&auto=format&fit=crop", "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=2400&q=90&auto=format&fit=crop"],
  ecommerce: ["https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=2400&q=90&auto=format&fit=crop", "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=2400&q=90&auto=format&fit=crop", "https://images.unsplash.com/photo-1563013544-824ae1b704d3?w=2400&q=90&auto=format&fit=crop"],
  curso: ["https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=2400&q=90&auto=format&fit=crop", "https://images.unsplash.com/photo-1571260899304-425eee4c7efc?w=2400&q=90&auto=format&fit=crop"],
  agencia: ["https://images.unsplash.com/photo-1552664730-d307ca884978?w=2400&q=90&auto=format&fit=crop", "https://images.unsplash.com/photo-1542744173-8e7e53415bb0?w=2400&q=90&auto=format&fit=crop"],
  saas: ["https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=2400&q=90&auto=format&fit=crop", "https://images.unsplash.com/photo-1551434678-e076c223a692?w=2400&q=90&auto=format&fit=crop"],
};

const HIDE_ON_ERROR =
  `this.style.display='none';this.closest('picture,figure')&&this.closest('picture,figure').classList.add('img-fallback')`;

const FALLBACK_IMAGE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 800'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' x2='1' y1='0' y2='1'%3E%3Cstop stop-color='%23f8fafc'/%3E%3Cstop offset='1' stop-color='%23e2e8f0'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='1200' height='800' fill='url(%23g)'/%3E%3Cpath d='M250 560 470 350l150 130 120-95 210 175H250Z' fill='%23cbd5e1'/%3E%3Ccircle cx='790' cy='260' r='70' fill='%2394a3b8' opacity='.75'/%3E%3C/svg%3E";

export const SITE_ORGANIZATION_VERSION = 65;
const ORGANIZATION_STYLE_ID = `nexora-layout-organization-v${SITE_ORGANIZATION_VERSION}`;
const LEGACY_ORGANIZATION_STYLE_RE = /<style\b[^>]*id=["']nexora-layout-organization-v\d+(?:\.\d+)?["'][^>]*>[\s\S]*?<\/style>/gi;
const ORGANIZATION_STYLE = `<style id="${ORGANIZATION_STYLE_ID}">
/* V41.4: hero split (título + imagem ao lado), uma mídia por área e hierarquia legível. */
main>section:first-child img:not([data-nx-hero-image="true"]):not(.hero-media img),main>section:first-child picture:has(img:not([data-nx-hero-image="true"]):not(.hero-media img)),main>section:first-child figure:not([data-nx-hero-media="true"]):not(:has(img[data-nx-hero-image="true"])),main>section:first-child div:has(>img:only-child:not([data-nx-hero-image="true"]):not(.hero-media img)){display:none!important}
main>section:first-child:has(figure[data-nx-hero-media="true"]){display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;gap:0 clamp(1.5rem,4vw,4rem)!important;align-content:center!important;align-items:center!important}
main>section:first-child:has(figure[data-nx-hero-media="true"])>*:not(figure[data-nx-hero-media="true"]){grid-column:2!important;min-width:0!important}
main>section:first-child figure[data-nx-hero-media="true"]{display:block!important;grid-column:1!important;grid-row:1/span 24!important;align-self:center!important;width:100%!important;margin:0!important;overflow:hidden}
main>section:first-child figure[data-nx-hero-media="true"] img{display:block!important;width:100%!important;height:clamp(18rem,44vw,36rem)!important;object-fit:cover!important}
main>section:first-child h1{max-width:100%!important;text-wrap:balance;overflow-wrap:break-word}
main section h1,main section h2,main section h3{min-width:0!important;width:auto!important;max-width:100%!important;text-wrap:balance;overflow-wrap:normal!important;word-break:normal!important;hyphens:none!important}
main section h2{display:block!important;line-height:1.1!important;white-space:normal!important;font-size:clamp(1.5rem,3.4vw,2.6rem)!important}
main section h3{line-height:1.18!important}
main section *:has(>h2:first-child),main section *:has(>h3:first-child){width:100%!important;max-width:none!important;min-width:0!important}
main section p,main section li{text-wrap:pretty;overflow-wrap:break-word}
img[data-nx-pruned="true"],picture:has(img[data-nx-pruned="true"]),figure:has(img[data-nx-pruned="true"]),*:has(>img[data-nx-pruned="true"]:only-child){display:none!important}
.img-fallback:has(>img[style*="display: none"]),*:has(>img[style*="display: none"]:only-child),figure.img-fallback,picture.img-fallback{display:none!important}
main section:has(figure[data-nx-organized-media="true"]:not(.img-fallback):not([data-nx-media-side="below"])){display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;gap:0 clamp(1.5rem,4vw,4rem)!important;align-items:start!important;align-content:center!important}
main section:has(figure[data-nx-organized-media="true"]:not(.img-fallback):not([data-nx-media-side="below"]))>*:not(figure[data-nx-organized-media="true"]){grid-column:1!important;min-width:0!important;align-self:start!important}
main section:has(figure[data-nx-organized-media="true"]:not(.img-fallback):not([data-nx-media-side="below"]))>*:not(figure[data-nx-organized-media="true"]):first-child{margin-block-start:0!important}
main section:has(figure[data-nx-organized-media="true"]:not(.img-fallback):not([data-nx-media-side="below"]))>*:not(figure)+*:not(figure),main>section:first-child:has(figure[data-nx-hero-media="true"])>*:not(figure)+*:not(figure){margin-block-start:clamp(.9rem,2vw,1.5rem)!important}
figure[data-nx-organized-media="true"],figure[data-nx-organized-media="true"][data-nx-media-side="right"]{display:block!important;grid-column:2!important;grid-row:1/span 24!important;align-self:center!important;width:100%!important;margin:0!important;overflow:hidden}
main section:has(figure[data-nx-organized-media="true"]:not(.img-fallback)[data-nx-media-side="left"])>*:not(figure[data-nx-organized-media="true"]){grid-column:2!important}
figure[data-nx-organized-media="true"][data-nx-media-side="left"]{grid-column:1!important}
figure[data-nx-organized-media="true"][data-nx-media-side="below"]{display:block!important;width:100%!important;margin:clamp(1rem,3vw,2rem) 0 0!important;overflow:hidden}
figure[data-nx-organized-media="true"] img{display:block!important;width:100%!important;height:clamp(16rem,34vw,28rem)!important;object-fit:cover!important}
/* CARDS RETANGULARES: nunca quadrados/estreitos — texto esticado na horizontal. */
main section .nx-cards,main section [class*="grid"]:not(:has(figure[data-nx-organized-media="true"])){grid-template-columns:repeat(auto-fit,minmax(min(100%,19rem),1fr))!important;gap:clamp(1rem,2vw,1.75rem)!important;align-items:stretch!important}
main section:has(figure[data-nx-organized-media="true"]:not(.img-fallback):not([data-nx-media-side="below"])) .nx-cards,main section:has(figure[data-nx-organized-media="true"]:not(.img-fallback):not([data-nx-media-side="below"])) [class*="grid"]{grid-template-columns:minmax(0,1fr)!important}
main section .nx-card,main section [class*="card"]:not([class*="cards"]):not([class*="card-grid"]):not([class*="cardgrid"]){padding:clamp(1.1rem,1.8vw,1.6rem) clamp(1.2rem,2.2vw,2rem)!important;min-height:0!important;display:flex!important;flex-direction:column!important;gap:.5rem!important}
/* ANTI-COLISÃO: eyebrow nunca pode atravessar o título da seção. */
main section header{display:block!important;position:relative!important}
main section header>span,main section header>p:first-child{display:block!important;position:static!important;max-width:100%!important;min-width:0!important;overflow-wrap:anywhere!important;white-space:normal!important;margin-bottom:.5rem!important}
/* DEPOIMENTOS V42.2: cards em 2 colunas (2x2) e imagem editorial abaixo de tudo. */
main section[data-nx-section-kind="testimonials"]{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:clamp(1rem,2vw,1.5rem)!important;align-items:start!important}
main section[data-nx-section-kind="testimonials"]>*:not(figure){grid-column:1/-1!important;width:100%!important}
main section[data-nx-section-kind="testimonials"]>[data-nx-head],main section[data-nx-section-kind="testimonials"]>h2,main section[data-nx-section-kind="testimonials"]>div:has(>h2){grid-column:1/-1!important}
main section[data-nx-section-kind="testimonials"]>.nx-testimonial-grid,main section[data-nx-section-kind="testimonials"]>[style*="display:grid"],main section[data-nx-section-kind="testimonials"]>div:has(>div:nth-child(2)),main section[data-nx-section-kind="testimonials"]>div>div:has(>div:nth-child(2)){display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:clamp(1rem,2vw,1.5rem)!important}
main section[data-nx-section-kind="testimonials"] figure[data-nx-organized-media="true"][data-nx-media-side="below"]{grid-column:1/-1!important;grid-row:auto!important;width:100%!important;margin:clamp(1.5rem,3vw,2.5rem) 0 0!important}
@media(max-width:860px){main section,main section [class*="grid"],main section [style*="grid-template-columns"]{grid-template-columns:minmax(0,1fr)!important}main section>[style*="grid-template-columns"]>*,main section [class*="grid"]>*{grid-column:auto!important;grid-row:auto!important;min-width:0!important}main>section:first-child:has(figure[data-nx-hero-media="true"]){grid-template-columns:minmax(0,1fr)!important}main>section:first-child figure[data-nx-hero-media="true"]{grid-column:1!important;grid-row:auto!important}main>section:first-child figure[data-nx-hero-media="true"] img{height:clamp(14rem,58vw,22rem)!important}main section:has(figure[data-nx-organized-media="true"]:not(.img-fallback)){grid-template-columns:minmax(0,1fr)!important}main section:has(figure[data-nx-organized-media="true"]:not(.img-fallback))>*:not(figure[data-nx-organized-media="true"]){grid-column:1!important}figure[data-nx-organized-media="true"],figure[data-nx-organized-media="true"][data-nx-media-side="left"],figure[data-nx-organized-media="true"][data-nx-media-side="right"]{grid-column:1!important;grid-row:auto!important;margin-top:clamp(1rem,3vw,1.5rem)!important}main section h2{font-size:clamp(1.35rem,5.2vw,2rem)!important}.nx-cards,.nx-gallery{grid-template-columns:minmax(0,1fr)!important}figure[data-nx-organized-media="true"] img{height:clamp(12rem,48vw,20rem)!important}}
@media(max-width:640px){main section[data-nx-section-kind="testimonials"],main section[data-nx-section-kind="testimonials"]>.nx-testimonial-grid,main section[data-nx-section-kind="testimonials"]>[style*="display:grid"],main section[data-nx-section-kind="testimonials"]>div:has(>div:nth-child(2)),main section[data-nx-section-kind="testimonials"]>div>div:has(>div:nth-child(2)){grid-template-columns:minmax(0,1fr)!important}}
@media(max-width:520px){main section:has(figure[data-nx-organized-media="true"]){grid-template-columns:minmax(0,1fr)!important}figure[data-nx-organized-media="true"],figure[data-nx-organized-media="true"][data-nx-media-side="left"]{grid-column:1!important;grid-row:auto!important}main section:has(figure[data-nx-organized-media="true"][data-nx-media-side="left"])>*:not(figure[data-nx-organized-media="true"]){grid-column:1!important}figure[data-nx-organized-media="true"] img{height:clamp(12rem,54vw,20rem)!important;margin-top:1.25rem}}

/* V42: camada de acabamento premium (art direction agnóstica de cor). */
main>section{padding-block:clamp(3.5rem,8vw,7rem)}
main>section:first-child{padding-block:clamp(4rem,10vw,8.5rem)}
/* TRILHO ÚNICO: todas as seções compartilham exatamente a mesma coluna, do topo
   ao rodapé — nada full-bleed, nada colado na borda, tudo no mesmo eixo. */
main>section{--nx-rail:min(1200px,92vw);padding-inline:max(1.25rem,calc((100% - var(--nx-rail))/2))!important;box-sizing:border-box!important;max-width:100%!important;margin-inline:0!important}
main>section>*{max-width:100%!important;margin-inline:0!important;min-width:0!important;box-sizing:border-box}
main>header>*,main>footer>*,body>header>*,body>footer>*{max-width:min(1200px,92vw)!important;margin-inline:auto!important}
/* Ritmo vertical idêntico entre blocos de uma mesma seção (só nas empilhadas). */
main>section:not(:has(figure[data-nx-hero-media="true"]:not(.img-fallback))):not(:has(figure[data-nx-organized-media="true"]:not(.img-fallback):not([data-nx-media-side="below"]))):not([data-nx-section-kind="testimonials"])>*+*{margin-block-start:clamp(1rem,2.4vw,1.75rem)!important}
main section:has(figure[data-nx-hero-media="true"])>*:not(figure),main section:has(figure[data-nx-organized-media="true"])>*:not(figure){width:100%!important;max-width:100%!important;margin-inline:0!important;justify-self:stretch!important}
main h1{font-size:clamp(2.25rem,6.2vw,4.25rem);line-height:1.04;letter-spacing:-.03em;font-weight:800}
main h2{letter-spacing:-.02em;font-weight:750}
main h3{letter-spacing:-.01em;font-weight:650}
main section h1+p,main section h2+p,main section>p{max-width:60ch;font-size:clamp(1rem,1.4vw,1.15rem);line-height:1.65;opacity:.86}
main section>p+p{margin-top:.85rem}
figure[data-nx-hero-media="true"] img,figure[data-nx-organized-media="true"] img{border-radius:clamp(.9rem,1.6vw,1.5rem);box-shadow:0 24px 60px -28px rgb(0 0 0/.45);transition:transform .5s cubic-bezier(.2,.7,.3,1)}
figure[data-nx-hero-media="true"]:hover img,figure[data-nx-organized-media="true"]:hover img{transform:translateY(-4px) scale(1.012)}
main a[class*="btn"],main a[class*="cta"],main button:not([aria-label]){display:inline-flex;align-items:center;gap:.5rem;padding:.85rem 1.6rem;border-radius:999px;font-weight:650;line-height:1;text-decoration:none;transition:transform .2s ease,box-shadow .2s ease,filter .2s ease}
main a[class*="btn"]:hover,main a[class*="cta"]:hover,main button:not([aria-label]):hover{transform:translateY(-2px);box-shadow:0 14px 30px -14px rgb(0 0 0/.5);filter:brightness(1.05)}
.nx-cards,main section [class*="grid"]{gap:clamp(1rem,2.2vw,1.75rem)}
.nx-cards>*,main section [class*="card"]:not([class*="cards"]):not([class*="card-grid"]):not([class*="cardgrid"]){border-radius:clamp(.85rem,1.4vw,1.25rem);padding:clamp(1.1rem,2.2vw,1.75rem);border:1px solid color-mix(in oklab,currentColor 12%,transparent);background:color-mix(in oklab,currentColor 4%,transparent);transition:transform .3s ease,border-color .3s ease,box-shadow .3s ease}
.nx-cards>*:hover,main section [class*="card"]:not([class*="cards"]):not([class*="card-grid"]):not([class*="cardgrid"]):hover{transform:translateY(-4px);border-color:color-mix(in oklab,currentColor 26%,transparent);box-shadow:0 20px 44px -26px rgb(0 0 0/.5)}
main section+section{border-top:0!important;border-bottom:0!important}
main ul li{line-height:1.6}
main footer{padding-block:clamp(2.5rem,5vw,4rem)}
@media(prefers-reduced-motion:reduce){main *{transition:none!important;transform:none!important}}
.nx-accent{color:var(--nx-accent,var(--accent,var(--primary,#e0a94a)));font-weight:inherit}
main h1 .nx-accent,main h2 .nx-accent{background:linear-gradient(180deg,transparent 62%,color-mix(in oklab,var(--nx-accent,var(--accent,var(--primary,#e0a94a))) 26%,transparent) 62%);padding-inline:.08em;border-radius:.15em}
/* V43 — MOBILE ORGANIZATION (nível Apple): um único trilho, sem gutter duplo,
   cards de serviço com preço na mesma linha do nome e CTA com área de toque. */
@media(max-width:640px){
main>section{--nx-rail:100%!important;padding-inline:1.25rem!important;padding-block:clamp(2.75rem,9vw,3.75rem)!important}
main>section:first-child{padding-block:clamp(2.25rem,8vw,3.5rem) clamp(2.5rem,9vw,4rem)!important}
main>section .nx-wrap,main>section [class*="wrap"],main>section [class*="container"]{width:100%!important;max-width:100%!important;margin-inline:0!important;padding-inline:0!important}
/* Toda a árvore estrutural volta ao trilho completo: nenhum wrapper herdado
   pode conservar 50%, max-width editorial ou uma coluna fantasma no celular. */
main>section>*:not(figure),main>section>.nx-wrap>*,main>section>[class*="wrap"]>*,main>section>[class*="container"]>*{width:100%!important;max-width:100%!important;min-width:0!important;margin-inline:0!important;grid-column:1/-1!important}
main>section [class*="grid"],main>section [class*="cards"],main>section [class*="list"],main>section [class*="faq"],main>section [class*="benefit"],main>section [class*="feature"],main>section [class*="process"],main>section [class*="step"]{width:100%!important;max-width:100%!important;min-width:0!important}
main>section [class*="grid"]>*,main>section [class*="cards"]>*,main>section [class*="faq"]>*,main>section [class*="benefit"]>*,main>section [class*="feature"]>*,main>section [class*="process"]>*,main>section details{width:100%!important;max-width:100%!important;min-width:0!important}
/* A primeira imagem editorial atravessa toda a largura física da tela. */
main>section:first-child figure[data-nx-hero-media="true"]{width:calc(100% + 2.5rem)!important;max-width:none!important;margin-inline:-1.25rem!important;margin-top:1.5rem!important;border-radius:0!important}
main>section:first-child figure[data-nx-hero-media="true"] img{width:100%!important;max-width:none!important;border-radius:0!important;aspect-ratio:16/10!important;height:auto!important;min-height:15rem!important;object-fit:cover!important}
main section h2{font-size:clamp(1.5rem,6.4vw,2rem)!important;line-height:1.12!important}
main section header{margin-bottom:1.25rem!important}
main .nx-cards,main section [class*="grid"]:not(:has(figure[data-nx-organized-media="true"])){grid-template-columns:minmax(0,1fr)!important;gap:.75rem!important}
main section .nx-card,main section [class*="card"]:not([class*="cards"]):not([class*="card-grid"]):not([class*="cardgrid"]){width:100%!important;padding:1.05rem 1.15rem!important;border-radius:1rem!important;gap:.3rem!important}
main section .nx-card:hover{transform:none!important}
/* Linha de serviço: nome à esquerda, preço à direita, descrição e CTA abaixo. */
main section .nx-card:has(.nx-price):not(#nx){display:grid!important;grid-template-columns:minmax(0,1fr) auto!important;align-items:baseline!important;column-gap:.75rem!important;row-gap:.35rem!important}
main section .nx-card:has(.nx-price):not(#nx)>h3{grid-column:1!important;margin:0!important;font-size:1.0625rem!important;line-height:1.25!important}
main section .nx-card:has(.nx-price):not(#nx)>.nx-price{grid-column:2!important;grid-row:1!important;margin:0!important;justify-self:end!important;white-space:nowrap!important;font-size:1.0625rem!important;font-variant-numeric:tabular-nums!important;color:var(--nx-accent,var(--accent,currentColor))!important}
main section .nx-card:has(.nx-price):not(#nx)>p:not(.nx-price){grid-column:1/-1!important;margin:0!important;font-size:.9375rem!important;line-height:1.5!important;opacity:.78!important}
main section .nx-card:has(.nx-price):not(#nx)>a{grid-column:1/-1!important;margin-top:.65rem!important;display:flex!important;align-items:center!important;justify-content:center!important;min-height:44px!important;padding:.6rem 1rem!important;border-radius:.75rem!important;border:0!important;background:color-mix(in oklab,currentColor 8%,transparent)!important;font-size:.9375rem!important;font-weight:650!important;text-align:center!important}
main section .nx-card>*+*{margin-top:0!important}
/* V43.1 — blocos informativos sempre horizontais e no trilho inteiro. */
main>section[data-nx-section-kind="services"] :is(div,ul,ol):has(>:is(article,li,div):nth-child(2)),main>section[data-nx-section-kind="faq"] :is(div,ul,ol):has(>details),main>section[data-nx-section-kind="location"] :is(div,ul,ol):has(>li){display:grid!important;grid-template-columns:minmax(0,1fr)!important;width:100%!important;max-width:100%!important;margin-inline:0!important;padding-inline:0!important}
main>section[data-nx-section-kind="services"] :is(article,li):not(#nx),main>section[data-nx-section-kind="faq"] details,main>section[data-nx-section-kind="location"] :is(li,p){width:100%!important;max-width:100%!important;min-width:0!important;margin-inline:0!important;grid-column:1/-1!important}
main>section[data-nx-section-kind="services"] :is(article,li):not(#nx){min-height:0!important;aspect-ratio:auto!important;padding:1rem 1.15rem!important}
main>section[data-nx-section-kind="faq"] details{padding:1rem 1.15rem!important}
/* FAQ móvel: sem mídia/coluna lateral; cada pergunta é uma faixa horizontal
   inteira e o título fechado ocupa no máximo duas linhas. */
main>section[data-nx-section-kind="faq"]{display:block!important;grid-template-columns:minmax(0,1fr)!important;text-align:left!important}
main>section[data-nx-section-kind="faq"] :is(figure,picture,img,[class*="media"],[class*="image"]){display:none!important}
main>section[data-nx-section-kind="faq"]>*,main>section[data-nx-section-kind="faq"] :is(.nx-wrap,[class*="wrap"],[class*="container"],[class*="faq"],.acc,div:has(>details)){width:100%!important;max-width:100%!important;min-width:0!important;margin-inline:0!important;padding-inline:0!important;grid-column:1/-1!important;grid-template-columns:minmax(0,1fr)!important;transform:none!important}
main>section[data-nx-section-kind="faq"] details{display:block!important;min-height:0!important;aspect-ratio:auto!important;margin:.65rem 0 0!important}
main>section[data-nx-section-kind="faq"] summary{display:-webkit-box!important;width:100%!important;max-width:none!important;min-width:0!important;line-height:1.35!important;white-space:normal!important;overflow:hidden!important;overflow-wrap:normal!important;word-break:normal!important;-webkit-box-orient:vertical!important;-webkit-line-clamp:2!important;line-clamp:2!important}
/* Benefícios deixam de nascer como quadrados estreitos: cada item vira uma faixa. */
main>section[data-nx-section-kind="benefits"],main>section[data-nx-section-kind="process"],main>section[data-nx-section-kind="location"]{display:block!important;text-align:left!important}
main>section[data-nx-section-kind="benefits"]>*,main>section[data-nx-section-kind="process"]>*,main>section[data-nx-section-kind="location"]>*{width:100%!important;max-width:100%!important;min-width:0!important;margin-inline:0!important;transform:none!important}
main>section[data-nx-section-kind="benefits"] :is(div,ul,ol):has(>:is(article,li,div):nth-child(2)){display:grid!important;grid-template-columns:minmax(0,1fr)!important;width:100%!important;max-width:100%!important;gap:.75rem!important;margin-inline:0!important;padding-inline:0!important}
main>section[data-nx-section-kind="benefits"] :is(div,ul,ol):has(>:is(article,li,div):nth-child(2))>:is(article,li,div),main>section[data-nx-section-kind="benefits"] :is(article,li):not(#nx){display:block!important;width:100%!important;max-width:100%!important;min-width:0!important;min-height:0!important;aspect-ratio:auto!important;margin-inline:0!important;padding:1rem 1.15rem!important}
main>section[data-nx-section-kind="benefits"] :is(h3,p){display:-webkit-box!important;width:100%!important;max-width:none!important;line-height:1.35!important;white-space:normal!important;overflow:hidden!important;overflow-wrap:normal!important;word-break:normal!important;-webkit-box-orient:vertical!important;-webkit-line-clamp:2!important;line-clamp:2!important}
/* Passos usam uma linha horizontal inteira: número fixo e texto no espaço restante. */
main>section[data-nx-section-kind="process"] :is(ol,ul,[class*="step"],[class*="process"],[class*="timeline"],[class*="number"]){display:grid!important;grid-template-columns:minmax(0,1fr)!important;width:100%!important;max-width:100%!important;gap:.75rem!important;margin-inline:0!important;padding-inline:0!important}
main>section[data-nx-section-kind="process"] li{display:grid!important;grid-template-columns:auto minmax(0,1fr)!important;grid-template-rows:auto auto!important;column-gap:1rem!important;row-gap:.2rem!important;width:100%!important;max-width:100%!important;min-width:0!important;min-height:0!important;aspect-ratio:auto!important;margin:0!important;padding:1rem 1.15rem!important;text-align:left!important}
main>section[data-nx-section-kind="process"] li>span:first-child{grid-column:1!important;grid-row:1/3!important;align-self:start!important;width:2.5rem!important;min-width:2.5rem!important;height:2.5rem!important;margin:0!important;border-radius:999px!important}
main>section[data-nx-section-kind="process"] li>:not(span:first-child){grid-column:2!important;width:100%!important;max-width:none!important;min-width:0!important;margin-inline:0!important;overflow-wrap:normal!important;word-break:normal!important}
/* Localização começa sempre à esquerda; título e dados aproveitam a linha inteira. */
main>section[data-nx-section-kind="location"] :is(.nx-wrap,[class*="wrap"],[class*="container"],.split,.facts,ul,ol,div){width:100%!important;max-width:100%!important;min-width:0!important;margin-inline:0!important;padding-inline:0!important;grid-template-columns:minmax(0,1fr)!important;justify-items:stretch!important;text-align:left!important}
main>section[data-nx-section-kind="location"] :is(h2,h3,p,li,strong,span){width:auto!important;max-width:none!important;text-align:left!important;white-space:normal!important;overflow-wrap:normal!important;word-break:normal!important}
main>section[data-nx-section-kind="location"] h2{width:100%!important;line-height:1.08!important;text-wrap:balance!important}
main>section[data-nx-section-kind="location"] li{display:block!important;font-size:1rem!important;line-height:1.45!important;padding:.25rem 0!important}
/* A mídia inferior também atravessa a tela de ponta a ponta. */
main>section figure[data-nx-organized-media="true"]{width:calc(100% + 2.5rem)!important;max-width:none!important;margin-inline:-1.25rem!important;margin-top:1.5rem!important;border-radius:0!important}
main>section figure[data-nx-organized-media="true"] img{width:100%!important;max-width:none!important;height:auto!important;min-height:13rem!important;aspect-ratio:16/10!important;object-fit:cover!important;border-radius:0!important}
/* Botões e listas respiram sem estourar a largura. */
main a[class*="btn"],main a[class*="cta"],main button:not([aria-label]){max-width:100%!important;white-space:normal!important;text-align:center!important}
main section p,main section li{overflow-wrap:break-word!important}
}
/* V45 — BENEFÍCIOS, PASSOS E LOCALIZAÇÃO: sem imagem e sempre em linha inteira,
   começando na esquerda, em qualquer largura de tela (não só no celular). */
main section[data-nx-section-kind="benefits"] figure,main section[data-nx-section-kind="process"] figure,main section[data-nx-section-kind="location"] figure,main section[data-nx-section-kind="benefits"] img,main section[data-nx-section-kind="process"] img,main section[data-nx-section-kind="location"] img,main section[data-nx-section-kind="benefits"] picture,main section[data-nx-section-kind="process"] picture,main section[data-nx-section-kind="location"] picture{display:none!important}
main section[data-nx-section-kind="benefits"],main section[data-nx-section-kind="process"],main section[data-nx-section-kind="location"]{display:block!important;grid-template-columns:minmax(0,1fr)!important;text-align:left!important}
main section[data-nx-section-kind="benefits"] *,main section[data-nx-section-kind="process"] *,main section[data-nx-section-kind="location"] *{margin-inline-start:0!important;margin-inline-end:0!important}
main section[data-nx-section-kind="benefits"]>*,main section[data-nx-section-kind="process"]>*,main section[data-nx-section-kind="location"]>*,main section[data-nx-section-kind="benefits"] :is(.wrap,[class*="wrap"],[class*="container"],.split,.facts,ul,ol),main section[data-nx-section-kind="process"] :is(.wrap,[class*="wrap"],[class*="container"],.split,.facts,ul,ol),main section[data-nx-section-kind="location"] :is(.wrap,[class*="wrap"],[class*="container"],.split,.facts,ul,ol){width:100%!important;max-width:100%!important;min-width:0!important;grid-column:1/-1!important;grid-template-columns:minmax(0,1fr)!important;justify-self:start!important;text-align:left!important}
</style>`;

/** Destaca as últimas palavras dos títulos principais com a cor de acento. */
const ACCENT_STOPWORDS = /^(de|da|do|das|dos|e|a|o|as|os|em|no|na|para|com|que|um|uma|por|the|and|of|to|for|your|you)$/i;
function highlightKeyText(html: string) {
  if (!html || /class=["'][^"']*nx-accent/i.test(html)) return html;
  return html.replace(/<(h1|h2)\b([^>]*)>([\s\S]*?)<\/\1>/gi, (full, tag, attrs, inner) => {
    if (/<[a-z]/i.test(inner)) return full;
    const text = inner.replace(/\s+/g, " ").trim();
    if (!text) return full;
    const words = text.split(" ");
    if (words.length < 3) return full;
    let take = 1;
    if (words.length >= 5 && ACCENT_STOPWORDS.test(words[words.length - 2] ?? "")) take = 2;
    const head = words.slice(0, words.length - take).join(" ");
    const accent = words.slice(words.length - take).join(" ");
    return `<${tag}${attrs}>${head} <span class="nx-accent">${accent}</span></${tag}>`;
  });
}

function isEditorialImage(tag: string) {
  const src = tag.match(/\bsrc\s*=\s*["']([^"']*)["']/i)?.[1] ?? "";
  const attrs = `${tag} ${src}`;
  return !isAvatarOrBrandImage(src) && !/\b(?:logo|favicon|icon|avatar|author|person|testimonial)\b/i.test(attrs);
}

/** Detecta o tipo semântico de uma seção pelo conteúdo/atributos. */
function detectSectionKind(section: string): string | null {
  const explicitKind = section.match(/\s(?:data-section|data-kind|data-nx-section-kind|data-nx-tokens)\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase() ?? "";
  if (/^(?:services|servicos|serviços)$/.test(explicitKind)) return "services";
  if (/^(?:pricing|prices|precos|preços|valores|plans|planos)$/.test(explicitKind)) return "pricing";
  if (/^(?:faq|questions|perguntas)$/.test(explicitKind)) return "faq";
  if (/^(?:location|localizacao|localização|hours|horarios|horários)$/.test(explicitKind)) return "location";
  if (/^(?:benefits|beneficios|benefícios|features|diferenciais)$/.test(explicitKind)) return "benefits";
  if (/^(?:process|processo|steps|passos|how-it-works)$/.test(explicitKind)) return "process";
  if (/^(?:about|sobre|historia|história|quem-somos)$/.test(explicitKind)) return "about";
  if (/^(?:stats|statistics|resultados|números|numeros)$/.test(explicitKind)) return "stats";
  if (/^(?:gallery|galeria|portfolio|portfólio)$/.test(explicitKind)) return "gallery";
  if (/^(?:team|equipe)$/.test(explicitKind)) return "team";
  if (/^(?:contact|contato|cta|conversion)$/.test(explicitKind)) return explicitKind === "cta" || explicitKind === "conversion" ? "cta" : "contact";
  if (explicitKind === "testimonials") return "testimonials";
  const id = section.match(/\sid\s*=\s*["']([^"']*)["']/i)?.[1] ?? "";
  if (/servi(c|ç)os?|products?|produtos?|offers?|ofertas?/i.test(id)) return "services";
  if (/pre(c|ç)os?|valores?|pricing|plans?|planos?/i.test(id)) return "pricing";
  if (/faq|duvidas|dúvidas|questions?|perguntas?/i.test(id)) return "faq";
  if (/location|localiza(c|ç)(a|ã)o|endere(c|ç)o|horarios?|horários?|onde-estamos/i.test(id)) return "location";
  if (/benefits?|beneficios?|benefícios?|features?|diferenciais?/i.test(id)) return "benefits";
  if (/process|processo|steps?|passos?|como-funciona/i.test(id)) return "process";
  if (/about|sobre|hist[oó]ria|quem-somos/i.test(id)) return "about";
  if (/depoimentos?|testimonials?|avalia(c|ç)(o|õ)es/i.test(id)) return "testimonials";
  if (/resultados?|estat[ií]sticas?|n[uú]meros?/i.test(id)) return "stats";
  if (/galeria|portfolio|portf[oó]lio/i.test(id)) return "gallery";
  if (/equipe|team/i.test(id)) return "team";
  if (/contato|contact/i.test(id)) return "contact";
  const heading = section.match(/<h[1-6][^>]*>[\s\S]*?<\/h[1-6]>/i)?.[0] ?? "";
  const headingText = heading.replace(/<[^>]+>/g, " ").toLowerCase();
  if (/servi(c|ç)os?|o que (?:fazemos|oferecemos)|produtos?|ofertas?|valores? e servi(c|ç)os?/i.test(headingText)) return "services";
  if (/pre(c|ç)os?|valores?|tabela de pre(c|ç)os?|planos?/i.test(headingText)) return "pricing";
  if (/d[uú]vidas|perguntas? frequentes|faq|como fa(c|ç)o|quanto custa/i.test(headingText)) return "faq";
  if (/onde estamos|localiza(c|ç)(a|ã)o|endere(c|ç)o|hor[aá]rios?|como chegar/i.test(headingText)) return "location";
  if (/benef[ií]cios?|diferenciais?|vantagens?|por que escolher/i.test(headingText)) return "benefits";
  if (/como funciona|processo|passos?|etapas?|jornada/i.test(headingText)) return "process";
  if (/sobre(?:\s+(?:a|o))?|nossa hist[oó]ria|quem somos|conhe[cç]a/i.test(headingText)) return "about";
  if (/depoimentos?|o que dizem|quem j[áa] usou|falam os|avalia(c|ç)(o|õ)es|clientes satisfeitos/i.test(headingText)) {
    return "testimonials";
  }
  if (/resultados?|estat[ií]sticas?|n[uú]meros? que|em n[uú]meros/i.test(headingText)) return "stats";
  if (/galeria|portf[oó]lio|trabalhos selecionados/i.test(headingText)) return "gallery";
  if (/equipe|nosso time|quem atende/i.test(headingText)) return "team";
  if (/fale conosco|entre em contato|contato/i.test(headingText)) return "contact";
  return null;
}

/**
 * Organização final comum a IA e fallback. É deliberadamente idempotente para
 * também corrigir versões antigas no carregamento, sem regravar o conteúdo.
 */
/** Seções genéricas de "espaço/ambiente e experiência" são removidas por completo. */
const BANNED_SECTION_HEADING = /(?:o\s+)?(?:espac|ambient)[^<]{0,30}(?:e\s+a?\s*)?experi[eê]nc/i;
/** Seções genéricas de galeria ("Trabalhos e ambiente") também são banidas. */
const BANNED_GALLERY_HEADING = /trabalhos?\s+e\s+ambiente/i;

function stripBannedSections(html: string) {
  return html.replace(/<section\b[^>]*>[\s\S]*?<\/section>/gi, (section) => {
    const heading = section.match(/<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>/i)?.[1] ?? "";
    const text = heading.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (BANNED_SECTION_HEADING.test(text) || BANNED_GALLERY_HEADING.test(text)) return "";
    // Grade de galeria genérica do fallback ("Galeria / Trabalhos e ambiente").
    if (/data-section=["']gallery["']/i.test(section) && /nx-gallery/i.test(section)) return "";
    return section;
  });
}

const TEXT_ONLY_SECTION_KINDS = new Set(["benefits", "process", "faq", "location"]);

/** Remove a mídia dessas áreas antes de montar o banco editorial. Assim, uma
 * foto retirada delas não reaparece posteriormente em outra parte do site. */
function stripTextOnlySectionMedia(html: string) {
  return html.replace(/<section\b[^>]*>[\s\S]*?<\/section>/gi, (section) => {
    const kind = detectSectionKind(section);
    if (!kind || !TEXT_ONLY_SECTION_KINDS.has(kind)) return section;
    return section
      .replace(/<figure\b[^>]*>[\s\S]*?<\/figure>/gi, "")
      .replace(/<picture\b[^>]*>[\s\S]*?<\/picture>/gi, "")
      .replace(/<img\b[^>]*>/gi, "");
  });
}

/** Serviços com preço já são a tabela de valores. Remove a seção duplicada de
 * pricing que deixava a página longa e repetitiva. */
function stripRedundantPricingSections(html: string) {
  const sections = html.match(/<section\b[^>]*>[\s\S]*?<\/section>/gi) ?? [];
  const serviceHasPrice = sections.some((section) => detectSectionKind(section) === "services" && /R\$\s?\d/.test(plainText(section)));
  if (!serviceHasPrice) return html;
  return html.replace(/<section\b[^>]*>[\s\S]*?<\/section>/gi, (section) => (detectSectionKind(section) === "pricing" ? "" : section));
}

/** Atualiza sites já criados: a segunda parte de “Sobre” ocupa a antiga área
 * de passos. Quando não existe uma segunda parte real, a área é removida. */
/* ═══ V49 — SANEAMENTO DE BLOCOS DEGENERADOS ═══
 * Três defeitos nunca podem chegar a um site, em qualquer nicho:
 * 1. texto repetido idêntico dentro da mesma seção;
 * 2. seção "casca" (título + um item curtíssimo, ou nada);
 * 3. lista de conteúdo preenchida com itens de menu/fragmentos sem sentido.
 */
const NAV_LABEL_RE =
  /^(in[ií]cio|home|sobre|sobre n[óo]s|quem somos|servi[cç]os?|produtos?|contato|contate-nos|fale conosco|depoimentos?|galeria|blog|faq|d[úu]vidas|pre[cç]os?|planos?|menu|topo|agendar|agende)$/i;

function plainText(html: string) {
  return html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

/** Fragmento: texto curto, sem verbo/pontuação, começando em minúscula. */
function isFragmentItem(text: string) {
  if (!text) return true;
  if (NAV_LABEL_RE.test(text)) return true;
  const words = text.split(" ").filter(Boolean);
  if (words.length <= 6 && /^[a-zà-ÿ]/.test(text) && !/[.!?:%]|R\$|\d/.test(text)) return true;
  return false;
}

function dedupeRepeatedText(section: string) {
  const seen = new Set<string>();
  return section.replace(/<(p|li|h3|h4)\b([^>]*)>([\s\S]*?)<\/\1>/gi, (full, _tag, _attrs, inner) => {
    const key = plainText(inner).toLowerCase();
    if (!key) return full;
    if (seen.has(key)) return "";
    seen.add(key);
    return full;
  });
}

function stripDegenerateBlocks(html: string) {
  return html.replace(/<section\b[^>]*>[\s\S]*?<\/section>/gi, (rawSection) => {
    let section = dedupeRepeatedText(rawSection);

    // Itens de menu ou fragmentos jamais viram cards/listas de conteúdo.
    const protectedSection = /data-(?:section|nx-section-kind)=["'](?:services|menu|pricing|team|testimonials|process|benefits|faq|location|contact)["']/i.test(section);
    const itemRe = /<(li|article)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
    const items = section.match(itemRe) ?? [];
    if (items.length >= 2) {
      const cleaned = section.replace(itemRe, (full, _t, _a, inner) => {
        const text = plainText(inner);
        return !protectedSection && isFragmentItem(text) ? "" : full;
      });
      const remaining = cleaned.match(itemRe) ?? [];
      // Sobrou lixo ou quase nada: a área inteira deixa de existir.
      if (!protectedSection && (remaining.length === 0 || (items.length >= 3 && remaining.length < 2))) return "";
      section = cleaned;
    }

    // Seção casca: praticamente sem conteúdo além do título.
    const heading = section.match(/<h[1-6]\b[^>]*>[\s\S]*?<\/h[1-6]>/gi)?.join(" ") ?? "";
    const body = plainText(section.replace(/<h[1-6]\b[^>]*>[\s\S]*?<\/h[1-6]>/gi, ""));
    const hasMedia = /<(img|iframe|video)\b/i.test(section);
    const hasForm = /<(form|input|textarea|a|button)\b/i.test(section);
    if (!protectedSection && heading && !hasMedia && !hasForm && body.length < 40) return "";

    return section;
  });
}

const HERO_BG_STYLE_ID = "nexora-hero-bg";

type SiteBackground = { layers: string; tone: "dark" | "light"; position: string };

function hexToRgbTriplet(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  let h = m[1]!;
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Luminância relativa (WCAG) — decide se o fundo é claro ou escuro. */
function luminanceOf(hex: string): number | null {
  const rgb = hexToRgbTriplet(hex);
  if (!rgb) return null;
  const [r, g, b] = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function findColorVar(html: string, names: string[]): string | null {
  for (const name of names) {
    const value = html.match(new RegExp(`--${name}\\s*:\\s*(#[0-9a-f]{3,8})`, "i"))?.[1];
    if (value) return value;
  }
  return null;
}

/** Cor de destaque do próprio site (nunca inventa paleta nova quando existe). */
function siteAccentColor(html: string): string {
  return findColorVar(html, ["nx-primary", "primary", "nx-accent", "accent", "brand"]) ?? "#3f6fd8";
}

/** Tom do site declarado no CSS; na dúvida, escuro (padrão cinematográfico). */
function siteTone(html: string): "dark" | "light" {
  const bg =
    findColorVar(html, ["nx-surface", "background", "bg", "surface"]) ??
    html.match(/body\s*{[^}]*background(?:-color)?\s*:\s*(#[0-9a-f]{3,8})/i)?.[1] ??
    null;
  const lum = bg ? luminanceOf(bg) : null;
  if (lum === null) return "dark";
  return lum > 0.5 ? "light" : "dark";
}

/** FUNDOS — todo site ganha fundo COM PRESENÇA VISUAL. Sem foto de catálogo,
 *  gera-se uma cena ambiente derivada da própria paleta do projeto.
 *  APRENDIZADO: fundo "quase branco" chapado = site sem graça. Proibido. */
function ambientBackground(html: string): SiteBackground {
  const tone = siteTone(html);
  const accent = siteAccentColor(html);
  const layers =
    tone === "light"
      ? `radial-gradient(1400px 900px at 8% -10%, color-mix(in oklab, ${accent} 42%, transparent), transparent 60%),` +
        `radial-gradient(1100px 760px at 102% 4%, color-mix(in oklab, ${accent} 30%, transparent), transparent 58%),` +
        `radial-gradient(900px 700px at 50% 108%, color-mix(in oklab, ${accent} 24%, transparent), transparent 62%),` +
        `linear-gradient(180deg,#f7f5f1 0%,#eceff5 48%,#e2e7f0 100%)`
      : `radial-gradient(1400px 900px at 8% -10%, color-mix(in oklab, ${accent} 52%, transparent), transparent 60%),` +
        `radial-gradient(1100px 760px at 102% 4%, color-mix(in oklab, ${accent} 34%, transparent), transparent 58%),` +
        `radial-gradient(900px 700px at 50% 108%, color-mix(in oklab, ${accent} 26%, transparent), transparent 62%),` +
        `linear-gradient(180deg,#0b0e14 0%,#080a0f 60%,#05070a 100%)`;
  return { layers, tone, position: "50% 0%" };
}

function heroBackgroundStyle(bg: SiteBackground) {
  const light = bg.tone === "light";
  // BOM SENSO DE CONTRASTE — fundo claro exige texto escuro; fundo escuro,
  // texto claro. Nunca texto claro sobre fundo claro (ilegível).
  const pageBase = light ? "#e8edf1" : "#0b0d10";
  const strong = light ? "#17202a" : "#f7f3ea";
  const soft = light ? "rgba(23,32,42,.82)" : "rgba(247,243,234,.84)";
  const bandTint = light ? "rgba(248,250,252,.68)" : "rgba(11,13,16,.58)";
  const cardBg = light ? "rgba(248,250,252,.82)" : "rgba(17,20,24,.82)";
  const cardBorder = light ? "rgba(23,32,42,.15)" : "rgba(247,243,234,.16)";
  return `<style id="${HERO_BG_STYLE_ID}">` +
    `html{background:${pageBase}}` +
    `body{--nx-page-text:${strong};--nx-page-soft:${soft};--nx-band:${bandTint};--nx-card-bg:${cardBg};--nx-card-text:${strong};--nx-card-border:${cardBorder};background:transparent!important;color:${strong}!important}` +
    `body::before{content:"";position:fixed;inset:0;z-index:-1;background-image:${bg.layers};background-size:cover;background-position:${bg.position};background-repeat:no-repeat}` +
    `body>*,main,main>section,header,footer{background-color:transparent!important;background-image:none!important}` +
    `main>section{position:relative}` +
    `main>section:nth-of-type(even){background-color:transparent!important}` +
    // LEGIBILIDADE INEGOCIÁVEL — sobrescreve cor inline, gradiente em texto e
    // truques de background-clip que apagavam títulos em fundo claro.
    `main h1,main h2,main h3,main h4,main h5,header a,header span,footer a,footer p,footer h3,footer h4{color:${strong}!important;-webkit-text-fill-color:${strong}!important;background:none!important;-webkit-background-clip:border-box!important;background-clip:border-box!important;text-shadow:0 1px 18px rgba(0,0,0,.16)!important}` +
    `main p,main li,main span,main dd,main dt,footer li,footer span{color:${soft}!important;-webkit-text-fill-color:${soft}!important;opacity:1!important}` +
    `main a[class*="btn"],main button,main .btn,main [role="button"]{-webkit-text-fill-color:currentColor!important}` +
    `main>section[data-nx-hero-bg="true"]{min-height:clamp(30rem,84vh,54rem);display:flex;flex-direction:column;justify-content:center}` +
    `</style>`;
}




export function organizeSiteHtml(html: string, maxEditorialImages = Number.POSITIVE_INFINITY, extraImages: string[] = [], heroBackground?: HeroBackground | null) {
  if (!html) return html;
  if (/data-app=["']/.test(html)) return html;
  // Remove a distribuição anterior antes de recalcular. Isso torna o reparo
  // idempotente também para versões persistidas que já passaram por qualquer
  // organização anterior. O CSS antigo precisa sair antes da versão atual.
  let out = stripRedundantPricingSections(stripTextOnlySectionMedia(html))
    .replace(LEGACY_ORGANIZATION_STYLE_RE, "")
    .replace(/<figure\b[^>]*data-nx-organized-media=["']true["'][^>]*>[\s\S]*?<\/figure>/gi, "")
    .replace(/<figure\b[^>]*data-nx-hero-media=["']true["'][^>]*>[\s\S]*?<\/figure>/gi, "");

  const siteImageLimit = Math.min(5, Number.isFinite(maxEditorialImages) ? Math.max(0, Math.floor(maxEditorialImages)) : 5);
  let nativeEditorialIndex = 0;
  // O limite vale também para HTML vindo do motor generativo. A marcação mantém
  // o reparo idempotente e o CSS existente remove a mídia excedente sem tocar no texto.
  out = out.replace(/<img\b[^>]*>/gi, (tag) => {
    if (!isEditorialImage(tag)) return tag;
    nativeEditorialIndex += 1;
    if (nativeEditorialIndex <= siteImageLimit) return tag.replace(/\sdata-nx-pruned=["'][^"']*["']/i, "");
    return /data-nx-pruned=/i.test(tag) ? tag : tag.replace(/<img\b/i, '<img data-nx-pruned="true"');
  });

  const editorialTags = (out.match(/<img\b(?![^>]*data-nx-pruned=["']true["'])[^>]*>/gi) ?? [])
    .filter(isEditorialImage)
    .map((tag) => tag.replace(/\sdata-nx-pruned=["'][^"']*["']/i, "").replace(/\sdata-nx-hero-image=["'][^"']*["']/i, ""));
  const uniqueEditorialTags = editorialTags.filter((tag, index, all) => {
    const src = tag.match(/\bsrc\s*=\s*["']([^"']*)["']/i)?.[1] ?? tag;
    return all.findIndex((candidate) => (candidate.match(/\bsrc\s*=\s*["']([^"']*)["']/i)?.[1] ?? candidate) === src) === index;
  });

  const usedSrc = new Set(
    uniqueEditorialTags.map((tag) => tag.match(/\bsrc\s*=\s*["']([^"']*)["']/i)?.[1] ?? ""),
  );
  // Complemento com o banco de imagens do projeto/nicho para garantir o mínimo
  // de 3 imagens distintas, sem repetir a mesma foto.
  const complement = extraImages
    .filter((url) => url && !usedSrc.has(url) && !isAvatarOrBrandImage(url))
    .map((url) => `<img src="${url}" alt="" loading="lazy" decoding="async" onerror="${HIDE_ON_ERROR}">`);

  // FUNDOS — quando o nicho tem fundo cinematográfico no catálogo, o hero vira
  // full-bleed (foto de fundo + overlay + texto à esquerda) E TAMBÉM ganha uma
  // imagem editorial ao lado do título (lado direito), como nos heroes split.
  const useHeroBackground = !!heroBackground && /<section\b/i.test(out);
  const sections = out.match(/<section\b[^>]*>[\s\S]*?<\/section>/gi) ?? [];
  const firstSection = sections[0] ?? "";
  const hasHeroEditorial = (firstSection.match(/<img\b[^>]*>/gi) ?? []).some(isEditorialImage);
  const heroImage = hasHeroEditorial ? null : complement.shift() ?? null;
  const pool = complement;
  const eligibleCount = Math.max(0, sections.length - 1);
  // Uma mídia editorial a cada duas áreas, no máximo quatro inserções. Imagens
  // já renderizadas permanecem onde nasceram e não entram nesse orçamento.
  const existingCount = uniqueEditorialTags.length;
  const requestedBudget = Math.min(
    Math.max(0, siteImageLimit - existingCount - (heroImage ? 1 : 0)),
    Math.ceil(eligibleCount / 2),
  );
  const wanted = Math.min(requestedBudget, eligibleCount, pool.length);
  const bodyImages: string[] = [];
  if (pool.length) for (let k = 0; k < wanted; k += 1) bodyImages.push(pool[k % pool.length]!);
  const budget = bodyImages.length;
  const targetIndexes = new Set<number>();
  const aboutIndex = sections.findIndex((section, index) => index > 0 && detectSectionKind(section) === "about");
  if (aboutIndex > 0 && budget > 0) targetIndexes.add(aboutIndex);
  for (let k = 0; k < budget; k += 1) {
    const target = budget === 1
      ? 1 + Math.floor((eligibleCount - 1) / 2)
      : 1 + Math.round((k * (eligibleCount - 1)) / (budget - 1));
    targetIndexes.add(target);
  }
  // “Sobre” tem prioridade sobre uma posição genérica quando o orçamento de
  // mídia é curto, sem aumentar a quantidade total de imagens da página.
  while (targetIndexes.size > budget) {
    const removable = [...targetIndexes].reverse().find((index) => index !== aboutIndex);
    if (removable === undefined) break;
    targetIndexes.delete(removable);
  }
  const totalImages = (heroImage ? 1 : 0) + budget;
  let sectionIndex = -1;
  let imageIndex = 0;
  out = out.replace(/<section\b[^>]*>[\s\S]*?<\/section>/gi, (section) => {
    sectionIndex += 1;
    const sectionKind = detectSectionKind(section);
    let sectionWithKind = sectionKind
      ? /\sdata-nx-section-kind=/i.test(section)
        ? section
        : section.replace(/<section\b/i, `<section data-nx-section-kind="${sectionKind}"`)
      : section;
    if (sectionKind === "location") {
      sectionWithKind = sectionWithKind.replace(
        /(<h[1-6]\b[^>]*>)\s*Onde\s+estamos\s+e\s+hor[aá]rios\s*(<\/h[1-6]>)/i,
        "$1Onde estamos<br>e horários$2",
      );
    }
    if (sectionIndex === 0) {
      // O renderer principal já entrega um hero com mídia própria. Marque essa
      // mídia em vez de escondê-la ou duplicá-la com uma imagem do banco.
      if (hasHeroEditorial) {
        let markedNative = sectionWithKind.replace(/<img\b(?![^>]*data-nx-hero-image)/i, '<img data-nx-hero-image="true"');
        if (/<figure\b/i.test(markedNative)) {
          markedNative = markedNative.replace(/<figure\b(?![^>]*data-nx-hero-media)/i, '<figure data-nx-hero-media="true"');
        }
        sectionWithKind = markedNative;
      }
      if (/\sdata-nx-hero-cover=["']true["']/i.test(sectionWithKind)) {
        // Capa institucional: a foto vira fundo total com máscara escura.
        const src = heroImage?.match(/\ssrc=["']([^"']+)["']/i)?.[1] ?? bodyImages[0]?.match(/\ssrc=["']([^"']+)["']/i)?.[1];
        if (!src) return sectionWithKind;
        return sectionWithKind.replace(
          /<section\b/i,
          `<section style="background-image:linear-gradient(rgba(0,0,0,.6),rgba(0,0,0,.6)),url('${src.replace(/'/g, "%27")}')"`,
        );
      }
      if (useHeroBackground) {
        // Marca a primeira seção como hero de fundo (imagem/overlay vivem no
        // <style> dedicado, idempotente) e encaixa a imagem editorial ao lado
        // do título — o grid do hero split já está no estilo de organização.
        const marked = /\sdata-nx-hero-bg=/i.test(sectionWithKind)
          ? sectionWithKind
          : sectionWithKind.replace(/<section\b/i, '<section data-nx-hero-bg="true"');
        if (!heroImage) return marked;
        const heroImg = heroImage.replace(/<img\b/i, '<img data-nx-hero-image="true"');
        return marked.replace(/<\/section>\s*$/i, `<figure data-nx-hero-media="true">${heroImg}</figure></section>`);
      }
      if (!heroImage) return sectionWithKind;
      const heroImg = heroImage.replace(/<img\b/i, '<img data-nx-hero-image="true"');
      return sectionWithKind.replace(/<\/section>\s*$/i, `<figure data-nx-hero-media="true">${heroImg}</figure></section>`);
    }
    // Benefícios, passos, perguntas e localização nunca recebem imagem: são
    // blocos de texto em largura total, da esquerda à direita.
    if (sectionKind && TEXT_ONLY_SECTION_KINDS.has(sectionKind)) return sectionWithKind;
    if (!targetIndexes.has(sectionIndex)) return sectionWithKind;
    const image = bodyImages[imageIndex];
    const current = imageIndex;
    imageIndex += 1;
    if (!image) return sectionWithKind;
    const organizedImage = image
      .replace(/\sdata-nx-pruned=["'][^"']*["']/i, "")
      .replace(/<img\b/i, '<img data-nx-organized-image="true"');
    // Hero à direita; corpo começa com texto à esquerda/imagem à direita e
    // depois alterna. Coleções mantêm mídia abaixo para não criar colunas vazias.
    // DEPOIMENTOS: imagem editorial sempre fica ABAIXO dos cards para evitar
    // espaço vazio e manter os depoimentos enfileirados um ao lado do outro.
    const isTestimonials = sectionKind === "testimonials";
    // Seções de cards (serviços/ofertas): imagem SEMPRE à direita, cards à esquerda.
    // V49: seções com cards NUNCA viram split — a imagem vai abaixo, em largura
    // total. Split lateral com cards criava coluna fantasma vazia.
    const hasCards = /class=["'][^"']*(?:^|\s)(?:nx-cards|cards|card)(?:\s|$)[^"']*["']/i.test(sectionWithKind);
    const side = isTestimonials || hasCards
      ? "below"
      : current % 2 === 0
        ? "right"
        : "left";
    return sectionWithKind.replace(/<\/section>\s*$/i, `<figure data-nx-organized-media="true" data-nx-media-side="${side}">${organizedImage}</figure></section>`);
  });
  out = /<\/head>/i.test(out) ? out.replace(/<\/head>/i, `${ORGANIZATION_STYLE}</head>`) : `${ORGANIZATION_STYLE}${out}`;
  // FUNDOS — todo site recebe fundo (idempotente): foto de catálogo quando o
  // nicho tem uma, cena ambiente derivada da paleta do projeto caso contrário.
  const existingHeroBg = out.match(new RegExp(`<style id=["']${HERO_BG_STYLE_ID}["']>[\\s\\S]*?<\\/style>`, "i"));
  const background: SiteBackground = heroBackground && useHeroBackground
    ? { layers: `${heroBackground.overlay},url("${heroBackground.url}")`, tone: heroBackground.tone, position: "50% 100%" }
    : ambientBackground(existingHeroBg ? out.replace(existingHeroBg[0], "") : out);
  const heroStyle = heroBackgroundStyle(background);
  out = existingHeroBg
    ? out.replace(existingHeroBg[0], heroStyle)
    : /<\/head>/i.test(out)
      ? out.replace(/<\/head>/i, `${heroStyle}</head>`)
      : `${heroStyle}${out}`;

  return applyResponsiveComposition(highlightKeyText(out));
}


export function sanitizeImageUrl(url: string) {
  if (!url) return FALLBACK_IMAGE;
  if (BAD_URL_RE.test(url)) return FALLBACK_IMAGE;
  return url;
}

function ensureImgSafety(tag: string) {
  let out = tag;
  if (!/\bonerror\s*=/i.test(out)) out = out.replace(/<img\b/i, `<img onerror="${HIDE_ON_ERROR}"`);
  if (!/\bdecoding\s*=/i.test(out)) out = out.replace(/<img\b/i, `<img decoding="async"`);
  if (!/\bloading\s*=/i.test(out)) out = out.replace(/<img\b/i, `<img loading="lazy"`);
  return out;
}

function normalized(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function detectCuratedPack(value: string) {
  const t = normalized(value);
  if (/\b(curso|mentoria|treinamento|aula|infoproduto)\b/.test(t) && /\b(venda|vendas|vender|sales|dinheiro|dolar|lucro|faturamento|receita|renda|reais|ganhar)\b/.test(t)) return "curso_vendas";
  if (/\b(culinaria|cozinha|chef|receita|gastronomia|cooking|kitchen)\b/.test(t)) return "culinaria";
  if (/\bbarbearia|barber|barbeiro\b/.test(t)) return "barbearia";
  if (/\brestaurante|restaurant|gourmet|pizzaria|cafeteria\b/.test(t)) return "restaurante";
  if (/\bpet\b|petshop|veterin|cachorro|gato/.test(t)) return "pet";
  if (/\bacademia|gym|fitness|treino|musculacao/.test(t)) return "academia";
  if (/\bclinica|clinic|dentista|medic|odontolog/.test(t)) return "clinica";
  if (/\badvogad|advocacia|juridic|lawyer|law firm/.test(t)) return "advogado";
  if (/\bimobili|imov|real estate|corretor/.test(t)) return "imobiliaria";
  if (/\becommerce|e-commerce|loja online|loja virtual|checkout|produto/.test(t)) return "ecommerce";
  if (/\bagencia|marketing digital|trafego/.test(t)) return "agencia";
  if (/\bsaas|software|dashboard|plataforma/.test(t)) return "saas";
  if (/\bcurso|mentoria|treinamento|aula|infoproduto/.test(t)) return "curso";
  return null;
}

function imagePool(allowedImages: string[], _context: string, _html: string) {
  // Não usar packs curados como pool obrigatório: imagens do usuário são preservadas.
  // Packs só servem como fallback quando allowedImages estiver vazio e a URL for detectada como quebrada.
  return { pack: null as string | null, pool: allowedImages.filter(Boolean) };
}

function fallbackPack(context: string, html: string) {
  const p = detectCuratedPack(`${context} ${html}`);
  return p ? CURATED_IMAGE_PACKS[p] : [];
}


function isAvatarOrBrandImage(src: string) {
  return src.startsWith("data:image/") || /pravatar\.cc|dicebear\.com|avatar|favicon/i.test(src);
}

export function repairSiteHtmlImages(html: string, allowedImages: string[] = [], context = "") {
  if (/data-app=["']/.test(html)) return html;
  const { pool } = imagePool(allowedImages, context, html);
  const fbPack = fallbackPack(context, html);
  const replacements = pool.length ? pool : fbPack;
  let i = 0;
  const nextPoolImage = () => replacements[i++ % replacements.length] || FALLBACK_IMAGE;
  const nonFashion = NON_FASHION_HINT_RE.test(context) || NON_FASHION_HINT_RE.test(html);
  const isOffNiche = (s: string) => nonFashion && OFF_NICHE_RE.test(s);
  return html.replace(/url\((['"]?)(https?:\/\/[^)'"\s]+|\/api\/public\/site-image\?[^)'"\s]+)\1\)/gi, (full, quote, src) => {
    if (BAD_URL_RE.test(src) || isOffNiche(src)) return `url(${quote}${nextPoolImage()}${quote})`;
    return full;
  }).replace(/<img\b[^>]*>/gi, (tag) => {
    let next = tag.match(/\bsrc\s*=\s*["']([^"']*)["']/i)?.[1]?.trim() ?? "";
    const alt = tag.match(/\balt\s*=\s*["']([^"']*)["']/i)?.[1] ?? "";
    const offNiche = isOffNiche(`${next} ${alt}`);
    if (!next || BAD_URL_RE.test(next) || offNiche) {
      next = nextPoolImage();
      tag = /\bsrc\s*=\s*["'][^"']*["']/i.test(tag)
        ? tag.replace(/\bsrc\s*=\s*["'][^"']*["']/i, `src="${next}"`)
        : tag.replace(/<img\b/i, `<img src="${next}"`);
      if (/\bsrcset\s*=/i.test(tag)) {
        tag = tag.replace(/\bsrcset\s*=\s*["'][^"']*["']/i, `srcset="${next}"`);
      }
    }
    return ensureImgSafety(tag);
  });
}

export function sanitizeSiteHtmlImages(html: string, allowedImages: string[] = [], context = "") {
  if (/data-app=["']/.test(html)) return html;
  const { pool } = imagePool(allowedImages, context, html);
  const fbPack = fallbackPack(context, html);
  const replacements = pool.length ? pool : fbPack;
  let i = 0;
  const nextPoolImage = () => replacements[i++ % replacements.length] || FALLBACK_IMAGE;
  const nonFashion = NON_FASHION_HINT_RE.test(context) || NON_FASHION_HINT_RE.test(html);
  // 1) Substitui <img> apenas quando URL for inválida ou claramente fora do nicho.
  let out = html.replace(/<img\b[^>]*>/gi, (tag) => {
    const src = tag.match(/\bsrc\s*=\s*["']([^"']+)["']/i)?.[1] ?? "";
    const alt = tag.match(/\balt\s*=\s*["']([^"']*)["']/i)?.[1] ?? "";
    const off = nonFashion && OFF_NICHE_RE.test(`${src} ${alt}`);
    if (BAD_URL_RE.test(src) || off) {
      const next = nextPoolImage();
      tag = tag.replace(/\bsrc\s*=\s*["'][^"']*["']/i, `src="${next}"`);
      if (/\bsrcset\s*=/i.test(tag)) tag = tag.replace(/\bsrcset\s*=\s*["'][^"']*["']/i, `srcset="${next}"`);
    }
    return ensureImgSafety(tag);
  });
  // 2) Limpa URLs quebradas cruas em style/srcset/etc.
  out = out
    .replace(/https?:\/\/loremflickr\.com\/[^"'\s)<>]+/gi, "")
    .replace(/https?:\/\/image\.pollinations\.ai\/prompt\/[^"'\s)<>]+/gi, "")
    .replace(/https?:\/\/via\.placeholder\.com\/[^"'\s)<>]+/gi, "")
    .replace(/https?:\/\/images\.unsplash\.com\/photo-X+[^"'\s)<>]*/gi, "");
  // FUNDOS — nicho com fundo cinematográfico (ex.: barbearia) usa o hero de
  // fundo do catálogo; as palavras continuam vindo do prompt/usuário.
  // Estilos/scripts já injetados (incluindo o fundo escolhido antes) NÃO podem
  // influenciar a nova escolha — caso contrário o hash mudaria a cada carga e o
  // fundo ficaria oscilando. Por isso são removidos antes de casar o nicho.
  const heroBg = matchHeroBackground(
    context,
    html
      .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
      .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  );
  return applyHamburgerNav(organizeSiteHtml(out, 5, replacements.length ? replacements : fbPack, heroBg));

}
