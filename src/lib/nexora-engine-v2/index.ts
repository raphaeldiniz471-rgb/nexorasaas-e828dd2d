/**
 * NEXORA ENGINE V2 — motor e pipeline blindados, estilo "Institucional Premium"
 * (top bar de contatos → header com menu → hero full-bleed com foto de fundo e
 * texto centralizado → serviços em cards → diferenciais em copy → contato).
 *
 * ADORMECIDO: só roda quando NEXORA_ENGINE_V2 === "1". Nunca lança exceção;
 * se qualquer etapa falhar no portão, devolve ok:false e o motor atual assume.
 * Determinístico, sem IA externa, sem dado inventado.
 */
import { buildBriefing } from "../nexora-engine/briefing";
import { auditHtmlLeaks } from "../nexora-engine/sanitizer";
import { prettyPhone } from "../nexora-engine/facts";
import type { Briefing } from "../nexora-engine/types";
import { analyzeLayoutImage, dataUrlToBytes, type Blueprint } from "./vision";
export type { Blueprint } from "./vision";

export type V2Input = { prompt: string; projectName?: string; sessionContext?: string; images?: string[]; blueprint?: Blueprint | null; referenceImage?: string | Uint8Array | null };
export type V2Result = { ok: true; html: string; stages: string[] } | { ok: false; reason: string; stages: string[] };

export function isEngineV2Active(): boolean {
  return (typeof process !== "undefined" ? process.env?.NEXORA_ENGINE_V2 : "") === "1";
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Remove rótulos de instrução que vazam para o nome/texto (ex.: "IDENTIDADE"). */
const INSTRUCTION_WORDS = /\b(IDENTIDADE|OBJETIVO|BRIEFING|SEÇÃO|SECAO|ESTRUTURA|PÚBLICO|PUBLICO|CTA|COPY|TOM DE VOZ)\b.*$/i;
export function cleanLabel(raw: string | null | undefined): string {
  return String(raw ?? "").replace(INSTRUCTION_WORDS, "").replace(/[.:;,\-–\s]+$/, "").trim();
}

/** Headline literal do cliente: "título: X", "headline: X" ou frase entre aspas. */
export function pickHeadline(prompt: string): string | null {
  const lab = prompt.match(/(?:t[ií]tulo|headline|chamada)\s*(?:principal)?\s*[:=]\s*["“]?([^\n"”]{6,120})/i);
  if (lab) return lab[1].trim();
  const q = prompt.match(/["“]([^"”\n]{10,120})["”]/);
  return q ? q[1].trim() : null;
}

type Ctx = { b: Briefing; brand: string; headline: string; lead: string; wa: string; image: string | null; bp: Blueprint | null };

function topBar(c: Ctx): string {
  const items: string[] = [];
  if (c.b.address) items.push(`<span>${esc(c.b.address)}</span>`);
  if (c.b.contacts.email) items.push(`<a href="mailto:${esc(c.b.contacts.email)}">${esc(c.b.contacts.email)}</a>`);
  const tel = c.b.contacts.phone || c.b.contacts.whatsapp;
  if (tel) items.push(`<a href="tel:+${tel.replace(/\D/g, "")}">${esc(prettyPhone(tel.replace(/\D/g, "")))}</a>`);
  return items.length ? `<div class="v2-top" data-section="topbar"><div class="v2-wrap">${items.join("")}</div></div>` : "";
}

function header(c: Ctx, nav: Array<[string, string]>): string {
  const links = nav.map(([id, label]) => `<a href="#${id}">${esc(label)}</a>`).join("");
  return `<header class="v2-head" data-section="header"><div class="v2-wrap"><strong class="v2-logo">${esc(c.brand)}</strong><nav aria-label="Principal">${links}</nav></div></header>`;
}

function hero(c: Ctx): string {
  if (c.bp?.hero.kind === "split" && c.image) {
    const side = c.bp.hero.mediaSide === "right" ? " media-right" : "";
    const cta0 = c.wa ? `<a class="v2-btn" href="${c.wa}" target="_blank" rel="noopener">Fale conosco</a>` : `<a class="v2-btn" href="#contato">Fale conosco</a>`;
    return `<section class="v2-split${side}" data-section="hero"><div class="v2-wrap"><img src="${esc(c.image)}" alt="${esc(c.brand)}" loading="eager"><div><h1>${esc(c.headline)}</h1>${c.lead ? `<p>${esc(c.lead)}</p>` : ""}<div class="v2-actions">${cta0}</div></div></div></section>`;
  }
  const left = c.bp?.hero.align === "left" ? " align-left" : "";
  const bg = c.image ? ` style="--v2-hero:url('${esc(c.image)}')"` : "";
  const cta = c.wa
    ? `<a class="v2-btn" href="${c.wa}" target="_blank" rel="noopener">Fale conosco</a>`
    : `<a class="v2-btn" href="#contato">Fale conosco</a>`;
  return `<section class="v2-hero${c.image ? " has-img" : ""}${left}" data-section="hero"${bg}><div class="v2-wrap"><h1>${esc(c.headline)}</h1>${c.lead ? `<p>${esc(c.lead)}</p>` : ""}<div class="v2-actions">${cta}<a class="v2-btn ghost" href="#servicos">Nossos serviços</a></div></div></section>`;
}

function services(c: Ctx): string {
  const facts = c.b.serviceFacts.length ? c.b.serviceFacts : c.b.services.map((name) => ({ name, price: null, description: null }));
  const cards = facts
    .map((s) => cleanLabel(s.name) ? `<article class="v2-card"><h3>${esc(cleanLabel(s.name))}</h3>${s.description ? `<p>${esc(s.description)}</p>` : ""}${s.price ? `<strong class="v2-price">${esc(s.price)}</strong>` : ""}</article>` : "")
    .filter(Boolean);
  return cards.length ? `<section id="servicos" class="v2-sec" data-section="services"><div class="v2-wrap"><h2>Serviços</h2><div class="v2-grid">${cards.join("")}</div></div></section>` : "";
}

function why(c: Ctx): string {
  const d = c.b.differentials.map(cleanLabel).filter((x) => x.length > 3);
  if (!d.length) return "";
  const items = d.map((x) => `<article class="v2-card"><h3>${esc(x)}</h3></article>`).join("");
  return `<section id="diferenciais" class="v2-sec alt" data-section="benefits"><div class="v2-wrap"><h2>Por que escolher a ${esc(c.brand)}</h2><div class="v2-grid">${items}</div></div></section>`;
}

function contact(c: Ctx): string {
  const rows: string[] = [];
  if (c.b.address) rows.push(`<p><strong>Endereço:</strong> ${esc(c.b.address)}</p>`);
  if (c.b.hoursLines.length) rows.push(`<p><strong>Horários:</strong> ${c.b.hoursLines.map(esc).join(" · ")}</p>`);
  if (c.b.contacts.email) rows.push(`<p><strong>E-mail:</strong> <a href="mailto:${esc(c.b.contacts.email)}">${esc(c.b.contacts.email)}</a></p>`);
  if (c.wa) rows.push(`<p><a class="v2-btn" href="${c.wa}" target="_blank" rel="noopener">Chamar no WhatsApp</a></p>`);
  return rows.length ? `<section id="contato" class="v2-sec" data-section="contact"><div class="v2-wrap"><h2>Fale com a ${esc(c.brand)}</h2>${rows.join("")}</div></section>` : "";
}

const CSS = `*{box-sizing:border-box}body{margin:0;font-family:"Manrope",system-ui,sans-serif;color:var(--fg,#16202e);background:var(--bg,#fff);line-height:1.6}
.v2-wrap{width:min(1180px,100% - 2.5rem);margin-inline:auto}
.v2-top{background:var(--primary,#0f2a44);color:var(--primary-fg,#fff);font-size:.85rem}.v2-top .v2-wrap{display:flex;flex-wrap:wrap;gap:.4rem 1.5rem;justify-content:flex-end;padding:.5rem 0}.v2-top a{color:inherit;text-decoration:none}
.v2-head{position:sticky;top:0;z-index:10;background:var(--bg,#fff);box-shadow:0 1px 0 rgba(0,0,0,.08)}.v2-head .v2-wrap{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:1rem 0;flex-wrap:wrap}.v2-logo{font-size:1.25rem;letter-spacing:.02em}.v2-head nav{display:flex;gap:1.25rem;flex-wrap:wrap}.v2-head nav a{color:inherit;text-decoration:none;font-weight:600;min-height:44px;display:inline-flex;align-items:center}
.v2-hero{position:relative;min-height:clamp(420px,70vh,680px);display:grid;place-items:center;text-align:center;color:#fff;background:linear-gradient(135deg,var(--primary,#0f2a44),#000)}
.v2-hero.has-img{background:linear-gradient(rgba(0,0,0,.6),rgba(0,0,0,.6)),var(--v2-hero) center/cover no-repeat}
.v2-hero h1{font-size:clamp(2rem,5vw,3.6rem);line-height:1.1;text-transform:uppercase;margin:0 auto 1rem;max-width:18ch;overflow-wrap:normal;word-break:normal}.v2-hero p{max-width:60ch;margin:0 auto 2rem;font-size:1.1rem;opacity:.92}
.v2-actions{display:flex;gap:1rem;justify-content:center;flex-wrap:wrap}.v2-btn{display:inline-flex;align-items:center;min-height:48px;padding:0 1.6rem;border-radius:6px;background:var(--accent,#c8a24a);color:#111;font-weight:700;text-decoration:none}.v2-btn.ghost{background:transparent;color:inherit;border:2px solid currentColor}
.v2-sec{padding:clamp(3rem,8vw,6rem) 0}.v2-sec.alt{background:var(--muted,#f4f6f9)}.v2-sec h2{font-size:clamp(1.6rem,3.5vw,2.4rem);margin:0 0 2rem;text-align:center}
.v2-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:1.25rem}.v2-card{min-width:0;background:var(--bg,#fff);border-radius:10px;padding:1.5rem;box-shadow:0 8px 24px rgba(0,0,0,.07)}.v2-card h3{margin:0 0 .5rem;font-size:1.1rem}.v2-price{display:block;margin-top:.75rem;font-size:1.2rem}
#contato p{text-align:center}
.v2-hero.align-left{text-align:left;place-items:center start}.v2-hero.align-left h1,.v2-hero.align-left p{margin-left:0}.v2-hero.align-left .v2-actions{justify-content:flex-start}
.v2-split{padding:clamp(2rem,6vw,5rem) 0}.v2-split .v2-wrap{display:grid;grid-template-columns:1fr;gap:2rem;align-items:center}.v2-split img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:12px}.v2-split h1{font-size:clamp(2rem,4.5vw,3.2rem);line-height:1.1;margin:0 0 1rem}.v2-split .v2-actions{justify-content:flex-start}
@media(min-width:900px){.v2-split .v2-wrap{grid-template-columns:minmax(320px,1fr) minmax(320px,1fr)}.v2-split.media-right img{order:2}}`;

function themeVars(bp: Blueprint | null): string {
  if (!bp) return "";
  const p = bp.palette;
  return `:root{--bg:${p.bg};--fg:${p.fg};--primary:${p.primary};--accent:${p.accent};--muted:color-mix(in srgb,${p.bg} 92%,${p.fg})}`;
}

/** Pipeline: briefing → sanitização → montagem → portão. Nunca lança. */
export function runEngineV2(input: V2Input): V2Result {
  const stages: string[] = [];
  try {
    const b = buildBriefing(input.prompt, { projectName: input.projectName, sessionContext: input.sessionContext });
    stages.push("briefing");
    const brand = cleanLabel(b.businessName) || cleanLabel(input.projectName);
    if (!brand) return { ok: false, reason: "NO_BRAND", stages };
    const headline = cleanLabel(pickHeadline(input.prompt)) || brand;
    const lead = cleanLabel(b.offer) && !/\bobjetivo|gerar\b/i.test(b.offer ?? "") ? cleanLabel(b.offer) : "";
    const wa = b.contacts.whatsapp ? `https://wa.me/${b.contacts.whatsapp.replace(/\D/g, "")}` : "";
    let bp = input.blueprint ?? null;
    if (!bp && input.referenceImage) {
      const bytes = typeof input.referenceImage === "string" ? dataUrlToBytes(input.referenceImage) : input.referenceImage;
      bp = bytes ? analyzeLayoutImage(bytes) : null;
      stages.push(bp ? "vision" : "vision_skipped");
    }
    const c: Ctx = { b, brand, headline, lead, wa, image: input.images?.find(Boolean) ?? null, bp };
    stages.push("sanitize");

    const parts = { services: services(c), benefits: why(c), contact: contact(c) };
    const nav: Array<[string, string]> = [["inicio", "Início"]];
    if (parts.services) nav.push(["servicos", "Serviços"]);
    if (parts.benefits) nav.push(["diferenciais", "Diferenciais"]);
    if (parts.contact) nav.push(["contato", "Contato"]);
    const body = `${bp && !bp.topbar.present ? "" : topBar(c)}${header(c, nav)}<main id="inicio">${hero(c)}${parts.services}${parts.benefits}${parts.contact}</main><footer class="v2-sec alt"><div class="v2-wrap" style="text-align:center">© ${esc(brand)}</div></footer>`;
    const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(brand)}</title><meta name="description" content="${esc(lead || headline)}"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;700;800&display=swap"><style>${CSS}${themeVars(bp)}</style></head><body>${body}</body></html>`;
    stages.push("render");

    // PORTÃO BLINDADO
    if (auditHtmlLeaks(html).length) return { ok: false, reason: "LEAK", stages };
    if (/href="#"|href=""/.test(html)) return { ok: false, reason: "DEAD_LINK", stages };
    for (const [id] of nav.slice(1)) if (!html.includes(`id="${id}"`)) return { ok: false, reason: `NAV_${id}`, stages };
    if (!parts.services && !parts.contact) return { ok: false, reason: "THIN_PAGE", stages };
    stages.push("gate");
    return { ok: true, html, stages };
  } catch (e) {
    return { ok: false, reason: `CRASH:${(e as Error)?.message ?? "?"}`, stages };
  }
}
