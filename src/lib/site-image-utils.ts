import { matchHeroBackground, type HeroBackground } from "./hero-backgrounds";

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

const ORGANIZATION_STYLE_ID = "nexora-layout-organization-v42";
const ORGANIZATION_STYLE = `<style id="${ORGANIZATION_STYLE_ID}">
/* V41.4: hero split (título + imagem ao lado), uma mídia por área e hierarquia legível. */
main>section:first-child img:not([data-nx-hero-image="true"]),main>section:first-child picture:has(img:not([data-nx-hero-image="true"])),main>section:first-child figure:not([data-nx-hero-media="true"]),main>section:first-child div:has(>img:only-child:not([data-nx-hero-image="true"])){display:none!important}
main>section:first-child:has(figure[data-nx-hero-media="true"]){display:grid!important;grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr)!important;gap:clamp(1.5rem,4vw,4rem)!important;align-items:center!important}
main>section:first-child:has(figure[data-nx-hero-media="true"])>*:not(figure[data-nx-hero-media="true"]){grid-column:1!important;min-width:0!important}
main>section:first-child figure[data-nx-hero-media="true"]{display:block!important;grid-column:2!important;grid-row:1/-1!important;width:100%!important;margin:0!important;overflow:hidden}
main>section:first-child figure[data-nx-hero-media="true"] img{display:block!important;width:100%!important;height:clamp(18rem,44vw,36rem)!important;object-fit:cover!important}
main>section:first-child h1{max-width:100%!important;text-wrap:balance;overflow-wrap:break-word}
main section h1,main section h2,main section h3{min-width:0!important;width:auto!important;max-width:100%!important;text-wrap:balance;overflow-wrap:normal!important;word-break:normal!important;hyphens:none!important}
main section h2{display:block!important;line-height:1.1!important;white-space:normal!important;font-size:clamp(1.5rem,3.4vw,2.6rem)!important}
main section h3{line-height:1.18!important}
main section *:has(>h2:first-child),main section *:has(>h3:first-child){width:100%!important;max-width:none!important;min-width:0!important}
main section p,main section li{text-wrap:pretty;overflow-wrap:break-word}
img[data-nx-pruned="true"],picture:has(img[data-nx-pruned="true"]),figure:has(img[data-nx-pruned="true"]),*:has(>img[data-nx-pruned="true"]:only-child){display:none!important}
.img-fallback:has(>img[style*="display: none"]),*:has(>img[style*="display: none"]:only-child),figure.img-fallback,picture.img-fallback{display:none!important}
main section:has(figure[data-nx-organized-media="true"]:not([data-nx-media-side="below"])){display:grid!important;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr)!important;gap:clamp(.85rem,1.8vw,2rem)!important;align-items:center!important}
main section:has(figure[data-nx-organized-media="true"]:not([data-nx-media-side="below"]))>*:not(figure[data-nx-organized-media="true"]){grid-column:1!important;min-width:0!important}
main section:has(figure[data-nx-organized-media="true"]:not([data-nx-media-side="below"])) :is(div,header,article):not(figure){max-width:none!important;width:100%!important;margin-inline:0!important}
main section:has(figure[data-nx-organized-media="true"]:not([data-nx-media-side="below"])) :is(p,li,h2,h3){max-width:none!important;width:auto!important;text-wrap:initial!important;overflow-wrap:break-word}
figure[data-nx-organized-media="true"],figure[data-nx-organized-media="true"][data-nx-media-side="right"]{display:block!important;grid-column:2!important;grid-row:1/-1!important;width:100%!important;margin:0!important;overflow:hidden}
main section:has(figure[data-nx-organized-media="true"][data-nx-media-side="left"])>*:not(figure[data-nx-organized-media="true"]){grid-column:2!important}
figure[data-nx-organized-media="true"][data-nx-media-side="left"]{grid-column:1!important}
figure[data-nx-organized-media="true"][data-nx-media-side="below"]{display:block!important;width:100%!important;margin:clamp(1rem,3vw,2rem) 0 0!important;overflow:hidden}
figure[data-nx-organized-media="true"] img{display:block!important;width:100%!important;height:clamp(16rem,34vw,28rem)!important;object-fit:cover!important}
/* ANTI-COLISÃO: eyebrow nunca pode atravessar o título da seção. */
main section header{display:block!important;position:relative!important}
main section header>span,main section header>p:first-child{display:block!important;position:static!important;max-width:100%!important;min-width:0!important;overflow-wrap:anywhere!important;white-space:normal!important;margin-bottom:.5rem!important}
/* DEPOIMENTOS V42.2: cards em 2 colunas (2x2) e imagem editorial abaixo de tudo. */
main section[data-nx-section-kind="testimonials"]{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:clamp(1rem,2vw,1.5rem)!important;align-items:start!important}
main section[data-nx-section-kind="testimonials"]>*:not(figure){grid-column:1/-1!important;width:100%!important}
main section[data-nx-section-kind="testimonials"]>[data-nx-head],main section[data-nx-section-kind="testimonials"]>h2,main section[data-nx-section-kind="testimonials"]>div:has(>h2){grid-column:1/-1!important}
main section[data-nx-section-kind="testimonials"]>.nx-testimonial-grid,main section[data-nx-section-kind="testimonials"]>[style*="display:grid"],main section[data-nx-section-kind="testimonials"]>div:has(>div:nth-child(2)),main section[data-nx-section-kind="testimonials"]>div>div:has(>div:nth-child(2)){display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:clamp(1rem,2vw,1.5rem)!important}
main section[data-nx-section-kind="testimonials"]>.nx-testimonial-grid>div:nth-child(n+5),main section[data-nx-section-kind="testimonials"]>[style*="display:grid"]>div:nth-child(n+5),main section[data-nx-section-kind="testimonials"]>.nx-testimonial-grid>*:nth-child(n+5),main section[data-nx-section-kind="testimonials"]>[style*="display:grid"]>*:nth-child(n+5){display:none!important}
main section[data-nx-section-kind="testimonials"] figure[data-nx-organized-media="true"][data-nx-media-side="below"]{grid-column:1/-1!important;grid-row:auto!important;width:100%!important;margin:clamp(1.5rem,3vw,2.5rem) 0 0!important}
/* SERVIÇOS: 3 quadrados pequenos, só o título, sem imagem lateral. */
main section[data-nx-section-kind="services"]{display:block!important;text-align:center!important}
main section[data-nx-section-kind="services"] figure,main section[data-nx-section-kind="services"] img,main section[data-nx-section-kind="services"] picture{display:none!important}
main section[data-nx-section-kind="services"] [class*="grid"],main section[data-nx-section-kind="services"] .nx-cards{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:clamp(.75rem,2vw,1.25rem)!important;justify-content:center!important;max-width:min(100%,52rem)!important;margin-inline:auto!important}
main section[data-nx-section-kind="services"] [class*="grid"]>*:nth-child(n+4),main section[data-nx-section-kind="services"] .nx-cards>*:nth-child(n+4){display:none!important}
main section[data-nx-section-kind="services"] [class*="card"],main section[data-nx-section-kind="services"] [class*="grid"]>*{aspect-ratio:1/1!important;display:flex!important;align-items:center!important;justify-content:center!important;padding:clamp(.5rem,1.5vw,1rem)!important;background:rgba(255,255,255,.08)!important;border:1px solid rgba(255,255,255,.18)!important;border-radius:clamp(.6rem,1.2vw,1rem)!important;backdrop-filter:blur(4px)!important}
main section[data-nx-section-kind="services"] [class*="card"] :is(h3,h4),main section[data-nx-section-kind="services"] [class*="grid"]>* :is(h3,h4){font-size:clamp(.85rem,2.2vw,1.15rem)!important;font-weight:700!important;line-height:1.15!important;text-align:center!important;margin:0!important}
main section[data-nx-section-kind="services"] [class*="card"] p,main section[data-nx-section-kind="services"] [class*="grid"]>* p,main section[data-nx-section-kind="services"] [class*="card"] li,main section[data-nx-section-kind="services"] [class*="grid"]>* li{display:none!important}
@media(max-width:560px){main section[data-nx-section-kind="services"] [class*="grid"],main section[data-nx-section-kind="services"] .nx-cards{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:.6rem!important}main section[data-nx-section-kind="services"] [class*="card"],main section[data-nx-section-kind="services"] [class*="grid"]>*{padding:.5rem!important}main section[data-nx-section-kind="services"] [class*="card"] :is(h3,h4),main section[data-nx-section-kind="services"] [class*="grid"]>* :is(h3,h4){font-size:.8rem!important}}
/* CONTATO/LOCALIZAÇÃO: sem imagem, título à esquerda e cards em uma única linha. */
main section[data-nx-section-kind="contact"]{display:block!important;text-align:left!important}
main section[data-nx-section-kind="contact"] figure,main section[data-nx-section-kind="contact"] img,main section[data-nx-section-kind="contact"] picture{display:none!important}
main section[data-nx-section-kind="contact"] :is(h2,h3,p,header,div){text-align:left!important;margin-inline:0!important}
main section[data-nx-section-kind="contact"] [class*="grid"],main section[data-nx-section-kind="contact"] .nx-cards,main section[data-nx-section-kind="contact"] [style*="display:grid"]{display:grid!important;grid-auto-flow:column!important;grid-auto-columns:minmax(0,1fr)!important;grid-template-columns:none!important;gap:clamp(.75rem,1.6vw,1.25rem)!important;align-items:stretch!important}
/* BENEFÍCIOS: em vez de retângulos, uma lista de texto transparente sobre o fundo. */
main section[data-nx-section-kind="benefits"] figure,main section[data-nx-section-kind="benefits"] img,main section[data-nx-section-kind="benefits"] picture{display:none!important}
main section[data-nx-section-kind="benefits"]{display:block!important}
main section[data-nx-section-kind="benefits"] [class*="grid"],main section[data-nx-section-kind="benefits"] .nx-cards,main section[data-nx-section-kind="benefits"] [style*="display:grid"]{display:block!important;grid-template-columns:none!important}
main section[data-nx-section-kind="benefits"] [class*="card"],main section[data-nx-section-kind="benefits"] [class*="grid"]>*,main section[data-nx-section-kind="benefits"] .nx-cards>*{background:transparent!important;border:0!important;box-shadow:none!important;padding:.35rem 0 .35rem 1.75rem!important;position:relative!important;transform:none!important;display:block!important}
main section[data-nx-section-kind="benefits"] [class*="card"]::before,main section[data-nx-section-kind="benefits"] [class*="grid"]>*::before,main section[data-nx-section-kind="benefits"] .nx-cards>*::before{content:"✓";position:absolute!important;left:0;top:.4rem;color:var(--nx-accent,var(--accent,var(--primary,#e0a94a)));font-weight:700}
main section[data-nx-section-kind="benefits"] [class*="card"] :is(h3,h4){font-size:1.05rem!important;font-weight:600!important;margin:0!important}
main section[data-nx-section-kind="benefits"] [class*="card"] p,main section[data-nx-section-kind="benefits"] [class*="grid"]>* p{display:none!important}
@media(max-width:860px){main section [class*="grid"]:not(:has(figure[data-nx-organized-media="true"])){grid-template-columns:minmax(0,1fr)!important}main>section:first-child:has(figure[data-nx-hero-media="true"]),main section:has(figure[data-nx-organized-media="true"]:not([data-nx-media-side="below"])){grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;gap:clamp(1rem,3.5vw,2rem)!important}main>section:first-child:has(figure[data-nx-hero-media="true"])>*:not(figure[data-nx-hero-media="true"]){grid-column:1!important;min-width:0!important}main>section:first-child figure[data-nx-hero-media="true"]{grid-column:2!important;grid-row:1/-1!important}main section:has(figure[data-nx-organized-media="true"]:not([data-nx-media-side="below"]))>*:not(figure[data-nx-organized-media="true"]){grid-column:1!important;min-width:0!important}figure[data-nx-organized-media="true"],figure[data-nx-organized-media="true"][data-nx-media-side="right"]{grid-column:2!important;grid-row:1/-1!important}figure[data-nx-organized-media="true"][data-nx-media-side="left"]{grid-column:1!important}main section:has(figure[data-nx-organized-media="true"][data-nx-media-side="left"])>*:not(figure[data-nx-organized-media="true"]){grid-column:2!important}main>section:first-child figure[data-nx-hero-media="true"] img{height:clamp(12rem,46vw,20rem)!important}main section h2{font-size:clamp(1.35rem,5.2vw,2rem)!important}.nx-cards,.nx-gallery{grid-template-columns:minmax(0,1fr)!important}figure[data-nx-organized-media="true"] img{height:clamp(10rem,32vw,16rem)!important}}
@media(max-width:640px){main section[data-nx-section-kind="testimonials"],main section[data-nx-section-kind="testimonials"]>.nx-testimonial-grid,main section[data-nx-section-kind="testimonials"]>[style*="display:grid"],main section[data-nx-section-kind="testimonials"]>div:has(>div:nth-child(2)),main section[data-nx-section-kind="testimonials"]>div>div:has(>div:nth-child(2)){grid-template-columns:minmax(0,1fr)!important}}
@media(max-width:520px){main>section:first-child:has(figure[data-nx-hero-media="true"]),main section:has(figure[data-nx-organized-media="true"]:not([data-nx-media-side="below"])){grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;gap:clamp(.65rem,3vw,1rem)!important}main>section:first-child:has(figure[data-nx-hero-media="true"])>*:not(figure[data-nx-hero-media="true"]){grid-column:1!important}main>section:first-child figure[data-nx-hero-media="true"]{grid-column:2!important;grid-row:1/-1!important}main section:has(figure[data-nx-organized-media="true"]:not([data-nx-media-side="below"]))>*:not(figure[data-nx-organized-media="true"]){grid-column:1!important}figure[data-nx-organized-media="true"],figure[data-nx-organized-media="true"][data-nx-media-side="right"]{grid-column:2!important;grid-row:1/-1!important}figure[data-nx-organized-media="true"][data-nx-media-side="left"]{grid-column:1!important}main section:has(figure[data-nx-organized-media="true"][data-nx-media-side="left"])>*:not(figure[data-nx-organized-media="true"]){grid-column:2!important}main>section:first-child figure[data-nx-hero-media="true"] img,figure[data-nx-organized-media="true"] img{height:clamp(7rem,38vw,12rem)!important}}

/* V42: camada de acabamento premium (art direction agnóstica de cor). */
main>section{padding-block:clamp(3.5rem,8vw,7rem)}
main>section:first-child{padding-block:clamp(4rem,10vw,8.5rem)}
main>section:not(:has(figure[data-nx-hero-media="true"])):not(:has(figure[data-nx-organized-media="true"]))>*{max-width:min(1200px,92vw);margin-inline:auto}
main>section:has(figure[data-nx-hero-media="true"]),main section:has(figure[data-nx-organized-media="true"]:not([data-nx-media-side="below"])){max-width:min(1200px,92vw);margin-inline:auto}
main section:has(figure[data-nx-hero-media="true"])>*:not(figure),main section:has(figure[data-nx-organized-media="true"])>*:not(figure){width:100%!important;max-width:100%!important;margin-inline:0!important;justify-self:stretch!important}
main h1{font-size:clamp(2.25rem,6.2vw,4.25rem);line-height:1.04;letter-spacing:-.03em;font-weight:800}
main h2{letter-spacing:-.02em;font-weight:750}
main h3{letter-spacing:-.01em;font-weight:650}
main section h1+p,main section h2+p,main section>p{max-width:100%!important;font-size:clamp(1rem,1.4vw,1.15rem);line-height:1.6;opacity:.86;text-wrap:initial}
main section p,main section li{max-width:100%!important;text-wrap:initial}

main section>p+p{margin-top:.85rem}
figure[data-nx-hero-media="true"] img,figure[data-nx-organized-media="true"] img{border-radius:clamp(.9rem,1.6vw,1.5rem);box-shadow:0 24px 60px -28px rgb(0 0 0/.45);transition:transform .5s cubic-bezier(.2,.7,.3,1)}
figure[data-nx-hero-media="true"]:hover img,figure[data-nx-organized-media="true"]:hover img{transform:translateY(-4px) scale(1.012)}
main a[class*="btn"],main a[class*="cta"],main button:not([aria-label]){display:inline-flex;align-items:center;gap:.5rem;padding:.85rem 1.6rem;border-radius:999px;font-weight:650;line-height:1;text-decoration:none;transition:transform .2s ease,box-shadow .2s ease,filter .2s ease}
main a[class*="btn"]:hover,main a[class*="cta"]:hover,main button:not([aria-label]):hover{transform:translateY(-2px);box-shadow:0 14px 30px -14px rgb(0 0 0/.5);filter:brightness(1.05)}
.nx-cards,main section [class*="grid"]{gap:clamp(1rem,2.2vw,1.75rem)}
.nx-cards>*,main section [class*="card"]{border-radius:clamp(.85rem,1.4vw,1.25rem);padding:clamp(1.1rem,2.2vw,1.75rem);border:1px solid color-mix(in oklab,currentColor 12%,transparent);background:color-mix(in oklab,currentColor 4%,transparent);transition:transform .3s ease,border-color .3s ease,box-shadow .3s ease}
.nx-cards>*:hover,main section [class*="card"]:hover{transform:translateY(-4px);border-color:color-mix(in oklab,currentColor 26%,transparent);box-shadow:0 20px 44px -26px rgb(0 0 0/.5)}
main section+section{border-top:1px solid color-mix(in oklab,currentColor 8%,transparent)}
main ul li{line-height:1.6}
main footer{padding-block:clamp(2.5rem,5vw,4rem)}
@media(prefers-reduced-motion:reduce){main *{transition:none!important;transform:none!important}}
.nx-accent{color:var(--nx-accent,var(--accent,var(--primary,#e0a94a)));font-weight:inherit}
main h1 .nx-accent,main h2 .nx-accent{background:linear-gradient(180deg,transparent 62%,color-mix(in oklab,var(--nx-accent,var(--accent,var(--primary,#e0a94a))) 26%,transparent) 62%);padding-inline:.08em;border-radius:.15em}

/* V43 MOBILE ORGANIZATION: mesma organização do desktop, adaptada a uma tela estreita. */
@media(max-width:768px){
  html,body{overflow-x:hidden!important;max-width:100vw!important}
  body{background-attachment:scroll!important}
  main,header,footer,section{max-width:100vw!important}
  main>section{padding-inline:1.25rem!important}
  body>header>*,body>footer>*{padding-inline:1.25rem!important}
  main>section{padding-block:clamp(2.25rem,9vw,3.5rem)!important}
  main>section:first-child{padding-block:clamp(2.5rem,11vw,4rem)!important}
  main>section>*,main section:has(figure[data-nx-hero-media="true"]),main section:has(figure[data-nx-organized-media="true"]:not([data-nx-media-side="below"])){max-width:100%!important;margin-inline:0!important}
  main section [class~="grid"],main section [class$="-grid"],main section [class*="-grid "],main section [style*="display:grid"],main section [style*="display: grid"],.nx-cards,.nx-gallery,.nx-testimonial-grid{display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:1rem!important}
  main section [style*="display:flex"],main section [style*="display: flex"]{flex-wrap:wrap!important}
  main section [style*="display:flex"]:not([class*="btn"]):not([class*="cta"]):not(nav):not(ul):not(.nx-person):not(.nx-actions){flex-direction:column!important;align-items:stretch!important}
  main section>*,main section [class*="card"],main section [class*="grid"]>*{min-width:0!important;max-width:100%!important}
  main h1{font-size:clamp(1.9rem,8.4vw,2.6rem)!important;line-height:1.12!important;letter-spacing:-.02em!important}
  main section h2{font-size:clamp(1.35rem,6.4vw,1.9rem)!important;line-height:1.15!important}
  main section h3{font-size:clamp(1.05rem,4.8vw,1.3rem)!important}
  main section h1+p,main section h2+p,main section>p,main section li{font-size:1rem!important;line-height:1.6!important;max-width:100%!important}
  main section header>span,main section header>p:first-child{font-size:.8rem!important;letter-spacing:.08em!important}
  main a[class*="btn"],main a[class*="cta"],main button:not([aria-label]){width:100%!important;max-width:22rem!important;justify-content:center!important;padding:.95rem 1.35rem!important;white-space:normal!important;text-align:center!important}
  main section [class*="card"],.nx-cards>*{padding:1.1rem!important;border-radius:1rem!important}
  main section [class*="card"]:hover,.nx-cards>*:hover,figure[data-nx-hero-media="true"]:hover img,figure[data-nx-organized-media="true"]:hover img{transform:none!important}
  figure[data-nx-hero-media="true"] img{height:clamp(12rem,52vw,18rem)!important}
  figure[data-nx-organized-media="true"] img{height:clamp(11rem,46vw,16rem)!important}
  main section[data-nx-section-kind="testimonials"] figure[data-nx-organized-media="true"]{height:auto!important;aspect-ratio:auto!important;overflow:visible!important;background:transparent!important;border:0!important}
  main section[data-nx-section-kind="testimonials"] figure[data-nx-organized-media="true"] img{width:100%!important;height:auto!important;max-height:none!important;aspect-ratio:auto!important;object-fit:contain!important;object-position:center!important}
  main section[data-nx-section-kind="testimonials"] img[class*="avatar"],main section[data-nx-section-kind="testimonials"] img[class*="author"],main section[data-nx-section-kind="testimonials"] img[class*="person"]{width:3rem!important;height:3rem!important;min-width:3rem!important;flex:0 0 3rem!important;object-fit:contain!important;object-position:center!important;background:color-mix(in oklab,currentColor 6%,transparent);border-radius:50%!important}
  main section[data-nx-section-kind="testimonials"] [class*="person"],main section[data-nx-section-kind="testimonials"] [class*="author"]{min-width:0!important}
  main table{display:block!important;width:100%!important;overflow-x:auto!important}
  body>header{min-height:auto!important;height:auto!important}
  body>header>*,body>header nav{min-width:0!important;max-width:100%!important}
  header nav,header nav ul,footer nav,footer ul{display:flex!important;flex-wrap:wrap!important;gap:.6rem 1rem!important;padding-inline:0!important}
  header nav a,footer nav a{min-height:2.75rem;display:inline-flex;align-items:center}
  main [style*="position:absolute"],main [style*="position: absolute"]{max-width:100vw!important}
  main [style*="width:50%"],main [style*="width: 50%"]{width:100%!important}
}
@media(max-width:480px){
  main>section,body>header>*,body>footer>*{padding-inline:1rem!important}
  main h1{font-size:clamp(1.75rem,9vw,2.2rem)!important}
  main section [class*="card"],.nx-cards>*{padding:1rem!important}
  main a[class*="btn"],main a[class*="cta"],main button:not([aria-label]){max-width:100%!important}
  main section[data-nx-section-kind="testimonials"] .nx-person,main section[data-nx-section-kind="testimonials"] [class*="author"]{display:grid!important;grid-template-columns:3rem minmax(0,1fr)!important;align-items:center!important;gap:.75rem!important}
}
/* V44 ORGANIZAÇÃO DE COMPONENTES: ritmo único de seções, cards alinhados e FAQ legível. */
main section [class*="grid"]>*,main .nx-cards>*{height:100%!important;display:flex!important;flex-direction:column!important;gap:.55rem!important}
main section[data-nx-section-kind="services"] [class*="grid"]>*,main section[data-nx-section-kind="benefits"] [class*="grid"]>*{height:auto!important}
main section [class*="grid"]>* :is(h3,h4){margin:0!important}
main section [class*="grid"]>* p{margin:0!important;opacity:.82}
main section[data-nx-section-kind="faq"]{display:block!important}
main section[data-nx-section-kind="faq"] figure,main section[data-nx-section-kind="faq"] img,main section[data-nx-section-kind="faq"] picture{display:none!important}
main section[data-nx-section-kind="faq"] [class*="grid"],main section[data-nx-section-kind="faq"] .nx-cards{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;align-items:start!important}
main section[data-nx-section-kind="faq"] [class*="card"]{background:transparent!important;border:0!important;border-top:1px solid color-mix(in oklab,currentColor 14%,transparent)!important;border-radius:0!important;padding:1rem 0!important;box-shadow:none!important}
main section[data-nx-section-kind="faq"] [class*="card"]:hover{transform:none!important;box-shadow:none!important}
main section:not([data-nx-section-kind]) header,main section:not([data-nx-section-kind])>h2{margin-bottom:clamp(1rem,2.2vw,1.75rem)!important}
main section>h2+*,main section>header+*{margin-top:clamp(1rem,2.2vw,1.75rem)!important}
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

/**
 * A versão publicada e visível do site é SEMPRE a de computador: o celular
 * renderiza a mesma largura (1280px) e encolhe proporcionalmente.
 */
const DESKTOP_VIEWPORT = '<meta name="viewport" content="width=1280, initial-scale=0.27, minimum-scale=0.1, maximum-scale=5, user-scalable=yes">';
export function forceDesktopViewport(html: string) {
  if (!html) return html;
  if (/<meta[^>]+name=["']viewport["'][^>]*>/i.test(html)) {
    return html.replace(/<meta[^>]+name=["']viewport["'][^>]*>/gi, DESKTOP_VIEWPORT);
  }
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (m) => `${m}${DESKTOP_VIEWPORT}`);
  return html;
}

function isEditorialImage(tag: string) {

  const src = tag.match(/\bsrc\s*=\s*["']([^"']*)["']/i)?.[1] ?? "";
  const attrs = `${tag} ${src}`;
  return !isAvatarOrBrandImage(src) && !/\b(?:logo|favicon|icon|avatar|author|person|testimonial)\b/i.test(attrs);
}

/** Detecta o tipo semântico de uma seção pelo conteúdo/atributos. */
function detectSectionKind(section: string): string | null {
  if (/\sdata-kind\s*=\s*["']testimonials["']/i.test(section)) return "testimonials";
  if (/\sdata-nx-tokens\s*=\s*["']testimonials["']/i.test(section)) return "testimonials";
  const id = section.match(/\sid\s*=\s*["']([^"']*)["']/i)?.[1] ?? "";
  if (/depoimentos?|testimonials?|avalia(c|ç)(o|õ)es/i.test(id)) return "testimonials";
  const heading = section.match(/<h[1-6][^>]*>[\s\S]*?<\/h[1-6]>/i)?.[0] ?? "";
  const headingText = heading.replace(/<[^>]+>/g, " ").toLowerCase();
  if (/depoimentos?|o que dizem|quem j[áa] usou|falam os|avalia(c|ç)(o|õ)es|clientes satisfeitos/i.test(headingText)) {
    return "testimonials";
  }
  if (/o\s+que\s+(oferecemos|fazemos)|nossos\s+servi[cç]os|servi[cç]os|o\s+que\s+temos|o\s+que\s+oferecer|o\s+que\s+fazemos|nossas\s+solu[cç][oõ]es/i.test(headingText)) {
    return "services";
  }
  if (/faq|d[úu]vidas?|perguntas?\s+frequentes?/i.test(id) || /faq|perguntas?\s+frequentes?|d[úu]vidas?\s+(frequentes?|comuns)/i.test(headingText)) {
    return "faq";
  }
  if (/contato|localiza|horario|hor[áa]rio|endere[cç]o|onde\s+estamos/i.test(id) || /localiza[cç][aã]o|hor[áa]rios?|onde\s+estamos|como\s+chegar|contato|endere[cç]o/i.test(headingText)) {
    return "contact";
  }
  if (/benefic|vantagen/i.test(id) || /benef[íi]cios?|vantagens|por\s+que\s+(escolher|nos)|o\s+que\s+voc[êe]\s+(ganha|recebe)/i.test(headingText)) {
    return "benefits";
  }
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

const HERO_BG_STYLE_ID = "nexora-hero-bg";

/**
 * FUNDOS — as imagens do sistema vivem em `/__l5e/assets-v1/...` (caminho
 * relativo). Dentro do preview (iframe srcdoc) e no site publicado esse
 * caminho não resolve, e o site nascia sem fundo. Absolutizamos sempre.
 */
const ASSET_ORIGIN = "https://mynexora.org";
export function absolutizeAssetUrls(html: string) {
  if (!html) return html;
  return html.replace(/(["'(])\/__l5e\//g, `$1${ASSET_ORIGIN}/__l5e/`);
}


function heroBackgroundStyle(bg: HeroBackground) {
  // FUNDOS — a cena cinematográfica cobre o site inteiro. Os seletores usam
  // `html body` (especificidade maior que `body`) porque os tokens de design do
  // projeto são injetados DEPOIS e declaram `body{background:var(--nx-bg)!important}`,
  // que apagava o fundo (um fundo opaco no body esconde o ::before z-index:-1).
  return `<style id="${HERO_BG_STYLE_ID}">` +
    `html{background:#07090c!important;background-image:${bg.overlay},url("${bg.url}")!important;background-size:cover,cover!important;background-position:50% 50%,50% 50%!important;background-repeat:no-repeat,no-repeat!important;background-attachment:scroll,scroll!important}` +
    `html body{background:transparent!important;background-image:none!important;color:#f8fafc!important}` +
    `html body::before{content:"";position:fixed;inset:0;z-index:-1;background-image:${bg.overlay},url("${bg.url}");background-size:cover,cover;background-position:50% 50%;background-repeat:no-repeat,no-repeat}` +
    `html body>*,html body main,html body main>section,html body header,html body footer{background-color:transparent!important;background-image:none!important}` +
    `html body main>section{position:relative}` +
    `html body main>section:nth-of-type(even){background-color:rgba(7,9,12,.45)!important}` +
    `html body main h1,html body main h2,html body main h3,html body main h4,html body header a,html body footer a,html body footer p,html body footer h3{color:#fff!important}` +
    `html body main p,html body main li,html body main span{color:rgba(255,255,255,.88)!important;opacity:1}` +
    `html body main>section[data-nx-hero-bg="true"]{min-height:clamp(30rem,84vh,54rem);display:flex;flex-direction:column;justify-content:center}` +
    `</style>`;
}


/**
 * DEPOIMENTOS COMO PÁGINA — clicar em "Depoimentos" no menu abre uma vista
 * isolada (só os depoimentos + voltar), sem o resto do site. Idempotente.
 */
const TESTIMONIALS_VIEW_ID = "nexora-testimonials-view";

const TESTIMONIALS_VIEW = `<style id="${TESTIMONIALS_VIEW_ID}-style">` +
  `body.nx-view-depoimentos section:not([data-nx-section-kind="testimonials"]),` +
  `body.nx-view-depoimentos main>*:not(section):not([data-nx-section-kind="testimonials"]),` +
  `body.nx-view-depoimentos footer{display:none!important}` +
  `body.nx-view-depoimentos section[data-nx-section-kind="testimonials"]{min-height:70vh}` +
  `.nx-back-home{display:inline-flex;align-items:center;gap:.5rem;margin:0 0 1.5rem;font-weight:600;text-decoration:none;color:inherit;opacity:.85;cursor:pointer}` +
  `.nx-back-home:hover{opacity:1;text-decoration:underline}` +
  `body:not(.nx-view-depoimentos) .nx-back-home{display:none!important}` +
  `</style>` +
  `<script id="${TESTIMONIALS_VIEW_ID}">(function(){` +
  `var HASH=/^#(depoimentos|testimonials|avaliacoes|avalia\\u00e7\\u00f5es)/i;` +
  `function sec(){return document.querySelector('[data-nx-section-kind="testimonials"]')||document.getElementById('depoimentos');}` +
  `function back(s){if(!s||s.querySelector('.nx-back-home'))return;var a=document.createElement('a');a.className='nx-back-home';a.href='#';a.textContent='\\u2190 Voltar ao site';` +
  `a.addEventListener('click',function(e){e.preventDefault();history.pushState(null,'',location.pathname+location.search);apply();window.scrollTo(0,0);});` +
  `var host=s.firstElementChild&&s.firstElementChild.children.length?s.firstElementChild:s;host.insertBefore(a,host.firstChild);}` +
  `function apply(){var s=sec();var on=HASH.test(location.hash||'')&&!!s;document.body.classList.toggle('nx-view-depoimentos',on);if(on){back(s);window.scrollTo(0,0);}}` +
  `window.addEventListener('hashchange',apply);window.addEventListener('popstate',apply);` +
  `if(document.readyState!=='loading')apply();else document.addEventListener('DOMContentLoaded',apply);` +
  `})();</script>`;

export function organizeSiteHtml(html: string, maxEditorialImages = 4, extraImages: string[] = [], heroBackground?: HeroBackground | null) {
  if (!html) return html;
  // Remove a distribuição anterior antes de recalcular. Isso torna o reparo
  // idempotente também para versões persistidas que já passaram pela V41.
  let out = stripBannedSections(html)
    .replace(/<figure\b[^>]*data-nx-organized-media=["']true["'][^>]*>[\s\S]*?<\/figure>/gi, "")
    .replace(/<figure\b[^>]*data-nx-hero-media=["']true["'][^>]*>[\s\S]*?<\/figure>/gi, "");

  const editorialTags = (out.match(/<img\b[^>]*>/gi) ?? [])
    .filter(isEditorialImage)
    .map((tag) => tag.replace(/\sdata-nx-pruned=["'][^"']*["']/i, "").replace(/\sdata-nx-hero-image=["'][^"']*["']/i, ""));
  const uniqueEditorialTags = editorialTags.filter((tag, index, all) => {
    const src = tag.match(/\bsrc\s*=\s*["']([^"']*)["']/i)?.[1] ?? tag;
    return all.findIndex((candidate) => (candidate.match(/\bsrc\s*=\s*["']([^"']*)["']/i)?.[1] ?? candidate) === src) === index;
  });

  // As posições originais nunca governam a composição: todas são podadas e
  // cópias limpas são recolocadas. A primeira imagem editorial vira a mídia do
  // hero (ao lado do título principal); as demais são distribuídas, no máximo
  // uma por seção elegível.
  out = out.replace(/<img\b[^>]*>/gi, (tag) => {
    if (!isEditorialImage(tag)) return tag;
    if (/\sdata-nx-pruned=/i.test(tag)) return tag;
    return tag.replace(/<img\b/i, '<img data-nx-pruned="true"');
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
  // full-bleed (foto de fundo + overlay + texto à esquerda) e NÃO usa imagem
  // editorial ao lado do título: todas as editoriais descem para o corpo.
  const useHeroBackground = !!heroBackground && /<section\b/i.test(out);
  const heroImage = useHeroBackground ? null : uniqueEditorialTags[0] ?? complement.shift() ?? null;
  const pool = useHeroBackground
    ? [...uniqueEditorialTags, ...complement]
    : [...(heroImage ? uniqueEditorialTags.slice(1) : []), ...complement];
  const sections = out.match(/<section\b[^>]*>[\s\S]*?<\/section>/gi) ?? [];
  const sectionKinds = sections.map((s) => detectSectionKind(s));
  // Organização única para todos os nichos: as imagens são distribuídas de
  // forma equilibrada até a seção de depoimentos (fecho do site mais limpo),
  // incluindo serviços e FAQ quando houver espaço.
  const testimonialsIndex = sectionKinds.lastIndexOf("testimonials");
  const lastAllowed = testimonialsIndex >= 0 ? testimonialsIndex : sectionKinds.length;
  const eligibleIndexes = sectionKinds
    .map((kind, i) => ({ kind, i }))
    .filter(({ kind, i }) => i > 0 && i <= lastAllowed && kind !== "contact" && kind !== "benefits" && kind !== "services")
    .map(({ i }) => i);
  const eligibleCount = eligibleIndexes.length;
  // Mínimo de 3 imagens no site (hero + 2 no corpo); máximo definido pelo chamador.
  const wanted = useHeroBackground
    ? Math.min(Math.max(0, maxEditorialImages), eligibleCount, Math.max(2, pool.length))
    : Math.min(Math.max(0, maxEditorialImages - 1), eligibleCount, heroImage ? Math.max(2, pool.length) : 0);
  const bodyImages: string[] = [];
  if (pool.length) for (let k = 0; k < wanted; k += 1) bodyImages.push(pool[k % pool.length]!);
  const budget = bodyImages.length;
  const targetIndexes = new Set<number>();
  for (let k = 0; k < budget; k += 1) {
    const target = budget === 1
      ? eligibleIndexes[Math.floor((eligibleCount - 1) / 2)] ?? 1
      : eligibleIndexes[Math.round((k * (eligibleCount - 1)) / Math.max(1, budget - 1))] ?? 1;
    targetIndexes.add(target);
  }
  const totalImages = (heroImage ? 1 : 0) + budget;
  let sectionIndex = -1;
  let imageIndex = 0;
  out = out.replace(/<section\b[^>]*>[\s\S]*?<\/section>/gi, (section) => {
    sectionIndex += 1;
    const sectionKind = detectSectionKind(section);
    const sectionWithKind = sectionKind
      ? /\sdata-nx-section-kind=/i.test(section)
        ? section
        : section.replace(/<section\b/i, `<section data-nx-section-kind="${sectionKind}"`)
      : section;
    if (sectionIndex === 0) {
      if (useHeroBackground) {
        // Marca a primeira seção como hero de fundo; a imagem/overlay vivem no
        // <style> dedicado (idempotente) para não conflitar com styles inline.
        return /\sdata-nx-hero-bg=/i.test(sectionWithKind)
          ? sectionWithKind
          : sectionWithKind.replace(/<section\b/i, '<section data-nx-hero-bg="true"');
      }
      if (!heroImage) return sectionWithKind;
      const heroImg = heroImage.replace(/<img\b/i, '<img data-nx-hero-image="true"');
      return sectionWithKind.replace(/<\/section>\s*$/i, `<figure data-nx-hero-media="true">${heroImg}</figure></section>`);
    }
    if (!targetIndexes.has(sectionIndex)) return sectionWithKind;
    const image = bodyImages[imageIndex];
    const current = imageIndex;
    imageIndex += 1;
    if (!image) return sectionWithKind;
    const organizedImage = image
      .replace(/\sdata-nx-pruned=["'][^"']*["']/i, "")
      .replace(/<img\b/i, '<img data-nx-organized-image="true"');
    // Hero à direita; corpo alterna esquerda/direita. Com exatamente 3 imagens,
    // a última fica embaixo (largura total).
    // DEPOIMENTOS: imagem editorial sempre fica ABAIXO dos cards para evitar
    // espaço vazio e manter os depoimentos enfileirados um ao lado do outro.
    const isLast = current === budget - 1;
    const isTestimonials = sectionKind === "testimonials";
    const side = isTestimonials ? "below" : totalImages === 3 && isLast ? "below" : current % 2 === 0 ? "left" : "right";
    return sectionWithKind.replace(/<\/section>\s*$/i, `<figure data-nx-organized-media="true" data-nx-media-side="${side}">${organizedImage}</figure></section>`);
  });
  out = enableTestimonialsPage(out);
  out = forceDesktopViewport(out);

  if (!out.includes(`id="${ORGANIZATION_STYLE_ID}"`)) {
    out = /<\/head>/i.test(out) ? out.replace(/<\/head>/i, `${ORGANIZATION_STYLE}</head>`) : `${ORGANIZATION_STYLE}${out}`;
  } else {
    out = out.replace(new RegExp(`<style id=["']${ORGANIZATION_STYLE_ID}["']>[\\s\\S]*?<\\/style>`, "i"), ORGANIZATION_STYLE);
  }
  // FUNDOS — injeta/atualiza o <style> do hero full-bleed (idempotente).
  const existingHeroBg = out.match(new RegExp(`<style id=["']${HERO_BG_STYLE_ID}["']>[\\s\\S]*?<\\/style>`, "i"));
  if (heroBackground && useHeroBackground) {
    const heroStyle = heroBackgroundStyle(heroBackground);
    out = existingHeroBg
      ? out.replace(existingHeroBg[0], heroStyle)
      : /<\/head>/i.test(out)
        ? out.replace(/<\/head>/i, `${heroStyle}</head>`)
        : `${heroStyle}${out}`;
  }
  return absolutizeAssetUrls(highlightKeyText(out));
}

/**
 * Garante que o link "Depoimentos" do menu abra a vista isolada:
 * id canônico `depoimentos` na seção, âncoras reescritas e runtime injetado.
 */
export function enableTestimonialsPage(html: string) {
  if (!html) return html;
  let out = html;
  const section = out.match(/<section\b[^>]*data-nx-section-kind=["']testimonials["'][^>]*>/i)?.[0];
  if (!section) return out;
  const currentId = section.match(/\sid\s*=\s*["']([^"']*)["']/i)?.[1] ?? "";
  if (currentId !== "depoimentos") {
    const fixed = currentId
      ? section.replace(/\sid\s*=\s*["'][^"']*["']/i, ' id="depoimentos"')
      : section.replace(/<section\b/i, '<section id="depoimentos"');
    out = out.replace(section, fixed);
    if (currentId) {
      out = out.split(`href="#${currentId}"`).join('href="#depoimentos"');
      out = out.split(`href='#${currentId}'`).join('href="#depoimentos"');
    }
  }
  // Link de menu escrito como "Depoimentos" sempre aponta para a vista isolada.
  out = out.replace(
    /<a\b([^>]*)>(\s*(?:depoimentos|testimonials|avalia(?:c|ç)(?:o|õ)es)\s*)<\/a>/gi,
    (full, attrs: string, label: string) => {
      if (/\shref\s*=\s*["']#depoimentos["']/i.test(attrs)) return full;
      const nextAttrs = /\shref\s*=/i.test(attrs)
        ? attrs.replace(/\shref\s*=\s*["'][^"']*["']/i, ' href="#depoimentos"')
        : `${attrs} href="#depoimentos"`;
      return `<a${nextAttrs}>${label}</a>`;
    },
  );
  if (out.includes(`id="${TESTIMONIALS_VIEW_ID}"`)) {
    out = out.replace(
      new RegExp(`<style id=["']${TESTIMONIALS_VIEW_ID}-style["']>[\\s\\S]*?<\\/style>\\s*<script id=["']${TESTIMONIALS_VIEW_ID}["']>[\\s\\S]*?<\\/script>`, "i"),
      TESTIMONIALS_VIEW,
    );
    return out;
  }
  return /<\/body>/i.test(out)
    ? out.replace(/<\/body>/i, `${TESTIMONIALS_VIEW}</body>`)
    : `${out}${TESTIMONIALS_VIEW}`;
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
  html = absolutizeAssetUrls(html);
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
  const heroBg = matchHeroBackground(context, html.replace(/<[^>]+>/g, " "));
  return organizeSiteHtml(out, 4, replacements.length ? replacements : fbPack, heroBg);

}
