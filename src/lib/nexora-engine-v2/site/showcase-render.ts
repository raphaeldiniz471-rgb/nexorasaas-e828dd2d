/**
 * VITRINE RICA DE SITE — montagem (puro). A página nasce da leitura: uma faixa por item, com sua foto,
 * seus preços por modalidade e seus destaques. Acabamento, movimento e execução vêm de `showcase-finish.ts`.
 */
import { accentOf, SHOWCASE_FINISH_CSS, SHOWCASE_MOTION_CSS, SHOWCASE_RUNTIME } from "./showcase-finish";
import { mapShowcasePhotos, type ShowcaseItem, type ShowcasePrice, type ShowcaseSpec } from "./showcase";

export type ShowcaseContact = { whatsapp?: string | null; email?: string | null; phone?: string | null };
export type ShowcaseRender = { brand: string; lead?: string | null; userImages?: string[]; itemImages?: Record<string, string>; contact?: ShowcaseContact | null };

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const MODE: Record<string, string> = { rent: "Aluguel", sale: "Compra" };

export function channel(c: ShowcaseContact | null | undefined, text: string): string | null {
  const wa = String(c?.whatsapp ?? "").replace(/\D/g, "");
  if (wa) return `https://wa.me/${wa}?text=${encodeURIComponent(text)}`;
  if (c?.email) return `mailto:${c.email}?subject=${encodeURIComponent(text)}`;
  const tel = String(c?.phone ?? "").replace(/\D/g, "");
  return tel ? `tel:+${tel}` : null;
}

export const link = (href: string, label: string, cls = "", msg = "") => `<a class="nx-sc-btn${cls}" href="${esc(href)}"${msg ? ` data-msg="${esc(msg)}"` : ""}${/^https?:/.test(href) ? ' target="_blank" rel="noopener noreferrer"' : ""}>${esc(label)}</a>`;

function price(p: ShowcasePrice): string {
  return `<div class="nx-sc-price" data-mode="${p.kind}" data-value="${p.value}" data-text="${esc(`${p.text}${p.period ? ` / ${p.period}` : ""}`)}"><span>${esc(MODE[p.kind] ?? p.label)}</span><strong>${esc(p.text)}${p.period ? `<small> / ${esc(p.period)}</small>` : ""}</strong></div>`;
}

export function itemBlock(it: ShowcaseItem, i: number, img: string | null, spec: Pick<ShowcaseSpec, "modes" | "ctas">, o: Pick<ShowcaseRender, "contact">): string {
  const media = img ? `<figure class="nx-sc-media"><img src="${esc(img)}" alt="${esc(it.note ? `${it.name} — ${it.note}` : it.name)}" loading="lazy" decoding="async" width="1200" height="900"></figure>` : "";
  const prices = it.prices.length ? `<div class="nx-sc-prices"${spec.modes.length ? ` data-modes="${spec.modes.join(" ")}"` : ""}>${it.prices.map(price).join("")}</div>` : "";
  const feats = it.features.length ? `<ul class="nx-sc-badges">${it.features.map((f, k) => `<li style="--i:${k}">${esc(f)}</li>`).join("")}</ul>` : "";
  const dets = it.details.length ? `<dl class="nx-sc-details">${it.details.map((d) => `<div><dt>${esc(d.label)}</dt><dd>${esc(d.text)}</dd></div>`).join("")}</dl>` : "";
  const acts = spec.ctas.map((c, k) => { const h = channel(o.contact, `${c}: ${it.name}`); return h ? link(h, c, k ? " ghost" : "", `${c}: ${it.name}`) : ""; }).join("");
  return `<article class="nx-sc-item${img ? "" : " no-media"}" id="item-${i + 1}" data-reveal data-item="${esc(it.name)}" data-side="${i % 2 ? "right" : "left"}">${media}<div class="nx-sc-body">${it.tag ? `<span class="nx-sc-tag">${esc(it.tag)}</span>` : ""}<h3>${esc(it.name)}</h3>${prices}${feats}${dets}${acts ? `<div class="nx-sc-actions">${acts}</div>` : ""}</div></article>`;
}

/** Seletor de modalidade: nasce oculto e o script o revela (sem script, os dois preços ficam visíveis). */
export const toggleOf = (modes: ShowcaseSpec["modes"]): string => modes.length === 2 ? `<div class="nx-sc-toggle" role="group" aria-label="Modalidade" hidden>${modes.map((m, k) => `<button type="button" data-mode-set="${m}" aria-pressed="${k ? "false" : "true"}">${esc(MODE[m] ?? m)}</button>`).join("")}</div>` : "";
/** Estado salvo para a edição pelo chat: a página é sempre remontada a partir dele, nunca remendada à mão. */
export const siteData = (d: Record<string, unknown>): string => `<script type="application/json" id="nx-data">${JSON.stringify({ kind: "site", compiler: "nexora.site.v1", items: [], ...d }).replace(/</g, "\\u003c")}</script>`;

export function renderShowcase(spec: ShowcaseSpec, o: ShowcaseRender): string {
  const brand = spec.brand ?? o.brand;
  const photos = mapShowcasePhotos(spec.items, o.userImages ?? []).map((u, i) => u ?? (spec.items[i]?.photo === null ? o.itemImages?.[spec.items[i]?.name ?? ""] ?? null : null));
  const cover = photos.find(Boolean) ?? null;
  const heading = spec.heading ?? brand;
  const lead = spec.statements[0] ?? o.lead ?? "";
  const main = spec.ctas[0] ? channel(o.contact, `${spec.ctas[0]} — ${brand}`) : null;
  const heroActs = `${main && spec.ctas[0] ? link(main, spec.ctas[0]) : ""}${link("#destaques", heading, main ? " ghost" : "")}`;
  const hero = `<section class="nx-sc-hero${cover ? " has-img" : ""}" data-section="hero">${cover ? `<img class="nx-sc-cover" src="${esc(cover)}" alt="" fetchpriority="high" decoding="async" width="1920" height="1080">` : ""}<div class="nx-sc-wrap"><h1>${esc(brand)}</h1>${lead ? `<p>${esc(lead)}</p>` : ""}<div class="nx-sc-actions">${heroActs}</div></div></section>`;
  const facts = spec.statements.length > 1 ? `<section class="nx-sc-facts" data-section="about" data-reveal><div class="nx-sc-wrap">${spec.statements.slice(1).map((s) => `<p>${esc(s)}</p>`).join("")}</div></section>` : "";
  const toggle = toggleOf(spec.modes);
  const head2 = toggle ? `<div class="nx-sc-listhead" data-reveal><h2>${esc(heading)}</h2>${toggle}</div>` : `<h2>${esc(heading)}</h2>`;
  const list = `<section id="destaques" class="nx-sc-list" data-section="showcase"><div class="nx-sc-wrap">${head2}${spec.items.map((it, i) => itemBlock(it, i, photos[i] ?? null, spec, o)).join("")}</div></section>`;
  const reach = spec.ctas.map((c, k) => { const h = channel(o.contact, `${c} — ${brand}`); return h ? link(h, c, k ? " ghost" : "") : ""; }).join("");
  const contact = reach ? `<section id="contato" class="nx-sc-contact" data-section="contact" data-reveal><div class="nx-sc-wrap"><h2>${esc(brand)}</h2><div class="nx-sc-actions">${reach}</div></div></section>` : "";
  const nav = `${spec.items.map((it, i) => `<a href="#item-${i + 1}">${esc(it.name)}</a>`).join("")}`;
  const head = `<header class="nx-sc-head" data-section="header"><div class="nx-sc-wrap"><strong class="nx-sc-logo">${esc(brand)}</strong><nav aria-label="Principal">${nav}</nav></div></header>`;
  const desc = lead || spec.items.map((x) => x.name).join(" · ");
  return `<!doctype html><html lang="pt-BR" data-app="site"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(brand)}</title><meta name="description" content="${esc(desc.slice(0, 160))}"><meta property="og:title" content="${esc(brand)}"><meta property="og:description" content="${esc(desc.slice(0, 160))}">${cover ? `<meta property="og:image" content="${esc(cover)}">` : ""}<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;700;800&display=swap"><style id="nx-showcase-css">${SHOWCASE_CSS}${SHOWCASE_FINISH_CSS}${spec.motion ? SHOWCASE_MOTION_CSS : ""}</style></head><body class="nx-sc${spec.dark ? " is-dark" : ""}" data-nx-site="showcase"${spec.motion ? "" : ' data-motion="off"'}${accentOf(spec.accent) ? ` style="${accentOf(spec.accent)}"` : ""}>${head}<main>${hero}${facts}${list}${contact}</main><footer class="nx-sc-foot"><div class="nx-sc-wrap">© ${esc(brand)}</div></footer>${siteData({ brand, showcase: spec, o })}<script id="nx-showcase-js">${SHOWCASE_RUNTIME}</script></body></html>`;
}

/** Base estrutural (sem animação): o acabamento de `showcase-finish.ts` entra por cima destas classes. */
export const SHOWCASE_CSS = `*{box-sizing:border-box}html{scroll-behavior:smooth}
.nx-sc{--bg:#fbfaf7;--fg:#15171a;--mut:#5d636b;--card:#fff;--line:rgba(0,0,0,.1);--acc:#c8a24a;--acc-fg:#14110a;margin:0;font-family:"Manrope",system-ui,sans-serif;color:var(--fg);background:var(--bg);line-height:1.6;overflow-x:hidden}
.nx-sc.is-dark{--bg:#0b0d10;--fg:#f3f1ec;--mut:#a9adb4;--card:rgba(255,255,255,.05);--line:rgba(255,255,255,.12)}
.nx-sc-wrap{width:min(1180px,100% - 2rem);margin-inline:auto}
.nx-sc-head{position:sticky;top:0;z-index:10;background:var(--bg);border-bottom:1px solid var(--line)}
.nx-sc-head .nx-sc-wrap{display:flex;align-items:center;justify-content:space-between;gap:.5rem 1.5rem;flex-wrap:wrap;padding:.75rem 0}
.nx-sc-logo{font-size:1.05rem;letter-spacing:.02em}
.nx-sc-head nav{display:flex;gap:.25rem 1.25rem;overflow-x:auto;max-width:100%}
.nx-sc-head nav a{color:var(--mut);text-decoration:none;font-weight:600;font-size:.9rem;white-space:nowrap;min-height:44px;display:inline-flex;align-items:center}
.nx-sc-hero{position:relative;min-height:clamp(440px,78vh,760px);display:grid;align-items:end;padding:clamp(3rem,8vw,6rem) 0;isolation:isolate}
.nx-sc-cover{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2}
.nx-sc-hero.has-img{color:#fff}.nx-sc-hero.has-img::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,rgba(0,0,0,.25),rgba(0,0,0,.78))}
.nx-sc-hero h1{font-size:clamp(2.1rem,6vw,4.4rem);line-height:1.05;margin:0 0 1rem;max-width:16ch;text-wrap:balance}
.nx-sc-hero p{max-width:58ch;margin:0 0 1.75rem;font-size:clamp(1rem,1.6vw,1.15rem);opacity:.92}
.nx-sc-actions{display:flex;gap:.75rem;flex-wrap:wrap}
.nx-sc-btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 1.4rem;border-radius:999px;background:var(--acc);color:var(--acc-fg);font-weight:700;text-decoration:none;text-align:center}
.nx-sc-btn.ghost{background:transparent;color:inherit;border:1px solid currentColor}
.nx-sc-facts{padding:clamp(2rem,5vw,3.5rem) 0;border-bottom:1px solid var(--line)}.nx-sc-facts p{max-width:70ch;margin:0 0 .75rem;color:var(--mut)}
.nx-sc-list{padding:clamp(3rem,8vw,6rem) 0}.nx-sc-list h2,.nx-sc-contact h2{font-size:clamp(1.6rem,3.6vw,2.6rem);line-height:1.15;margin:0 0 clamp(1.5rem,4vw,3rem);text-wrap:balance}
.nx-sc-item{display:grid;gap:1.25rem;padding:clamp(1rem,2.5vw,1.75rem);margin-bottom:clamp(1.25rem,3vw,2.5rem);border:1px solid var(--line);border-radius:24px;background:var(--card);scroll-margin-top:5rem}
.nx-sc-media{margin:0;border-radius:16px;overflow:hidden;min-width:0}.nx-sc-media img{display:block;width:100%;height:100%;aspect-ratio:4/3;object-fit:cover}
.nx-sc-body{min-width:0;display:grid;gap:1rem;align-content:center}
.nx-sc-tag{font-size:.78rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--acc)}
.nx-sc-item h3{font-size:clamp(1.4rem,3vw,2.1rem);line-height:1.15;margin:0;text-wrap:balance}
.nx-sc-prices{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:.75rem}
.nx-sc-price{padding:.85rem 1rem;border:1px solid var(--line);border-radius:14px;min-width:0}
.nx-sc-price span{display:block;font-size:.8rem;color:var(--mut)}.nx-sc-price strong{font-size:clamp(1.15rem,2.4vw,1.5rem);white-space:nowrap}.nx-sc-price small{font-size:.75rem;font-weight:600;color:var(--mut)}
.nx-sc-badges{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:.5rem}
.nx-sc-badges li{padding:.4rem .8rem;border:1px solid var(--line);border-radius:999px;font-size:.85rem;max-width:100%;overflow-wrap:anywhere}
.nx-sc-details{margin:0;display:grid;gap:.5rem}.nx-sc-details div{display:grid;grid-template-columns:minmax(0,auto) minmax(0,1fr);gap:.75rem}.nx-sc-details dt{color:var(--mut)}.nx-sc-details dd{margin:0}
.nx-sc-contact{padding:clamp(3rem,8vw,5rem) 0;border-top:1px solid var(--line)}
.nx-sc-foot{padding:1.5rem 0;border-top:1px solid var(--line);color:var(--mut);font-size:.9rem}
@media(min-width:860px){.nx-sc-item{grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:clamp(1.5rem,3vw,2.75rem)}.nx-sc-item.no-media{grid-template-columns:1fr}.nx-sc-item[data-side="right"] .nx-sc-media{order:2}}`;
