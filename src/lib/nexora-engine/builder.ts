/**
 * ETAPA 10 — SITE BUILDER (RENDERIZAÇÃO).
 * A engine renderiza componentes a partir da árvore de composição usando os
 * DESIGN TOKENS do projeto. Inteligência (decisões) e renderização
 * (implementação) ficam separadas.
 */
import { applyHamburgerNav } from "../site-nav-menu";
import { resolveSectionType } from "./catalog";
import type {
  Briefing,
  CompositionTree,
  CopyBrief,
  DesignSystem,
  SectionNode,
  WebsiteContentContract,
} from "./types";
import { designSystemCss } from "./design-system";
import type { CtaPlan } from "./cta";
import { artDirectionCss, type ArtDirection } from "./art-direction";
import { mobileCompositionCss, mobileStickyCtaHtml, type MobilePlan } from "./mobile-composition";
import { interactionCss, interactionScript, mapEmbed, type InteractionNeeds } from "./interactions";
import { recordEngineError } from "./errors";

const esc = (s: unknown) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

type Ctx = { b: Briefing; contract: WebsiteContentContract; cta: CtaPlan };

function img(src: string, alt: string, cls = "") {
  if (!src) return "";
  return `<img class="${cls}" src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async" />`;
}

function btn(label: string, href: string, kind: "primary" | "ghost" = "primary") {
  if (!label || !href) return "";
  const ext = /^https?:/i.test(href) ? ' target="_blank" rel="noopener"' : "";
  return `<a class="btn btn-${kind}" href="${esc(href)}"${ext}>${esc(label)}</a>`;
}

function sectionShell(sec: SectionNode, inner: string, extraClass = "") {
  return `<section id="${esc(sec.type)}" data-section="${esc(sec.type)}" data-variant="${esc(sec.variant)}" data-role="${esc(sec.conversionRole)}" class="sec sec-${esc(sec.type)} v-${esc(sec.variant)} ${extraClass}"><div class="wrap">${inner}</div></section>`;
}

function head(title: string, lead?: string) {
  return `<header class="sec-head"><h2>${esc(title)}</h2>${lead ? `<p class="lead">${esc(lead)}</p>` : ""}</header>`;
}

function closing(text?: string) {
  return text ? `<p class="section-close">${esc(text)}</p>` : "";
}

/** Serviço: nome e preço na mesma linha; descrição embaixo; CTA contextual. */
function serviceRow(d: Record<string, string>, showCta: boolean): string {
  const price = d.price ? `<span class="price">${esc(d.price)}</span>` : "";
  return `<div class="svc-head"><h3>${esc(d.title)}</h3>${price}</div>${d.text ? `<p>${esc(d.text)}</p>` : ""}${showCta && d.ctaLabel && d.ctaHref ? `<a class="svc-cta" href="${esc(d.ctaHref)}" target="_blank" rel="noopener">${esc(d.ctaLabel)}</a>` : ""}`;
}

/** Âncora real de cada seção renderizada (mesma regra usada no HTML). */
export function sectionAnchorId(type: string): string {
  if (type === "hero") return "inicio";
  if (type === "contact" || type === "contact_form") return "contato";
  if (type === "menu") return "cardapio";
  return type;
}

function renderSection(sec: SectionNode, ctx: Ctx): string {
  const comp = sec.components[0];
  if (!comp) return "";
  const ct = comp.content as Record<string, string>;
  const data = comp.data;
  const { b, cta } = ctx;
  const brand = b.businessName ?? "";
  const primaryAllowed = cta.allowedSections.includes(sec.type);

  switch (sec.type) {
    case "hero": {
      const media = ct.image
        ? `<div class="hero-media">${img(ct.image, `${brand} — ${b.subniche ?? b.niche}`)}</div>`
        : "";
      const copy = `<div class="hero-copy">
        ${ct.eyebrow ? `<p class="eyebrow">${esc(ct.eyebrow)}</p>` : ""}
        <h1>${esc(ct.headline)}</h1>
        ${ct.sub ? `<p class="lead">${esc(ct.sub)}</p>` : ""}
        <div class="actions">${btn(ct.ctaPrimary, ct.ctaPrimaryHref || cta.base)}${btn(ct.ctaSecondary, "#servicos", "ghost")}</div>
        ${ct.hint ? `<p class="hint">${esc(ct.hint)}</p>` : ""}
      </div>`;
      return `<section id="inicio" data-section="hero" data-variant="${esc(sec.variant)}" class="sec hero v-${esc(sec.variant)}"><div class="wrap hero-grid">${sec.variant === "split-media" ? copy + media : sec.variant === "full-bleed" ? media + copy : copy + media}</div></section>`;
    }
    case "highlights":
      if (!data.length) return "";
      return sectionShell(
        sec,
        head(ct.title, ct.lead) +
          `<ul class="strip">${data.map((d) => `<li><span>${esc(d.title)}</span></li>`).join("")}</ul>` +
          closing(ct.closing),
      );
    case "services": {
      const items = data.filter((d) => String(d.title ?? "").trim().length >= 2);
      if (!items.length) return "";
      const withCta = true;
      if (sec.variant === "editorial-list" || sec.variant === "table")
        return sectionShell(
          sec,
          head(ct.title, ct.lead) +
            `<ul class="ed-list">${items.map((d) => `<li>${serviceRow(d, withCta)}</li>`).join("")}</ul>` +
            closing(ct.closing),
        );
      if (sec.variant === "accordion")
        return sectionShell(
          sec,
          head(ct.title, ct.lead) +
            `<div class="acc">${items.map((d) => `<details><summary>${esc(d.title)}${d.price ? ` — ${esc(d.price)}` : ""}</summary>${d.text ? `<p>${esc(d.text)}</p>` : ""}</details>`).join("")}</div>` +
            closing(ct.closing),
        );
      if (sec.variant === "bento")
        return sectionShell(
          sec,
          head(ct.title, ct.lead) +
            `<div class="bento">${items.map((d, i) => `<article class="card b-${i % 5}">${serviceRow(d, withCta)}</article>`).join("")}</div>` +
            closing(ct.closing),
        );
      if (sec.variant === "showcase")
        return sectionShell(
          sec,
          head(ct.title, ct.lead) +
            `<div class="showcase">${items.map((d, i) => `<article class="show ${i === 0 ? "featured" : ""}">${serviceRow(d, withCta)}</article>`).join("")}</div>` +
            closing(ct.closing),
        );
      return sectionShell(
        sec,
        head(ct.title, ct.lead) +
          `<div class="grid cards">${items.map((d) => `<article class="card">${serviceRow(d, withCta)}</article>`).join("")}</div>` +
          closing(ct.closing),
      );
    }
    case "benefits": {
      if (!data.length) return "";
      if (sec.variant === "alternating")
        return sectionShell(
          sec,
          head(ct.title, ct.lead) +
            `<div class="alt">${data.map((d, i) => `<div class="alt-row ${i % 2 ? "rev" : ""}"><div><h3>${esc(d.title)}</h3><p>${esc(d.text)}</p></div></div>`).join("")}</div>` +
            closing(ct.closing),
        );
      if (sec.variant === "ribbon")
        return sectionShell(
          sec,
          head(ct.title, ct.lead) +
            `<ul class="ribbon">${data.map((d) => `<li><h3>${esc(d.title)}</h3><p>${esc(d.text)}</p></li>`).join("")}</ul>` +
            closing(ct.closing),
        );
      return sectionShell(
        sec,
        head(ct.title, ct.lead) +
          `<div class="grid icons">${data.map((d) => `<article class="card"><h3>${esc(d.title)}</h3><p>${esc(d.text)}</p></article>`).join("")}</div>` +
          closing(ct.closing),
      );
    }
    case "gallery": {
      if (!data.length) return sectionShell(sec, head(ct.title, ct.lead) + closing(ct.closing));
      const cls =
        sec.variant === "mosaic" ? "mosaic" : sec.variant === "masonry" ? "masonry" : "grid gal";
      // GALERIA FUNCIONAL: cada foto abre em tela cheia com teclado e foco.
      const figures = data
        .map((d, i) => {
          const alt = `${brand} — imagem ${i + 1}`;
          return `<figure class="g-${i % 5}"><button type="button" class="gal-open" data-lightbox="${esc(d.image!)}" data-lightbox-alt="${esc(alt)}" aria-label="Ampliar ${esc(alt)}">${img(d.image!, alt)}</button></figure>`;
        })
        .join("");
      return sectionShell(
        sec,
        head(ct.title, ct.lead) + `<div class="${cls}">${figures}</div>` + closing(ct.closing),
      );
    }

    case "about":
      if (!ct.text) return "";
      return sectionShell(
        sec,
        `<div class="split${ct.image ? "" : " single"}${sec.variant === "editorial" ? " editorial" : ""}"><div><h2>${esc(ct.title)}</h2>${ct.lead ? `<p class="lead">${esc(ct.lead)}</p>` : ""}${ct.text ? `<p>${esc(ct.text)}</p>` : ""}</div>${ct.image ? `<div class="split-media">${img(ct.image, `Sobre ${brand}`)}</div>` : ""}</div>`,
      );
    case "process": {
      if (!data.length) return "";
      return sectionShell(
        sec,
        head(ct.title, ct.lead) +
          `<ol class="process-list">${data.map((d) => `<li class="card"><h3>${esc(d.title)}</h3>${d.text ? `<p>${esc(d.text)}</p>` : ""}</li>`).join("")}</ol>` +
          closing(ct.closing),
      );
    }
    case "testimonials": {
      if (!data.length) return "";
      return sectionShell(
        sec,
        head(ct.title, ct.lead) +
          `<div class="grid quotes">${data.map((d) => `<blockquote class="card"><p>${esc(d.text)}</p><cite>${esc(d.title)}</cite></blockquote>`).join("")}</div>` +
          closing(ct.closing),
      );
    }
    case "team":
      if (!data.length) return "";
      return sectionShell(
        sec,
        head(ct.title, ct.lead) +
          `<div class="grid team">${data.map((d) => `<article class="card">${d.image ? img(d.image, esc(d.title)) : ""}<h3>${esc(d.title)}</h3>${d.text ? `<p>${esc(d.text)}</p>` : ""}</article>`).join("")}</div>` +
          closing(ct.closing),
      );
    case "pricing": {
      const prices = data.filter(
        (d) => String(d.title ?? "").trim().length >= 2 && String(d.price ?? "").trim(),
      );
      if (!prices.length) return "";
      return sectionShell(
        sec,
        head(ct.title, ct.lead) +
          `<div class="grid price-grid">${prices.map((d) => `<article class="card">${serviceRow(d, true)}</article>`).join("")}</div>` +
          closing(ct.closing),
      );
    }
    case "faq": {
      const qs = data.filter(
        (d) => String(d.title ?? "").trim().length > 5 && String(d.text ?? "").trim().length > 2,
      );
      if (!qs.length) return "";
      return sectionShell(
        sec,
        head(ct.title, ct.lead) +
          `<div class="acc ${sec.variant === "two-col" ? "two-col" : ""}">${qs.map((d) => `<details><summary>${esc(d.title)}</summary><p>${esc(d.text)}</p></details>`).join("")}</div>` +
          closing(ct.closing),
      );
    }
    case "location": {
      if (!data.length) return "";
      // MAPA REAL a partir do endereço informado (sem endereço, sem mapa).
      const address = data.find((d) => /endere/i.test(String(d.title ?? "")))?.text ?? "";
      const map = mapEmbed([address, ct.city ?? ""].filter(Boolean).join(", "), brand);
      const factItem = (d: { title?: unknown; text?: unknown }) => {
        const label = String(d.title ?? "").trim();
        const text = String(d.text ?? "").trim();
        if (!text) return "";
        return `<li>${label ? `<strong>${esc(label)}:</strong> ` : ""}${esc(text)}</li>`;
      };
      const facts = `<ul class="facts">${data.map(factItem).join("")}</ul>`;

      return sectionShell(
        sec,
        head(ct.title, ct.lead) +
          `<div class="split${map ? "" : " single"}">${facts}${map}</div>` +
          closing(ct.closing),
      );
    }

    case "contact": {
      const rows: string[] = [];
      if (ct.whatsapp)
        rows.push(
          `<li><a href="https://wa.me/${esc(ct.whatsapp)}" target="_blank" rel="noopener">WhatsApp ${esc(ct.whatsappPretty || "")}</a></li>`,
        );
      if (ct.phone) rows.push(`<li><a href="tel:+${esc(ct.phone)}">Telefone</a></li>`);
      if (ct.email) rows.push(`<li><a href="mailto:${esc(ct.email)}">${esc(ct.email)}</a></li>`);
      if (ct.instagram)
        rows.push(
          `<li><a href="https://instagram.com/${esc(String(ct.instagram).replace("@", ""))}" target="_blank" rel="noopener">${esc(ct.instagram)}</a></li>`,
        );
      if (!rows.length) return "";
      return `<section id="contato" data-section="contact" data-variant="${esc(sec.variant)}" class="sec sec-contact v-${esc(sec.variant)}"><div class="wrap">${head(ct.title, ct.lead)}${ct.hint ? `<p class="hint">${esc(ct.hint)}</p>` : ""}<div class="split"><ul class="facts">${rows.join("")}</ul><div class="panel">${btn(ct.ctaLabel, ct.ctaHref || cta.base)}</div></div>${closing(ct.closing)}</div></section>`;
    }
    // FORMULÁRIO REAL: campos verdadeiros, validação, estados e envio de lead.
    case "contact_form": {
      const alt: string[] = [];
      if (ct.whatsapp)
        alt.push(
          `<a href="https://wa.me/${esc(ct.whatsapp)}" target="_blank" rel="noopener">WhatsApp</a>`,
        );
      if (ct.phone) alt.push(`<a href="tel:+${esc(ct.phone)}">Telefone</a>`);
      if (ct.email) alt.push(`<a href="mailto:${esc(ct.email)}">${esc(ct.email)}</a>`);
      const form = `<form class="nx-form" data-nexora-lead-form data-nexora-lead="true" novalidate>
        <div class="fld"><label for="nx-name">Nome</label><input id="nx-name" name="name" type="text" autocomplete="name" maxlength="120" required /></div>
        <div class="fld"><label for="nx-email">E-mail</label><input id="nx-email" name="email" type="email" autocomplete="email" maxlength="180" /></div>
        <div class="fld"><label for="nx-phone">Telefone / WhatsApp</label><input id="nx-phone" name="phone" type="tel" autocomplete="tel" maxlength="40" /></div>
        <div class="fld"><label for="nx-msg">Mensagem</label><textarea id="nx-msg" name="message" maxlength="1200"></textarea></div>
        <div class="hp"><label for="nx-site">Não preencha</label><input id="nx-site" name="website" type="text" tabindex="-1" autocomplete="off" /></div>
        <button class="btn btn-primary" type="submit">${esc(ct.submit || "Enviar mensagem")}</button>
        <p data-nexora-status role="status" aria-live="polite"></p>
      </form>`;
      const aside = alt.length
        ? `<div><ul class="facts">${alt.map((a) => `<li>${a}</li>`).join("")}</ul>${ct.hint ? `<p class="hint">${esc(ct.hint)}</p>` : ""}</div>`
        : "";
      return `<section id="contato" data-section="contact_form" data-variant="${esc(sec.variant)}" class="sec sec-contact sec-contact-form v-${esc(sec.variant)}"><div class="wrap">${head(ct.title, ct.lead)}<div class="${aside && sec.variant === "split-form" ? "nx-form-grid" : ""}">${form}${aside}</div>${closing(ct.closing)}</div></section>`;
    }
    // AGENDAMENTO: só existe com canal real informado pelo cliente.
    case "booking": {
      const href = ct.ctaHref || cta.base;
      if (!href) {
        recordEngineError({
          code: "BOOKING_WITHOUT_CHANNEL",
          stage: "RENDER",
          cause: "agendamento pedido sem canal real (WhatsApp, telefone, e-mail ou link)",
          severity: "critical",
          recovery: "seção não renderizada para não prometer agendamento inexistente",
          context: { section: sec.type },
        });
        return "";
      }
      const slots = data.length
        ? `<ul class="facts">${data
            .map((d) => {
              const label = String(d.title ?? "").trim();
              const text = String(d.text ?? "").trim();
              if (!text) return "";
              return `<li>${label ? `<strong>${esc(label)}:</strong> ` : ""}${esc(text)}</li>`;
            })
            .join("")}</ul>`
        : "";

      return sectionShell(
        sec,
        head(ct.title, ct.lead) +
          // Ação própria da seção (não é repetição do CTA global): classe dedicada.
          `<div class="split${slots ? "" : " single"}">${slots}<div class="panel"><a class="btn btn-book" href="${href}">${esc(ct.ctaLabel || "Agendar")}</a></div></div>` +
          closing(ct.closing),
        "sec-booking",
      );
    }
    case "menu": {
      if (!data.length) return "";
      const groups = new Map<string, Array<Record<string, string>>>();
      for (const d of data) {
        const key = d.category || ct.title || "Cardápio";
        groups.set(key, [...(groups.get(key) ?? []), d]);
      }
      const blocks = Array.from(groups.entries())
        .map(
          ([name, rows]) =>
            `<div class="rich-menu-category"><h3>${esc(name)}</h3>${rows
              .map(
                (r) =>
                  `<article><div><strong>${esc(r.title)}</strong>${r.text ? `<p>${esc(r.text)}</p>` : ""}</div>${r.price ? `<b>${esc(r.price)}</b>` : ""}</article>`,
              )
              .join("")}</div>`,
        )
        .join("");
      return `<section id="cardapio" data-section="menu" data-rich-section="menu" data-variant="${esc(sec.variant)}" class="sec sec-services sec-menu v-${esc(sec.variant)}"><div class="wrap">${head(ct.title, ct.lead)}<div class="rich-menu">${blocks}</div>${closing(ct.closing)}</div></section>`;
    }
    case "products": {
      const items = data.filter((d) => String(d.title ?? "").trim().length >= 2);
      if (!items.length) return "";
      return sectionShell(
        sec,
        head(ct.title, ct.lead) +
          `<div class="grid cards">${items.map((d) => `<article class="card">${d.image ? img(d.image, esc(d.title)) : ""}<h3>${esc(d.title)}</h3>${d.text ? `<p>${esc(d.text)}</p>` : ""}</article>`).join("")}</div>` +
          closing(ct.closing),
        "sec-products",
      );
    }
    case "stats": {
      if (!data.length) return "";
      return sectionShell(
        sec,
        head(ct.title, ct.lead) +
          `<ul class="strip">${data.map((d) => `<li><span>${esc(d.title)}</span></li>`).join("")}</ul>` +
          closing(ct.closing),
      );
    }
    case "cta":
      if (!primaryAllowed) return "";
      return sectionShell(
        sec,
        `<div class="cta-block"><h2>${esc(ct.title)}</h2>${ct.lead ? `<p class="lead">${esc(ct.lead)}</p>` : ""}<div class="actions">${btn(ct.cta, ct.ctaHref || cta.base)}</div>${closing(ct.closing)}</div>`,
      );
    case "footer": {
      const bits = [ct.address, ct.hours, ct.contact]
        .filter(Boolean)
        .map((x) => `<p class="muted">${esc(x)}</p>`)
        .join("");
      return `<footer data-section="footer" class="site-footer"><div class="wrap"><p>${esc(brand)}${ct.city ? ` · ${esc(ct.city)}` : ""}</p>${bits}<p class="muted">© ${new Date().getFullYear()} ${esc(brand)}. Todos os direitos reservados.</p></div></footer>`;
    }
    default: {
      // Nunca um título pelado: sem conteúdo real a seção não é publicada.
      const body = [ct.lead, ct.text, ct.closing].filter(Boolean).join(" ");
      if (!ct.title || !body) {
        recordEngineError({
          code: "SECTION_WITHOUT_RENDERER",
          stage: "RENDER",
          cause: `tipo "${sec.type}" chegou ao renderizador sem conteúdo aproveitável`,
          severity: "critical",
          recovery: "seção descartada (nenhum bloco vazio é publicado)",
          context: { section: sec.type, variant: sec.variant },
        });
        return "";
      }
      return sectionShell(
        sec,
        head(ct.title, ct.lead) + `<div class="prose"><p>${esc(body)}</p></div>`,
      );
    }
  }
}

function baseCss(ds: DesignSystem): string {
  const cardStyle =
    ds.card.style === "elevated"
      ? "background:var(--surface);box-shadow:var(--shadow);border:0;"
      : ds.card.style === "glass"
        ? "background:color-mix(in srgb, var(--surface) 70%, transparent);backdrop-filter:blur(14px);border:1px solid var(--border);"
        : ds.card.style === "flat"
          ? "background:var(--surface-alt);border:0;"
          : "background:var(--surface);border:1px solid var(--border);";
  const btnPrimary =
    ds.button.style === "outline"
      ? "background:transparent;color:var(--primary);border:1.5px solid var(--primary);"
      : ds.button.style === "gradient"
        ? "background:linear-gradient(120deg,var(--primary),color-mix(in srgb,var(--accent) 45%,var(--primary)));color:var(--on-primary);border:0;"
        : ds.button.style === "ghost"
          ? "background:color-mix(in srgb,var(--primary) 12%,transparent);color:var(--primary);border:0;"
          : "background:var(--primary);color:var(--on-primary);border:0;";

  return `${designSystemCss(ds)}
*,*::before,*::after{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--text);font-family:var(--font-body);line-height:${ds.typography.lineHeight};-webkit-font-smoothing:antialiased}
img{max-width:100%;height:auto;display:block;border-radius:var(--img-radius);filter:var(--img-filter)}
h1,h2,h3{color:var(--heading,var(--text));font-family:var(--font-display);font-weight:${ds.typography.headingWeight};letter-spacing:${ds.typography.letterSpacing};margin:0 0 .5em}
h1{font-size:clamp(2rem,6vw,var(--h1));line-height:1.08}
h2{font-size:clamp(1.5rem,4.4vw,var(--h2));line-height:1.15}
h3{font-size:clamp(1.1rem,3vw,var(--h3))}
p{margin:0 0 1em;overflow-wrap:anywhere}
.wrap{max-width:var(--container);margin:0 auto;padding:0 var(--gutter);width:100%}
.sec{padding:var(--section-y) 0}
.sec:nth-of-type(even){background:var(--surface-alt)}
.sec-head{max-width:62ch;margin-bottom:calc(var(--gap)*1.5)}
.lead{color:var(--muted);font-size:1.05rem}
.section-close{max-width:68ch;margin:calc(var(--gap)*1.15) 0 0;color:var(--muted)}
.eyebrow{text-transform:uppercase;letter-spacing:.18em;font-size:.75rem;color:var(--accent);margin:0 0 1rem}
.hint{color:var(--muted);font-size:.85rem}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:${ds.button.paddingY} ${ds.button.paddingX};border-radius:${ds.button.radius};font-weight:${ds.button.weight};text-decoration:none;transition:transform var(--motion) var(--ease),opacity var(--motion) var(--ease);${ds.button.uppercase ? "text-transform:uppercase;letter-spacing:.08em;font-size:.85rem;" : ""}}
.btn:hover{transform:translateY(-2px)}
.btn-primary,.btn-book{${btnPrimary}}
.btn-ghost{background:transparent;color:var(--text);border:1px solid var(--border)}
.actions{display:flex;flex-wrap:wrap;gap:.75rem;margin-top:1.25rem}
.card{${cardStyle}border-radius:${ds.card.radius};padding:${ds.card.padding}}
.grid{display:grid;gap:var(--gap);grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))}
.hero{padding:calc(var(--section-y)*1.15) 0}
.hero-grid{display:grid;gap:calc(var(--gap)*1.5);grid-template-columns:1.05fr .95fr;align-items:center}
.v-centered-statement .hero-grid,.v-editorial-overlap .hero-grid{grid-template-columns:1fr;text-align:${ds.hierarchy === "impact" ? "center" : "left"}}
.v-centered-statement .actions{justify-content:${ds.hierarchy === "impact" ? "center" : "flex-start"}}
.hero-media img{aspect-ratio:var(--img-ratio);object-fit:cover;width:100%;box-shadow:var(--shadow-lg)}
.strip{list-style:none;display:flex;flex-wrap:wrap;gap:var(--gap);margin:0;padding:0}
.strip li{flex:1 1 220px;background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);padding:1rem 1.25rem;font-weight:600}
.ed-list{list-style:none;margin:0;padding:0;border-top:1px solid var(--border)}
.ed-list li{display:grid;gap:.35rem;padding:1.25rem 0;border-bottom:1px solid var(--border)}
.ed-list h3{margin:0}
.price{color:var(--accent);font-weight:700;white-space:nowrap}
.svc-head{display:flex;align-items:baseline;justify-content:space-between;gap:1rem}
.svc-head h3{margin:0}
.svc-cta{display:inline-block;margin-top:.6rem;color:var(--accent);font-weight:600;text-decoration:none;font-size:.92rem}
.svc-cta:hover{text-decoration:underline}
.facts strong{color:var(--text)}
.table .row{display:grid;grid-template-columns:minmax(160px,1fr) 2fr;gap:1rem;padding:1rem 0;border-bottom:1px solid var(--border)}
.acc details{border:1px solid var(--border);border-radius:var(--radius);padding:1rem 1.15rem;margin-bottom:.65rem;background:var(--surface)}
.acc summary{cursor:pointer;font-weight:600}
.acc.two-col{columns:2;column-gap:var(--gap)}
.bento{display:grid;gap:var(--gap);grid-template-columns:repeat(6,1fr)}
.bento .card{grid-column:span 2}
.bento .b-0{grid-column:span 4}
.bento .b-3{grid-column:span 3}
.bento .b-4{grid-column:span 3}
.showcase{display:grid;gap:var(--gap);grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr))}
.show{border-left:3px solid var(--accent);padding:.25rem 0 .25rem 1rem}
.show.featured{grid-column:1/-1;border-left-width:5px}
.alt-row{padding:1.25rem 0;border-bottom:1px solid var(--border)}
.ribbon{list-style:none;margin:0;padding:0;display:grid;gap:var(--gap);grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr))}
.ribbon li{border-top:3px solid var(--accent);padding-top:1rem}
.mosaic{display:grid;gap:var(--gap);grid-template-columns:repeat(4,1fr)}
.mosaic figure{margin:0;grid-column:span 1}
.mosaic .g-0{grid-column:span 2;grid-row:span 2}
.masonry{columns:3;column-gap:var(--gap)}
.masonry figure{margin:0 0 var(--gap);break-inside:avoid}
.gal figure{margin:0}
.gal img,.mosaic img{aspect-ratio:var(--img-ratio);object-fit:cover;width:100%;height:100%}
.split{display:grid;gap:calc(var(--gap)*1.25);grid-template-columns:1fr 1fr;align-items:center}
.split.editorial{grid-template-columns:1.4fr .6fr}
.split.single,.split:has(>:only-child){grid-template-columns:minmax(0,1fr)}
.split-media img{aspect-ratio:var(--img-ratio);object-fit:cover;width:100%}
.sec-about .split{width:100%;max-width:none;grid-template-columns:minmax(0,2.7fr) minmax(14rem,.7fr);align-items:start;gap:clamp(.65rem,1.2vw,1rem)}
.sec-about .split>div:first-child{width:100%;max-width:none}
.sec-about .split>div:first-child h2{font-size:clamp(2.25rem,3vw,3rem);line-height:1.08}
.sec-about .split>div:first-child :is(p,.lead){width:100%;max-width:none;font-size:clamp(1.2rem,1.55vw,1.48rem);line-height:1.55}
.sec-about .split-media img{aspect-ratio:4/5;height:auto}
.sec-about-continuation .wrap{max-width:min(1100px,88vw)}
.sec-about-continuation p{max-width:82ch;font-size:clamp(1.08rem,1.35vw,1.28rem);line-height:1.75;margin:0}
.steps,.timeline,.numbered{list-style:none;margin:0;padding:0;display:grid;gap:var(--gap);grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr))}
.sec-process .wrap{max-width:min(1100px,88vw)}
.sec-process :is(.steps,.timeline,.numbered){grid-template-columns:minmax(0,1fr);gap:1rem}
.sec-process :is(.steps,.timeline,.numbered)>li{display:grid;grid-template-columns:auto minmax(0,1fr);grid-template-rows:auto auto;column-gap:1.5rem;row-gap:.35rem;width:100%;padding:1.5rem 1.75rem}
.sec-process :is(.steps,.timeline,.numbered)>li>.step-n{grid-column:1;grid-row:1/3}
.sec-process :is(.steps,.timeline,.numbered)>li>:not(.step-n){grid-column:2}
.sec-process :is(.steps,.timeline,.numbered)>li h3{font-size:clamp(1.3rem,1.8vw,1.65rem);line-height:1.2;margin-bottom:.35rem}
.sec-process :is(.steps,.timeline,.numbered)>li p{font-size:clamp(1.05rem,1.25vw,1.18rem);line-height:1.6;max-width:none}
.sec-process :is(.steps,.timeline,.numbered)>li>.step-n{width:3rem;min-width:3rem;height:3rem;font-size:1rem}
.timeline{grid-template-columns:1fr}
.timeline li{border-left:2px solid var(--accent);padding-left:1.1rem}
.step-n{display:inline-flex;align-items:center;justify-content:center;width:2rem;height:2rem;border-radius:999px;background:var(--accent);color:var(--on-primary);font-weight:700;margin-bottom:.6rem}
.quotes cite{display:block;margin-top:.75rem;color:var(--muted);font-style:normal}
.empty-proof{border:1px dashed var(--border);border-radius:var(--radius);padding:1.5rem;background:var(--surface)}
.facts{list-style:none;margin:0;padding:0;display:grid;gap:.6rem}
.facts a{color:var(--accent)}
.panel{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius-lg);padding:1.5rem;display:flex;align-items:center;justify-content:center}
.cta-block{text-align:center;background:var(--surface);border:1px solid var(--border);border-radius:var(--radius-lg);padding:clamp(1.5rem,5vw,3rem)}
.cta-block .actions{justify-content:center}
.site-footer{padding:2.5rem 0;border-top:0;background:var(--bg)}
.site-footer .muted{color:var(--muted);font-size:.85rem}
.nav{position:sticky;top:0;z-index:50;background:color-mix(in srgb,var(--bg) 88%,transparent);backdrop-filter:blur(12px);border-bottom:1px solid var(--border)}
.nav .wrap{display:flex;align-items:center;justify-content:space-between;gap:1rem;min-height:64px}
.nav .brand{font-family:var(--font-display);font-weight:700;font-size:1.05rem;text-decoration:none;color:var(--text)}
.nav ul{display:flex;gap:1.25rem;list-style:none;margin:0;padding:0}
.nav a{color:var(--muted);text-decoration:none;font-size:.92rem}
.nav a:hover{color:var(--text)}
.nav .btn-primary{color:var(--on-primary)}
.nav .btn-ghost{color:var(--text)}
.nav .btn{padding:.6rem 1.1rem;min-height:44px;white-space:nowrap;font-size:.88rem}
.nav .brand{max-width:46%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hero-media img{max-height:560px}
.nav-links{display:flex;flex-wrap:wrap;gap:1.15rem;align-items:center}
.nav-links a{color:var(--muted);text-decoration:none;font-size:.92rem;min-height:44px;display:inline-flex;align-items:center}
.nav-links a:hover,.nav-links a[aria-current="page"]{color:var(--text)}
.prose p{max-width:70ch;font-size:1.05rem;line-height:1.7}
.rich-menu{display:grid;gap:calc(var(--gap)*1.15)}
.rich-menu-category h3{margin:0 0 .75rem}
.rich-menu-category article{display:flex;align-items:baseline;justify-content:space-between;gap:1rem;padding:.85rem 0;border-bottom:1px solid var(--border)}
.rich-menu-category article p{margin:.25rem 0 0;color:var(--muted);font-size:.95rem}
.rich-menu-category article b{color:var(--accent);white-space:nowrap}
.rich-schedule{display:grid;gap:.5rem;margin-bottom:1.25rem}
.rich-schedule p{display:flex;gap:.75rem;justify-content:space-between;margin:0;border-bottom:1px solid var(--border);padding:.6rem 0}
.sec-booking .panel{align-items:stretch;flex-direction:column;gap:.75rem}
@media (max-width:1024px){
 .bento{grid-template-columns:repeat(4,1fr)}.bento .card,.bento .b-0,.bento .b-3,.bento .b-4{grid-column:span 2}
 .mosaic{grid-template-columns:repeat(3,1fr)}.masonry{columns:2}
}
@media (max-width:860px){
 .hero-grid,.split,.split.editorial{grid-template-columns:1fr}
 .sec-about .split{grid-template-columns:1fr}
 .sec-about .split-media{grid-column:1;grid-row:auto}
 .sec-process .wrap{max-width:min(820px,88vw)}
 .table .row{grid-template-columns:1fr}
 .acc.two-col{columns:1}
 /* O menu de celular é injetado pela camada de navegação (nx-menu), por isso
    a lista do topo desaparece aqui sem regras órfãs de toggle. */
 .nav ul,.nav .nav-links{display:none}
 .rich-menu-category article{flex-direction:column;align-items:flex-start;gap:.25rem}
}
@media (max-width:640px){
 .sec{padding:calc(var(--section-y)*.7) 0}
 .sec>.wrap,.sec>.wrap>*{width:100%;max-width:100%;min-width:0}
 .grid{grid-template-columns:1fr}
 .bento,.mosaic{grid-template-columns:1fr}
 .masonry{columns:1}
 .grid>*,.bento>*,.showcase>*,.ribbon>*,.steps>*,.numbered>*,.acc>details{width:100%;max-width:100%;min-width:0;grid-column:1/-1}
 .hero .wrap{padding-inline:var(--gutter)}
 .hero-media{width:calc(100% + (var(--gutter) * 2));max-width:none;margin-inline:calc(var(--gutter) * -1)}
 .hero-media img{width:100%;max-width:none;border-radius:0;aspect-ratio:16/10;object-fit:cover}
 .sec-about .split{display:flex;flex-direction:column;align-items:stretch;gap:1.5rem}
 .sec-about .split>div:first-child,.sec-about .split-media{width:100%;max-width:100%;margin:0}
 .sec-about .split>div:first-child h2{font-size:clamp(1.75rem,7vw,2.15rem)}
 .sec-about .split>div:first-child :is(p,.lead){max-width:none;font-size:1.125rem;line-height:1.65}
 .sec-about .split-media img{width:100%;height:auto;aspect-ratio:16/10;object-fit:cover}
 .sec-about-continuation .wrap,.sec-about-continuation p{width:100%;max-width:none;margin-inline:0}
 .sec-about-continuation p{font-size:1.0625rem;line-height:1.68}
 .sec-services :is(.grid,.bento,.showcase,.ed-list,.acc),.sec-faq .acc,.sec-location .split{display:grid;grid-template-columns:minmax(0,1fr);width:100%;max-width:100%;margin-inline:0;padding-inline:0}
 .sec-services :is(.card,.show,.ed-list>li,.acc>details),.sec-faq details,.sec-location :is(.facts,.facts>li){width:100%;max-width:100%;min-width:0;grid-column:1/-1;margin-inline:0}
 .sec-services :is(.card,.show,.ed-list>li){min-height:0;aspect-ratio:auto}
 .sec-faq{display:block;grid-template-columns:minmax(0,1fr);text-align:left}
 .sec-faq :is(figure,picture,img,[class*="media"],[class*="image"]){display:none}
 .sec-faq .wrap,.sec-faq .sec-head,.sec-faq .acc{display:grid;grid-template-columns:minmax(0,1fr);width:100%;max-width:100%;min-width:0;margin-inline:0;padding-inline:0;transform:none}
 .sec-faq details{display:block;width:100%;max-width:100%;min-width:0;min-height:0;aspect-ratio:auto;margin:.65rem 0 0;padding:1rem 1.15rem}
 .sec-faq summary{display:-webkit-box;width:100%;max-width:none;min-width:0;line-height:1.35;white-space:normal;overflow:hidden;overflow-wrap:normal;word-break:normal;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-clamp:2}
 .sec-location :is(h2,h3,p,li,strong,span){max-width:none}
 .sec-benefits,.sec-process,.sec-location{text-align:left}
 .sec-benefits .wrap,.sec-process .wrap,.sec-location .wrap,.sec-benefits :is(.grid,.icons,.alt,.ribbon),.sec-process :is(.steps,.timeline,.numbered),.sec-location :is(.split,.facts){width:100%;max-width:100%;min-width:0;margin-inline:0}
 .sec-benefits :is(.grid,.icons,.alt,.ribbon),.sec-process :is(.steps,.timeline,.numbered){display:grid;grid-template-columns:minmax(0,1fr);gap:.75rem}
 .sec-benefits :is(.card,.alt-row,.ribbon>li){display:block;width:100%;max-width:100%;min-width:0;min-height:0;aspect-ratio:auto;margin:0;padding:1rem 1.15rem}
 .sec-benefits :is(h3,p){display:-webkit-box;width:100%;max-width:none;line-height:1.35;white-space:normal;overflow:hidden;overflow-wrap:normal;word-break:normal;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-clamp:2}
 .sec-process .wrap{width:100%;max-width:34rem;margin-inline:auto}
 .sec-process :is(.steps,.timeline,.numbered)>li{display:grid;grid-template-columns:auto minmax(0,1fr);grid-template-rows:auto auto;column-gap:1rem;row-gap:.25rem;width:100%;max-width:100%;min-width:0;min-height:0;margin:0;padding:1.1rem 1.2rem;text-align:left}
 .sec-process :is(.steps,.timeline,.numbered)>li>.step-n{grid-column:1;grid-row:1/3;align-self:start;width:2.5rem;min-width:2.5rem;height:2.5rem;margin:0}
 .sec-process :is(.steps,.timeline,.numbered)>li>:not(.step-n){grid-column:2;width:100%;max-width:none;min-width:0;margin-inline:0;overflow-wrap:normal;word-break:normal}
 .sec-process :is(.steps,.timeline,.numbered)>li h3{font-size:1.2rem;line-height:1.25;margin-bottom:.25rem}
 .sec-process :is(.steps,.timeline,.numbered)>li p{font-size:1rem;line-height:1.55;max-width:none}
 .sec-location .sec-head,.sec-location .split,.sec-location .facts{width:100%;max-width:100%;min-width:0;margin-inline:0;text-align:left;justify-items:stretch}
 .sec-location h2{width:100%;max-width:none;line-height:1.08;text-align:left;text-wrap:balance}
 .sec-location .facts li{display:block;width:100%;max-width:none;font-size:1rem;line-height:1.45;padding:.25rem 0;overflow-wrap:normal;word-break:normal}
 .sec-location .split-media{width:calc(100% + (var(--gutter) * 2));max-width:none;margin-inline:calc(var(--gutter) * -1)}
 .sec-location .split-media img{display:block;width:100%;max-width:none;height:auto;min-height:13rem;border-radius:0;aspect-ratio:16/10;object-fit:cover}
 .actions{flex-direction:column;align-items:stretch}
 .btn{width:100%}
 .nav .btn{width:auto}
}
 /* V45 — diferenciais, passos e localização: sem imagem e sempre em linha
    inteira, começando na esquerda, em qualquer largura. */
.sec-benefits :is(figure,picture,img),.sec-process :is(figure,picture,img),.sec-location :is(figure,picture,img){display:none}
.sec-benefits .wrap,.sec-process .wrap,.sec-location .wrap,.sec-benefits :is(.split,.grid,.icons,.alt,.ribbon),.sec-process :is(.split,.steps,.timeline,.numbered),.sec-location :is(.split,.facts){display:block;width:100%;max-width:100%;min-width:0;margin-inline:0;text-align:left}
.sec-location .facts li,.sec-location :is(h2,h3,p){width:100%;max-width:none;text-align:left}
/* V54 — Sobre usa texto maior + imagem à direita; Passos formam uma coluna
   vertical central e larga, sem herdar o max-width:100% da blindagem antiga. */
@media (min-width:1025px){
 .sec-about .split{display:grid;width:100%;max-width:none;grid-template-columns:minmax(0,2.7fr) minmax(14rem,.7fr);align-items:start;gap:clamp(.65rem,1.2vw,1rem)}
 .sec-about .split-media{grid-column:2;grid-row:1;width:100%;margin:0}
 .sec-about .split>div:first-child{width:100%;max-width:none}
 .sec-about .split>div:first-child h2{font-size:clamp(2.25rem,3vw,3rem);line-height:1.08}
 .sec-about .split>div:first-child :is(p,.lead){width:100%;max-width:none;font-size:clamp(1.2rem,1.55vw,1.48rem);line-height:1.55}
 .sec-process .wrap{max-width:min(1100px,88vw);margin-inline:auto}
 .sec-process :is(.steps,.timeline,.numbered){display:grid;grid-template-columns:minmax(0,1fr);gap:1rem}
}
@media (max-width:640px){
 .sec-about .split{display:flex;flex-direction:column;align-items:stretch;gap:1.5rem}
 .sec-about .split>div:first-child h2{font-size:clamp(1.75rem,7vw,2.15rem)}
 .sec-about .split>div:first-child :is(p,.lead){max-width:none;font-size:1.125rem;line-height:1.65}
 .sec-about .split-media img{aspect-ratio:16/10;height:auto;object-fit:cover}
 .sec-process .wrap{max-width:34rem;margin-inline:auto}
}
main .sec+section.sec{border-top:0;border-bottom:0}
@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}`;
}

export function renderSite(args: {
  tree: CompositionTree;
  design: DesignSystem;
  briefing: Briefing;
  copy: CopyBrief;
  contract: WebsiteContentContract;
  cta: CtaPlan;
  /** Direção de arte pedida pelo cliente (consequências visuais reais). */
  art?: ArtDirection;
  /** Composição própria do celular (ordem, escala, CTA fixo). */
  mobile?: MobilePlan;
}): string {
  const { tree, design: ds, briefing: b, contract, cta, art, mobile } = args;
  const first = tree.pages[0];
  if (!first) return "";
  const brand = b.businessName ?? "";
  const ctx: Ctx = { b, contract, cta };
  const multi = tree.pages.length > 1;

  // PÁGINAS REAIS: cada página tem slug, título próprio e navegação de verdade.
  const pageTitle = (p: { name: string; slug: string }) =>
    p.slug === first.slug
      ? brand || contract.copyContent.hero.headline
      : `${p.name} — ${brand || contract.copyContent.hero.headline}`;
  const pagesNav = multi
    ? `<div class="nav-links nx-pages">${tree.pages.map((p) => `<a href="#/${esc(p.slug)}">${esc(p.name)}</a>`).join("")}</div>`
    : "";

  const explicitNavigation = contract.businessFacts.navigation ?? [];
  // NENHUM LINK MORTO: cada item do menu é resolvido contra as âncoras que
  // realmente existem na página. Sem destino real, o item não é publicado.
  const renderedAnchors = new Set(
    tree.pages.flatMap((p) => p.sections.map((sec) => sectionAnchorId(sec.type))),
  );
  const resolveNavHref = (item: { label: string; href: string }): string | null => {
    const href = item.href ?? "";
    if (!href.startsWith("#")) return href || null;
    const raw = href.slice(1);
    if (renderedAnchors.has(raw)) return `#${raw}`;
    const target = resolveSectionType(raw).type ?? resolveSectionType(item.label).type;
    const anchor = target ? sectionAnchorId(target) : null;
    return anchor && renderedAnchors.has(anchor) ? `#${anchor}` : null;
  };
  const resolvedNavigation = explicitNavigation
    .map((item) => ({ label: item.label, href: resolveNavHref(item) }))
    .filter((item): item is { label: string; href: string } => Boolean(item.href));
  const navLinks =
    pagesNav ||
    (resolvedNavigation.length
      ? `<div class="nav-links">${resolvedNavigation.map((item) => `<a href="${esc(item.href)}">${esc(item.label)}</a>`).join("")}</div>`
      : "");
  const nav = `<nav class="nav" id="nav"><div class="wrap"><a class="brand" href="${multi ? `#/${esc(first.slug)}` : "#inicio"}">${esc(brand || "Início")}</a>${navLinks}<div class="nav-action">${btn(contract.ctaDestinations.primary.label, contract.ctaDestinations.primary.href)}</div></div></nav>`;

  const renderPage = (p: (typeof tree.pages)[number]) =>
    p.sections.map((sec) => renderSection(sec, ctx)).join("\n");
  let body = multi
    ? tree.pages
        .map(
          (p, i) =>
            `<div data-page="${esc(p.slug)}" data-page-title="${esc(pageTitle(p).slice(0, 60))}" data-page-desc="${esc(p.purpose.slice(0, 155))}"${i === 0 ? ' data-active="true"' : ""}>${renderPage(p)}</div>`,
        )
        .join("\n")
    : renderPage(first);

  const menuCategories = contract.businessFacts.menuCategories ?? [];
  if (menuCategories.length && !/data-rich-section="menu"/.test(body)) {
    const categories = menuCategories
      .map(
        (category) =>
          `<div class="rich-menu-category"><h3>${esc(category.name)}</h3>${category.items.map((item) => `<article><div><strong>${esc(item.name)}</strong>${item.description ? `<p>${esc(item.description)}</p>` : ""}</div>${item.price ? `<b>${esc(item.price)}</b>` : ""}</article>`).join("")}</div>`,
      )
      .join("");
    body += `<section class="sec sec-services" id="cardapio" data-rich-section="menu"><div class="wrap"><h2>Cardápio</h2><div class="rich-menu">${categories}</div></div></section>`;
  }
  const people = contract.businessFacts.people ?? [];
  if (people.length && !/data-rich-section="people"/.test(body))
    body += people
      .map(
        (person) =>
          `<section class="sec sec-about" id="chef" data-rich-section="people"><div class="wrap"><h2>${esc(person.role ?? "Equipe")}</h2><h3>${esc(person.name)}</h3>${person.quote ? `<blockquote>“${esc(person.quote)}”</blockquote>` : ""}</div></section>`,
      )
      .join("");
  const reservations = contract.businessFacts.reservations ?? [];
  if (reservations.length && !/data-rich-section="reservations"|data-section="booking"/.test(body))
    body += `<section class="sec sec-cta" id="reservas" data-rich-section="reservations"><div class="wrap"><h2>Reservas</h2><div class="rich-schedule">${reservations.map((slot) => `<p><strong>${esc(slot.label)}</strong><span>${esc(slot.schedule)}</span></p>`).join("")}</div>${btn(contract.ctaDestinations.primary.label, contract.ctaDestinations.primary.href)}</div></section>`;
  const title = `${brand || contract.copyContent.hero.headline}`.slice(0, 60);
  const desc = contract.copyContent.hero.subheadline.slice(0, 155);

  // COMPORTAMENTO: só entra o que a página realmente tem.
  const needs: InteractionNeeds = {
    lightbox: /data-lightbox=/.test(body),
    form: /data-nexora-lead-form/.test(body),
    pages: multi,
  };

  const document = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}" />
<meta property="og:type" content="website" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(desc)}" />
<meta name="twitter:card" content="summary_large_image" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=${encodeURIComponent(ds.typography.display.split(",")[0]!.replace(/'/g, ""))}:wght@400;600;700&family=${encodeURIComponent(ds.typography.body.split(",")[0]!.replace(/'/g, ""))}:wght@400;500;600&display=swap" rel="stylesheet" />
<style>${baseCss(ds)}</style>
${art ? artDirectionCss(art) : ""}
${mobile ? mobileCompositionCss(mobile) : ""}
${interactionCss(needs)}
</head>
<body data-engine="NEXORA_GENERATIVE_ENGINE_V1" data-fingerprint="${esc(ds.fingerprint)}"${multi ? ` data-pages="${tree.pages.length}"` : ""}${art && art.traits.length ? ` data-art-direction="${esc(art.traits.join(" "))}"` : ""}>
${nav}
<main>
${body}
</main>
${mobile ? mobileStickyCtaHtml(mobile) : ""}
${interactionScript(needs)}
</body>
</html>`;

  // NAVEGAÇÃO REAL NO CELULAR: o mesmo layer usado na publicação entra já aqui,
  // para que o site entregue tenha menu hambúrguer funcional (não só desenho).
  return resolveInternalAnchors(applyHamburgerNav(document));
}

/**
 * NENHUM LINK MORTO NO SITE ENTREGUE.
 * Toda âncora interna (#alvo) é resolvida contra as âncoras que existem de
 * fato. Quando o alvo tem equivalente no catálogo de seções, o link é
 * corrigido; quando não existe destino algum, o link deixa de ser link e o
 * texto é preservado (nunca um clique que não leva a lugar nenhum).
 */
export function resolveInternalAnchors(html: string): string {
  const ids = new Set(
    Array.from(html.matchAll(/\bid="([^"]+)"/g)).map((m) => (m[1] ?? "").toLowerCase()),
  );
  const pages = new Set(
    Array.from(html.matchAll(/data-page="([^"]+)"/g)).map((m) => (m[1] ?? "").toLowerCase()),
  );
  return html.replace(
    /<a\b([^>]*?)href="#([^"]*)"([^>]*)>([\s\S]*?)<\/a>/gi,
    (full, before: string, target: string, after: string, inner: string) => {
      const raw = target.toLowerCase();
      if (!raw) return full;
      if (raw.startsWith("/"))
        return pages.has(raw.slice(1)) ? full : `<span${before}${after}>${inner}</span>`;
      if (ids.has(raw)) return full;
      const variant = (key: string) =>
        Array.from(ids).find(
          (id) => id === key || id.startsWith(`${key}-`) || id.endsWith(`-${key}`),
        );
      const direct = variant(raw);
      if (direct) return `<a${before}href="#${direct}"${after}>${inner}</a>`;
      const canonical = sectionAnchorId(resolveSectionType(raw).type).toLowerCase();
      const mapped = ids.has(canonical) ? canonical : variant(canonical);
      if (mapped) return `<a${before}href="#${mapped}"${after}>${inner}</a>`;
      // Ação sem destino existente é REDIRECIONADA para a seção de conversão
      // que existe de fato — jamais publicada como clique morto.
      const fallback = ["contato", "cardapio", "booking", "cta", "services", "inicio"]
        .map((key) => (ids.has(key) ? key : variant(key)))
        .find(Boolean);
      if (fallback) return `<a${before}href="#${fallback}"${after}>${inner}</a>`;
      return `<span${before}${after}>${inner}</span>`;
    },
  );
}
