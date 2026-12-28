/**
 * SITE LIVRE — montagem (puro). Compila as seções lidas em `free.ts`, na ordem do pedido, sobre o mesmo
 * acabamento e o mesmo script da vitrine (`showcase-finish.ts`). Seção sem conteúdo ou sem foto real não é desenhada.
 */
import { designCss, designFonts, siteDesign, type SiteDesign } from "./design";
import { accentOf, SHOWCASE_FINISH_CSS, SHOWCASE_MOTION_CSS, SHOWCASE_RUNTIME } from "./showcase-finish";
import { channel, esc, itemBlock, link, SHOWCASE_CSS, siteData, toggleOf, type ShowcaseContact } from "./showcase-render";
import { prettyPhone } from "../core/facts";
import { mapFreePhotos, type FreeCard, type FreeSection, type FreeSpec } from "./free";

export type FreeContact = ShowcaseContact & { address?: string | null; hours?: string[] | null; message?: string | null };
export type FreeRender = { brand: string; lead?: string | null; cover?: string | null; userImages?: string[]; contact?: FreeContact | null; design?: SiteDesign | null };

const fig = (src: string, alt: string, eager = false) => `<figure class="nx-sc-media"><img src="${esc(src)}" alt="${esc(alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" width="1200" height="900"></figure>`;
const rv = (k: number) => ` data-reveal style="--i:${k % 6}"`;
/** Rótulo do botão de contato quando o dono não escreveu um: nomeia só o canal que existe. */
function ctaLabel(spec: FreeSpec, c: FreeContact | null | undefined): string | null {
  if (spec.ctas[0]) return spec.ctas[0];
  if (String(c?.whatsapp ?? "").replace(/\D/g, "")) return "Chamar no WhatsApp";
  if (c?.email) return "Enviar e-mail";
  return String(c?.phone ?? "").replace(/\D/g, "") ? "Ligar agora" : null;
}
/** Grade que sempre fecha as linhas: a quantidade de cartões decide a geometria. */
const gridShape = (n: number) => (n === 2 ? "duo" : n % 3 === 1 && n > 3 ? "bento-a" : n % 3 === 2 && n > 3 ? "bento-b" : "grid");

function card(c: FreeCard, k: number, img: string | null, act: string): string {
  return `<article class="nx-fs-card"${rv(k)}>${img ? fig(img, c.title) : ""}<h3>${esc(c.title)}</h3>${c.text ? `<p>${esc(c.text)}</p>` : ""}${c.price ? `<strong class="nx-fs-price">${esc(c.price)}</strong>` : ""}${act}</article>`;
}

function bodyOf(s: FreeSection, imgs: Array<string | null>, spec: FreeSpec, o: FreeRender, st: { item: number; toggle: boolean }): string {
  const label = ctaLabel(spec, o.contact);
  if (s.kind === "rich" && s.show) {
    const modes = st.toggle ? [] : s.show.modes;
    if (modes.length) st.toggle = true;
    return s.show.items.map((it, i) => itemBlock(it, st.item++, imgs[i] ?? null, { modes, ctas: spec.ctas }, o)).join("");
  }
  if (s.kind === "faq") return `<div class="nx-fs-faq">${s.cards.map((c) => `<details name="${esc(s.id)}" data-reveal><summary>${esc(c.title)}</summary><p>${esc(c.text ?? "")}</p></details>`).join("")}</div>`;
  if (s.kind === "stats") return `<dl class="nx-fs-stats">${s.cards.map((c, k) => `<div class="nx-fs-stat"${rv(k)}><dt>${esc(c.text ?? "")}</dt><dd>${esc(c.title)}</dd></div>`).join("")}</dl>`;
  if (s.kind === "steps") return `<ol class="nx-fs-steps">${s.cards.map((c, k) => `<li class="nx-fs-card"${rv(k)}><h3>${esc(c.title)}</h3>${c.text ? `<p>${esc(c.text)}</p>` : ""}</li>`).join("")}</ol>`;
  if (s.kind === "quotes") return `<div class="nx-fs-grid" data-shape="${gridShape(s.cards.length)}">${s.cards.map((c, k) => `<figure class="nx-fs-card nx-fs-quote"${rv(k)}><blockquote>“${esc(c.text ?? "")}”</blockquote><figcaption>— ${esc(c.title)}</figcaption></figure>`).join("")}</div>`;
  if (s.kind === "gallery") {
    const shots = s.cards.flatMap((c, i) => (imgs[i] ? [`<figure${rv(i)}><img src="${esc(imgs[i] ?? "")}" alt="${esc(c.title || s.title)}" loading="lazy" decoding="async" width="1200" height="900">${c.title ? `<figcaption>${esc(c.title)}</figcaption>` : ""}</figure>`] : []));
    return shots.length ? `<div class="nx-fs-gallery">${shots.join("")}</div>` : "";
  }
  if (s.kind === "features" && s.cards.every((c) => !c.text && !c.price) && !imgs.some(Boolean)) return `<ul class="nx-fs-list">${s.cards.map((c, k) => `<li${rv(k)}>${esc(c.title)}</li>`).join("")}</ul>`;
  if (s.kind === "features" || s.kind === "items") {
    return `<div class="nx-fs-grid" data-shape="${gridShape(s.cards.length)}">${s.cards.map((c, k) => { const h = s.kind === "items" && label ? channel(o.contact, `${label}: ${c.title}`) : null; return card(c, k, imgs[k] ?? null, h && label ? link(h, label, "", `${label}: ${c.title}`) : ""); }).join("")}</div>`;
  }
  return "";
}

function contactOf(title: string, spec: FreeSpec, o: FreeRender, brand: string, alt: boolean): string {
  const c = o.contact ?? null, rows: string[] = [];
  const tel = String(c?.phone ?? "").replace(/\D/g, ""), wa = String(c?.whatsapp ?? "").replace(/\D/g, "");
  if (c?.address) rows.push(`<div><dt>Endereço</dt><dd>${esc(c.address)}</dd></div>`);
  if (c?.hours?.length) rows.push(`<div><dt>Horários</dt><dd>${c.hours.map(esc).join("<br>")}</dd></div>`);
  if (c?.email) rows.push(`<div><dt>E-mail</dt><dd><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></dd></div>`);
  if (tel && tel !== wa) rows.push(`<div><dt>Telefone</dt><dd><a href="tel:+${tel}">${esc(prettyPhone(tel))}</a></dd></div>`);
  if (wa) rows.push(`<div><dt>WhatsApp</dt><dd><a href="https://wa.me/${wa}" target="_blank" rel="noopener noreferrer">${esc(prettyPhone(wa))}</a></dd></div>`);
  const labels = spec.ctas.length ? spec.ctas : [ctaLabel(spec, c)].filter((x): x is string => !!x);
  const acts = labels.map((l, k) => { const h = channel(c, c?.message || `${l} — ${brand}`); return h ? link(h, l, k ? " ghost" : "") : ""; }).join("");
  if (!rows.length && !acts) return "";
  const form = wa ? `<form class="nx-fs-form" data-section="form" action="https://wa.me/${wa}" method="get" target="_blank" rel="noopener noreferrer"><label>Mensagem<textarea name="text" rows="3" required>${esc(c?.message ?? "")}</textarea></label><button class="nx-sc-btn" type="submit">Enviar pelo WhatsApp</button></form>` : "";
  return `<section id="contato" class="nx-fs is-contact${alt ? " alt" : ""}" data-section="contact" data-spy><div class="nx-sc-wrap"><div class="nx-fs-intro" data-reveal><h2>${esc(title)}</h2></div>${rows.length ? `<dl class="nx-fs-rows" data-reveal>${rows.join("")}</dl>` : ""}${acts ? `<div class="nx-sc-actions" data-reveal>${acts}</div>` : ""}${form}</div></section>`;
}

export function renderFreeSite(spec: FreeSpec, o: FreeRender): string {
  const brand = spec.brand ?? o.brand;
  const ph = mapFreePhotos(spec, o.userImages ?? []);
  const st = { item: 0, toggle: false };
  const done: Array<{ id: string; title: string; html: string }> = [];
  let split = 0, declaredContact = false;
  spec.sections.forEach((s, i) => {
    const alt = done.length % 2 === 1;
    if (s.kind === "contact") { declaredContact = true; const html = contactOf(s.title, spec, o, brand, alt); if (html) done.push({ id: "contato", title: s.title, html }); return; }
    const slot = ph.sections[i] ?? { img: null, cards: [] };
    const willToggle = s.kind === "rich" && !st.toggle && (s.show?.modes.length ?? 0) === 2;
    const body = bodyOf(s, slot.cards, spec, o, st);
    if (!body && !s.paras.length && !slot.img) return;
    const text = `<h2>${esc(s.title)}</h2>${s.paras.map((p) => `<p>${esc(p)}</p>`).join("")}`;
    const intro = slot.img ? `<div class="nx-fs-split" data-side="${split++ % 2 ? "left" : "right"}" data-reveal><div>${text}</div>${fig(slot.img, s.title)}</div>` : willToggle ? `<div class="nx-sc-listhead" data-reveal><h2>${esc(s.title)}</h2>${toggleOf(s.show?.modes ?? [])}</div>${s.paras.length ? `<div class="nx-fs-intro">${s.paras.map((p) => `<p>${esc(p)}</p>`).join("")}</div>` : ""}` : `<div class="nx-fs-intro" data-reveal>${text}</div>`;
    done.push({ id: s.id, title: s.title, html: `<section id="${esc(s.id)}" class="nx-fs is-${s.kind}${alt ? " alt" : ""}" data-section="${s.kind}" data-spy><div class="nx-sc-wrap">${intro}${body}</div></section>` });
  });
  if (!declaredContact) { const html = contactOf("Contato", spec, o, brand, done.length % 2 === 1); if (html) done.push({ id: "contato", title: "Contato", html }); }

  const cover = spec.heroPhoto !== null ? ph.hero : ph.hero ?? o.cover ?? null;
  const design = o.design ?? siteDesign(brand, "");
  const title = spec.title ?? brand, lead = spec.lead ?? o.lead ?? "";
  const label = ctaLabel(spec, o.contact), main = label ? channel(o.contact, o.contact?.message || `${label} — ${brand}`) : null;
  const first = done[0];
  const acts = `${main && label ? link(main, label) : ""}${first ? link(`#${first.id}`, first.title, main ? " ghost" : "") : ""}`;
  const copy = `${spec.title && spec.title !== brand ? `<span class="nx-sc-tag">${esc(brand)}</span>` : ""}<h1>${esc(title)}</h1>${lead ? `<p>${esc(lead)}</p>` : ""}${acts ? `<div class="nx-sc-actions">${acts}</div>` : ""}`;
  const hero = spec.hero === "split" && cover
    ? `<section class="nx-sc-hero is-split" data-section="hero"><div class="nx-sc-wrap nx-fs-split" data-side="right"><div>${copy}</div>${fig(cover, brand, true)}</div></section>`
    : `<section class="nx-sc-hero${cover ? " has-img" : " is-center"}" data-section="hero">${cover ? `<img class="nx-sc-cover" src="${esc(cover)}" alt="" fetchpriority="high" decoding="async" width="1920" height="1080">` : ""}<div class="nx-sc-wrap">${copy}</div></section>`;
  const nav = done.slice(0, 7).map((d) => `<a href="#${esc(d.id)}">${esc(d.title)}</a>`).join("");
  const head = `<header class="nx-sc-head" data-section="header"><div class="nx-sc-wrap"><strong class="nx-sc-logo">${esc(brand)}</strong><nav aria-label="Principal">${nav}</nav></div></header>`;
  const desc = (lead || done.map((d) => d.title).join(" · ") || brand).slice(0, 160);
  return `<!doctype html><html lang="pt-BR" data-app="site"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(brand)}</title><meta name="description" content="${esc(desc)}"><meta property="og:title" content="${esc(brand)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:type" content="website">${cover ? `<meta property="og:image" content="${esc(cover)}"><meta name="twitter:card" content="summary_large_image">` : ""}<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${designFonts(design)}&display=swap"><style id="nx-showcase-css">${SHOWCASE_CSS}${SHOWCASE_FINISH_CSS}${FREE_CSS}${spec.motion ? SHOWCASE_MOTION_CSS + FREE_MOTION_CSS : ""}${designCss(design)}</style></head><body class="nx-sc${spec.dark ? " is-dark" : ""}" data-nx-site="free"${spec.motion ? "" : ' data-motion="off"'}${accentOf(spec.accent) ? ` style="${accentOf(spec.accent)}"` : ""}>${head}<main id="inicio">${hero}${done.map((d) => d.html).join("")}</main><footer class="nx-sc-foot"><div class="nx-sc-wrap">© ${esc(brand)}</div></footer>${siteData({ brand, site: spec, o })}<script id="nx-showcase-js">${SHOWCASE_RUNTIME}</script></body></html>`;
}

/** Portão da entrega: um título principal, nenhum link morto ou executável e todo atalho com destino na página. */
export function auditFreeSite(html: string): string[] {
  const out: string[] = [];
  if ((html.match(/<h1\b/g) ?? []).length !== 1) out.push("h1");
  if (/href="#"|href=""|javascript:/i.test(html.replace(/<script\b[\s\S]*?<\/script>/g, ""))) out.push("link");
  for (const m of html.matchAll(/href="#([^"]+)"/g)) if (!html.includes(`id="${m[1]}"`)) out.push(`anchor:${m[1]}`);
  return out;
}

/** Formas das seções livres: só tokens da vitrine (--bg/--fg/--mut/--card/--line/--acc), nenhum valor por nicho. */
export const FREE_CSS = `
.nx-fs{padding:clamp(3rem,8vw,6rem) 0;scroll-margin-top:4.5rem}
.nx-fs.alt{background:color-mix(in oklab,var(--fg) 3.5%,transparent);border-block:1px solid var(--line)}
.nx-fs h2{font-size:clamp(1.6rem,3.6vw,2.6rem);line-height:1.15;letter-spacing:-.02em;margin:0 0 1rem;text-wrap:balance;max-width:24ch}
.nx-fs-intro,.nx-fs .nx-fs-split{margin-bottom:clamp(1.5rem,4vw,2.75rem)}.nx-fs-intro:last-child,.nx-fs .nx-fs-split:last-child{margin-bottom:0}
.nx-fs-intro p,.nx-fs-split p{max-width:68ch;margin:0 0 1rem;color:var(--mut);font-size:clamp(1rem,1.4vw,1.12rem)}
.nx-fs-split{display:grid;gap:clamp(1.5rem,4vw,3.5rem);align-items:center}.nx-fs-split>*{min-width:0}
.nx-fs-grid{display:grid;gap:1rem;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr))}
.nx-fs-card{min-width:0;display:grid;gap:.55rem;align-content:start;padding:clamp(1.1rem,2.4vw,1.6rem);border:1px solid var(--line);border-radius:20px;background:var(--card);transition:transform .5s var(--ease),box-shadow .5s var(--ease),border-color .5s}
.nx-sc.is-dark .nx-fs-card{background:linear-gradient(145deg,rgba(255,255,255,.08),rgba(255,255,255,.02));backdrop-filter:blur(18px)}
.nx-fs-card h3{margin:0;font-size:1.1rem;line-height:1.3;overflow-wrap:anywhere}.nx-fs-card p{margin:0;color:var(--mut)}
.nx-fs-price{font-size:1.3rem;font-variant-numeric:tabular-nums}
.nx-fs-card .nx-sc-btn{justify-self:start;margin-top:.35rem;min-height:44px}
.nx-fs-list{list-style:none;margin:0;padding:0;display:grid;gap:0 2.5rem;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))}
.nx-fs-list li{position:relative;padding:.95rem 0 .95rem 2rem;border-bottom:1px solid var(--line);font-weight:600;overflow-wrap:anywhere}
.nx-fs-list li::before{content:"";position:absolute;left:.2rem;top:1.35rem;width:.7rem;height:.7rem;border-radius:50%;background:var(--acc);box-shadow:0 0 0 4px color-mix(in oklab,var(--acc) 22%,transparent)}
.nx-fs-steps{list-style:none;margin:0;padding:0;counter-reset:nxs;display:grid;gap:1rem;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))}
.nx-fs-steps li{counter-increment:nxs}
.nx-fs-steps li::before{content:counter(nxs,decimal-leading-zero);display:inline-grid;place-items:center;width:2.6rem;height:2.6rem;border-radius:50%;background:var(--acc);color:var(--acc-fg);font-weight:800;font-variant-numeric:tabular-nums}
.nx-fs-stats{margin:0;display:grid;gap:1rem 2rem;grid-template-columns:repeat(auto-fit,minmax(min(100%,170px),1fr))}
.nx-fs-stat{min-width:0;padding:1.25rem 0;border-top:2px solid var(--acc);display:flex;flex-direction:column-reverse;gap:.35rem}
.nx-fs-stat dd{margin:0;font-size:clamp(2.2rem,5.5vw,3.6rem);font-weight:800;line-height:1;letter-spacing:-.03em;font-variant-numeric:tabular-nums}.nx-fs-stat dt{color:var(--mut)}
.nx-fs-faq{max-width:820px}.nx-fs-faq details{border-bottom:1px solid var(--line)}
.nx-fs-faq summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:1rem;min-height:60px;padding:.5rem 0;font-weight:700;font-size:1.05rem}
.nx-fs-faq summary::-webkit-details-marker{display:none}
.nx-fs-faq summary::after{content:"+";flex:none;display:grid;place-items:center;width:2rem;height:2rem;border-radius:50%;border:1px solid var(--line);font-weight:400;font-size:1.25rem;transition:transform .4s var(--ease),background-color .3s}
.nx-fs-faq details[open] summary::after{transform:rotate(45deg);background:var(--acc);color:var(--acc-fg);border-color:transparent}
.nx-fs-faq details p{margin:0 0 1.25rem;color:var(--mut);max-width:68ch}
.nx-fs-quote{margin:0}.nx-fs-quote blockquote{margin:0;font-size:1.08rem;line-height:1.6}.nx-fs-quote figcaption{color:var(--mut);font-weight:700}
.nx-fs-gallery{display:grid;gap:.75rem;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))}
.nx-fs-gallery figure{position:relative;margin:0;border-radius:18px;overflow:hidden;min-width:0}
.nx-fs-gallery img{display:block;width:100%;height:100%;aspect-ratio:4/3;object-fit:cover;transition:transform 1.4s var(--ease)}
.nx-fs-gallery figcaption{position:absolute;inset:auto 0 0 0;padding:2rem 1rem .9rem;color:#fff;font-weight:700;background:linear-gradient(transparent,rgba(0,0,0,.75))}
.nx-fs-rows{display:grid;gap:.7rem;margin:0 0 1.5rem;max-width:640px}.nx-fs-rows div{display:grid;grid-template-columns:minmax(0,6.5rem) minmax(0,1fr);gap:1rem}.nx-fs-rows dt{color:var(--mut)}.nx-fs-rows dd{margin:0;overflow-wrap:anywhere}.nx-fs-rows a{color:inherit}
.nx-fs-form{display:grid;gap:.75rem;max-width:520px;margin-top:1.75rem}.nx-fs-form label{display:grid;gap:.35rem;font-weight:600}
.nx-fs-form textarea{font:inherit;color:inherit;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:.85rem 1rem;min-height:110px;resize:vertical}
.nx-fs-form .nx-sc-btn{justify-self:start;border:0;font:inherit;font-weight:700;cursor:pointer}
.nx-sc-hero.is-center{align-items:center;text-align:center;background:radial-gradient(60rem 30rem at 50% -10%,color-mix(in oklab,var(--acc) 20%,transparent),transparent 70%)}
.nx-sc-hero.is-center h1,.nx-sc-hero.is-center p{margin-inline:auto}.nx-sc-hero.is-center .nx-sc-actions{justify-content:center}
.nx-sc-hero.is-split{min-height:0;align-items:center}.nx-sc-hero .nx-sc-tag{display:block;margin-bottom:1rem}
@media(min-width:860px){.nx-fs-split{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.nx-fs-split[data-side="left"] .nx-sc-media{order:-1}
.nx-fs-grid[data-shape="duo"]{grid-template-columns:repeat(2,minmax(0,1fr))}
.nx-fs-grid[data-shape^="bento"],.nx-fs-grid[data-shape="grid"]{grid-template-columns:repeat(3,minmax(0,1fr))}
.nx-fs-grid[data-shape^="bento"]>:first-child,.nx-fs-grid[data-shape="bento-a"]>:last-child{grid-column:span 2}
.nx-fs-grid[data-shape^="bento"]>:first-child h3{font-size:1.5rem}}
@media(hover:hover){.nx-fs-card:hover{transform:translateY(-4px);border-color:color-mix(in oklab,var(--acc) 45%,var(--line));box-shadow:0 30px 70px -45px var(--glow)}.nx-fs-gallery figure:hover img{transform:scale(1.06)}}`;

/** Entrada escalonada dos cartões: só com o script ativo e sem redução de movimento. */
export const FREE_MOTION_CSS = `
@media(prefers-reduced-motion:no-preference){.nx-sc-js .nx-fs-card.is-in,.nx-sc-js .nx-fs-stat.is-in,.nx-sc-js .nx-fs-list li.is-in,.nx-sc-js .nx-fs-gallery figure.is-in{animation:nx-sc-rise .8s var(--ease) backwards;animation-delay:calc(var(--i,0)*70ms)}}`;
