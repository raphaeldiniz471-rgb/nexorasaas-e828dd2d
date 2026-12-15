import { mergeTools } from "./awareness";
import { guardPlan } from "./blocks/plan-guard";
import { isChameleonPrompt, buildChameleonSpec, renderChameleonApp, withAiFields, withDeclaredTabs, pickChameleonBrand } from "./chameleon";
import { hasSovereignTabs, extractDeclaredTabs, renderTabbedApp, pickHeaderBrand, unquote, INSTRUCTION } from "./prompt-tabs";
import { isAppIntent } from "./app-modular";
import { readShowcase } from "./site/showcase";
import { renderShowcase } from "./site/showcase-render";
import { colorHint, readFreeSite } from "./site/free";
import { auditFreeSite, renderFreeSite } from "./site/free-render";
import { pickAccentHex } from "./app-blueprint";
/**
 * NEXORA ENGINE V2 — motor e pipeline blindados, estilo "Institucional Premium"
 * (top bar de contatos → header com menu → hero full-bleed com foto de fundo e
 * texto centralizado → serviços em cards → diferenciais em copy → contato).
 *
 * ADORMECIDO: só roda quando NEXORA_ENGINE_V2 === "1". Nunca lança exceção;
 * se qualquer etapa falhar no portão, devolve ok:false e o motor atual assume.
 * Determinístico, sem IA externa, sem dado inventado.
 */
import { buildBriefing } from "./core/briefing";
import { auditHtmlLeaks } from "./core/sanitizer";
import { prettyPhone } from "./core/facts";
import type { Briefing } from "./core/types";
import { analyzeLayoutImage, dataUrlToBytes, type Blueprint } from "./vision";
import { parseRequirements } from "./structure";
import { nativeSemanticPlan } from "./saas/semantic-contract";
import { withNativeBusiness } from "./saas/native-business";
import { compileSemanticApp, auditCompiledApp } from "./saas/visual-compiler";
import { parseCatalogIntent, synthesizeCatalog, isPlausibleItem } from "./intent";
import { detectAppKind, appQuestions, renderAppV2, pickListItems } from "./apps";
import { isModularAppPrompt, buildModularSpec, renderModularApp } from "./app-modular";
export type { Blueprint } from "./vision";

export type V2Input = { prompt: string; projectName?: string; sessionContext?: string; images?: string[]; userImages?: string[]; blueprint?: Blueprint | null; referenceImage?: string | Uint8Array | null; itemImages?: Record<string, string>; visuals?: import("./apps").AppVisuals | null; entityTables?: Record<string, string> | null; cloud?: { url: string; key: string; app: string; pay?: string | null; guest?: boolean } | null; architect?: import("./architect/spec").ArchitectSpec | null };
export type V2Result =
  | { ok: true; html: string; stages: string[]; repaired?: string[] }
  | { ok: false; reason: string; stages: string[]; questions?: string[] };

export const STORE_NEEDS_PRODUCTS = "Para criar a loja, me informe os produtos que vão ser adicionados nela (nome e preço de cada um). Exemplo:\n\nTerno Slim Fit: R$ 200,00\nTerno Clássico: R$ 190,00";

/** Dados indispensáveis ausentes → perguntas objetivas para o cliente (nunca inventa). */
export function missingInfoV2(input: Pick<V2Input, "prompt" | "projectName" | "sessionContext">): string[] {
  const b = buildBriefing(input.prompt, { projectName: input.projectName, sessionContext: input.sessionContext });
  const q: string[] = [];
  if (!cleanLabel(b.businessName) && !cleanLabel(input.projectName)) q.push("Qual é o nome da empresa/marca que deve aparecer no site?");
  const hasServices = b.serviceFacts.length > 0 || b.services.length > 0;
  const hasContact = !!(b.contacts.whatsapp || b.contacts.phone || b.contacts.email || b.address);
  if (!hasServices) q.push("Quais serviços ou produtos você oferece? (se quiser, informe preços)");
  if (!hasContact) q.push("Qual é o número de WhatsApp (com DDD) ou e-mail para os clientes falarem com você?");
  return q;
}

/** Auto-reparo determinístico: corrige links mortos e remove trechos vazados. */
export function repairHtmlV2(html: string): { html: string; fixes: string[] } {
  const fixes: string[] = [];
  let out = html;
  if (/href="#"|href=""/.test(out)) { out = out.replace(/href="#"|href=""/g, 'href="#contato"'); fixes.push("dead_links"); }
  const leaks = auditHtmlLeaks(out);
  for (const l of leaks) {
    const t = String((l as { text?: string; match?: string }).match ?? (l as { text?: string }).text ?? "").trim();
    if (t && out.includes(t)) { out = out.split(t).join(""); fixes.push("leak"); }
  }
  return { html: out, fixes };
}

const isStore = (p: string) => /\b(loja|e-?commerce|produtos?|cat[aá]logo|carrinho|delivery|card[aá]pio)\b/i.test(p);

export function isEngineV2Active(): boolean {
  return (typeof process !== "undefined" ? process.env?.NEXORA_ENGINE_V2 : "") !== "0";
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

type Ctx = { b: Briefing; brand: string; headline: string; lead: string; wa: string; image: string | null; images: string[]; bp: Blueprint | null };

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

function store(c: Ctx): string {
  const items = c.b.serviceFacts.filter((s) => cleanLabel(s.name) && s.price);
  if (!items.length || !c.wa) return "";
  const cards = items.map((s, i) => `<article class="v2-card"><h3>${esc(cleanLabel(s.name))}</h3>${s.description ? `<p>${esc(s.description)}</p>` : ""}<strong class="v2-price">${esc(String(s.price))}</strong><button type="button" class="v2-btn" data-add="${i}" data-name="${esc(cleanLabel(s.name))}" data-price="${esc(String(s.price))}">Adicionar</button></article>`).join("");
  return `<section id="servicos" class="v2-sec" data-section="products"><div class="v2-wrap"><h2>Produtos</h2><div class="v2-grid">${cards}</div><aside class="v2-cart" aria-live="polite"><h3>Seu pedido</h3><ul id="v2-cart-list"></ul><a id="v2-checkout" class="v2-btn" href="${c.wa}" target="_blank" rel="noopener">Finalizar pelo WhatsApp</a></aside></div></section>
<script>(function(){var c=[],l=document.getElementById("v2-cart-list"),k=document.getElementById("v2-checkout"),base=${JSON.stringify(c.wa)};function r(){l.innerHTML=c.map(function(x,i){return "<li>"+x.n+" — "+x.p+' <button type="button" data-rm="'+i+'">remover</button></li>'}).join("")||"<li>Nenhum item ainda.</li>";k.href=base+"?text="+encodeURIComponent("Olá! Quero pedir: "+c.map(function(x){return x.n+" ("+x.p+")"}).join(", "))}document.addEventListener("click",function(e){var t=e.target;if(t.dataset&&t.dataset.add!==undefined){c.push({n:t.dataset.name,p:t.dataset.price});r()}if(t.dataset&&t.dataset.rm!==undefined){c.splice(+t.dataset.rm,1);r()}});r()})();</script>`;
}

function why(c: Ctx): string {
  const d = c.b.differentials.map(cleanLabel).filter((x) => x.length > 3);
  if (!d.length) return "";
  const items = d.map((x) => `<article class="v2-card"><h3>${esc(x)}</h3></article>`).join("");
  return `<section id="diferenciais" class="v2-sec alt" data-section="benefits"><div class="v2-wrap"><h2>Por que escolher a ${esc(c.brand)}</h2><div class="v2-grid">${items}</div></div></section>`;
}


/** Texto "Sobre" literal do cliente (sobre/história/quem somos: ...). Nunca inventa. */
export function pickAbout(prompt: string): string | null {
  const m = prompt.match(/(?:sobre(?:\s+n[oó]s)?|hist[oó]ria|quem\s+somos)\s*[:=]\s*([^\n]{20,600})/i);
  return m ? cleanLabel(m[1].trim()) || null : null;
}

/** FAQ literal: linhas "P: ... R: ..." ou "Pergunta? Resposta". */
export function pickFaq(prompt: string): Array<{ q: string; a: string }> {
  const out: Array<{ q: string; a: string }> = [];
  const re = /(?:^|\n)\s*(?:P|Pergunta)\s*[:\-]\s*([^\n]+?\?)\s*(?:\n\s*)?(?:R|Resposta)\s*[:\-]\s*([^\n]+)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(prompt))) out.push({ q: m[1].trim(), a: m[2].trim() });
  return out.slice(0, 8);
}

function about(c: Ctx, text: string | null): string {
  if (!text) return "";
  const img = c.images[1] ?? null;
  const media = img ? `<img src="${esc(img)}" alt="${esc(c.brand)}" loading="lazy">` : "";
  return `<section id="sobre" class="v2-sec${img ? " v2-split media-right" : ""}" data-section="about"><div class="v2-wrap">${media}<div><h2 style="text-align:left">Sobre a ${esc(c.brand)}</h2><p>${esc(text)}</p></div></div></section>`;
}

function proof(c: Ctx): string {
  const t = c.b.testimonials.filter((x) => x.quote && x.author);
  if (!t.length) return "";
  const items = t.map((x) => `<figure class="v2-card"><blockquote>“${esc(x.quote)}”</blockquote><figcaption>— ${esc(x.author)}</figcaption></figure>`).join("");
  return `<section id="depoimentos" class="v2-sec alt" data-section="testimonials"><div class="v2-wrap"><h2>O que dizem nossos clientes</h2><div class="v2-grid">${items}</div></div></section>`;
}

function faq(items: Array<{ q: string; a: string }>): string {
  if (!items.length) return "";
  const rows = items.map((x) => `<details class="v2-card"><summary>${esc(x.q)}</summary><p>${esc(x.a)}</p></details>`).join("");
  return `<section id="faq" class="v2-sec" data-section="faq"><div class="v2-wrap v2-narrow"><h2>Perguntas frequentes</h2>${rows}</div></section>`;
}

function form(c: Ctx): string {
  if (!c.wa) return "";
  return `<form class="v2-form v2-card" data-section="form" onsubmit="event.preventDefault();var f=this;window.open(${JSON.stringify(c.wa)}+'?text='+encodeURIComponent('Olá! Sou '+f.nome.value+' ('+f.tel.value+'). '+f.msg.value),'_blank')"><label>Nome<input name="nome" required autocomplete="name"></label><label>WhatsApp<input name="tel" required inputmode="tel" autocomplete="tel"></label><label>Mensagem<textarea name="msg" rows="3" required></textarea></label><button class="v2-btn" type="submit">Enviar pelo WhatsApp</button></form>`;
}

function contact(c: Ctx): string {

  const rows: string[] = [];
  if (c.b.address) rows.push(`<p><strong>Endereço:</strong> ${esc(c.b.address)}</p>`);
  if (c.b.hoursLines.length) rows.push(`<p><strong>Horários:</strong> ${c.b.hoursLines.map(esc).join(" · ")}</p>`);
  if (c.b.contacts.email) rows.push(`<p><strong>E-mail:</strong> <a href="mailto:${esc(c.b.contacts.email)}">${esc(c.b.contacts.email)}</a></p>`);
  if (c.wa) rows.push(`<p><a class="v2-btn" href="${c.wa}" target="_blank" rel="noopener">Chamar no WhatsApp</a></p>`);
  const f = form(c);
  return rows.length ? `<section id="contato" class="v2-sec" data-section="contact"><div class="v2-wrap"><h2>Fale com a ${esc(c.brand)}</h2>${rows.join("")}${f}</div></section>` : "";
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
#contato p{text-align:center}.v2-card .v2-btn{margin-top:1rem}.v2-cart{margin-top:2rem;padding:1.5rem;border-radius:10px;background:var(--muted,#f4f6f9)}.v2-cart ul{padding-left:1.2rem}
.v2-hero.align-left{text-align:left;place-items:center start}.v2-hero.align-left h1,.v2-hero.align-left p{margin-left:0}.v2-hero.align-left .v2-actions{justify-content:flex-start}
.v2-split{padding:clamp(2rem,6vw,5rem) 0}.v2-split .v2-wrap{display:grid;grid-template-columns:1fr;gap:2rem;align-items:center}.v2-split img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:12px}.v2-split h1{font-size:clamp(2rem,4.5vw,3.2rem);line-height:1.1;margin:0 0 1rem}.v2-split .v2-actions{justify-content:flex-start}
.v2-narrow{max-width:760px}details.v2-card{margin-bottom:.75rem}details summary{cursor:pointer;font-weight:700;min-height:44px;display:flex;align-items:center}blockquote{margin:0 0 .75rem;font-style:italic}figure{margin:0}
.v2-form{display:grid;gap:.9rem;max-width:520px;margin:2rem auto 0;text-align:left}.v2-form label{display:grid;gap:.3rem;font-weight:600}.v2-form input,.v2-form textarea{font:inherit;padding:.75rem;border:1px solid rgba(0,0,0,.18);border-radius:6px;min-height:44px}
.v2-fab{position:fixed;right:1rem;bottom:1rem;z-index:20;background:#25d366;color:#08301a;font-weight:800;padding:.85rem 1.2rem;border-radius:999px;text-decoration:none;box-shadow:0 8px 24px rgba(0,0,0,.2)}@media(min-width:900px){.v2-fab{display:none}}
.v2-sec.v2-split{padding:clamp(3rem,8vw,6rem) 0}
@media(min-width:900px){.v2-split .v2-wrap{grid-template-columns:minmax(320px,1fr) minmax(320px,1fr)}.v2-split.media-right img{order:2}}`;

function themeVars(bp: Blueprint | null): string {
  if (!bp) return "";
  const p = bp.palette;
  return `:root{--bg:${p.bg};--fg:${p.fg};--primary:${p.primary};--accent:${p.accent};--muted:color-mix(in srgb,${p.bg} 92%,${p.fg})}`;
}

/** Slogan sem aspas: "use o slogan X e tbm cria..." — corta antes da próxima instrução. */
export function pickSloganV2(prompt: string): [string, string] | null {
  const m = prompt.match(/\bslogan\s*(?:de|como|:|é|=)?\s*([^"“\n]{6,200})/i);
  if (!m) return null;
  const cut = m[1].split(/[.;\n]|\s+e\s+(?:tamb[eé]m|tbm|tb)\b|\s+(?:tamb[eé]m|tbm)\s|,\s*(?:e\s+)?(?:cri[ae]|use|coloque|gere|fa[cç]a|com|as|os)\b|\s+(?:cri[ae]|gere|coloque|adicione)\s|\s+(?:roupa|pe[cç]a|item|produto|modelo)\s*\d/i)[0]!.trim().replace(/[,:\-–]+$/, "");
  return cut.length >= 6 ? [m[0], cut] : null;
}

/** Marca de app: "chamada Jl moda, ..." aceita palavras minúsculas até a vírgula/ponto. */
export function pickAppBrandV2(prompt: string): [string, string] | null {
  const q = prompt.match(/\b(?:crie|criar|construa|construir|gere|gerar|fa[çc]a)\s+(?:o|a|um|uma)?\s*(?:app|aplicativo|saas|sistema|plataforma)?\s*["“]([A-Za-zÀ-ú0-9][^"”\n]{1,38})["”]/i);
  if (q) return [q[0], q[1].trim()];
  const saas = prompt.match(/\b(?:crie|criar|construa|gere)\s+(?:o|um)?\s*saas\s+([A-ZÀ-Ú0-9][^,.;:\n"“”]{1,58})(?=[,.;:\n]|$)/i);
  if (saas?.[1] && !/^(?:para|de|com|que|chamad[oa])\b/i.test(saas[1])) return [saas[0], (saas[1].split(/\s+(?:para|com|que)\s+/i)[0] ?? saas[1]).trim()];
  const m = prompt.match(/chamad[oa]\s+["“]?([A-Za-zÀ-ú0-9][\wÀ-ú&-]*(?:\s+[\wÀ-ú&-]+){0,2})["”]?\s*(?:[,.;\n]|$)/);
  if (!m) return null;
  if (m[1].split(/\s+/).slice(1).some((w) => /^(ela|ele|que|com|de|da|do|e|para|onde|deve|no|na|em|um|uma|vende|venda)$/i.test(w))) return null;
  const name = m[1].split(/\s+/).map((w) => (w.length <= 2 ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1))).join(" ");
  return [m[0], name];
}

/** Nomes dos itens de um app (para gerar fotos antes do render). Vazio se não for app. */
export function appItemNamesV2(input: Pick<V2Input, "prompt" | "projectName" | "sessionContext">): string[] {
  if (!detectAppKind(input.prompt)) return [];
  const b = buildBriefing(input.prompt, { projectName: input.projectName, sessionContext: input.sessionContext });
  const listed = pickListItems(input.prompt).map((x) => x.name);
  if (detectAppKind(input.prompt) === "store" && listed.length) return listed;
  const ci = detectAppKind(input.prompt) === "store" ? parseCatalogIntent(input.prompt) : null;
  if (ci) return synthesizeCatalog(ci).map((x) => x.name);
  const names = b.serviceFacts.map((s) => cleanLabel(s.name)).filter(isPlausibleItem);
  return names.length ? names : listed;
}

/** Pipeline: briefing → sanitização → montagem → portão. Nunca lança. */
const gateOf = (a?: import("./architect/spec").ArchitectSpec | null) => a ? { ...a.allow, digital: a.nature === "digital" } : null;
/** Veredito da IA manda: só comércio/mídia explícitos (preço/carrinho/player) impedem o app pessoal — palavra solta não. */
function hasCommerceVerdict(p: string): boolean {
  const k = detectAppKind(p);
  if (k === "store" || k === "marketplace") return /R\$\s?\d|carrinho|checkout|frete|delivery|card[aá]pio/i.test(p);
  if (k === "media") return /\b(player|spotify|netflix|playlists?)\b|\b(faixas|epis[oó]dios)\s*:/i.test(p);
  return false;
}

/** Itens soltos do pedido (linhas com marcador), fora da linha de abas — semente universal quando a IA renomeia as abas. */
export function promptBullets(prompt: string): string[] {
  return prompt.split(/\r?\n/).filter((l) => /^\s*(?:[-–•*]|\d{1,2}[.)])\s+\S/.test(l) && !/^\s*\W*\s*abas?\b/i.test(l)).map((l) => l.replace(/^\s*(?:[-–•*]|\d{1,2}[.)])\s+/, "").trim()).filter((l) => l.length >= 2 && l.length <= 120).slice(0, 12);
}
/** Shown instead of a website when a SaaS request cannot be compiled; credits are refunded by the caller. */
export const SAAS_NOT_BUILT = "Não consegui montar este sistema e não vou entregar um site no lugar. Seus créditos foram estornados. Envie de novo listando cada cadastro no formato Nome (campo, campo, campo).";

export function runEngineV2(input: V2Input): V2Result {
  const stages: string[] = [];
  try {
    const b = buildBriefing(input.prompt, { projectName: input.projectName, sessionContext: input.sessionContext });
    stages.push("briefing");
    const brand0 = cleanLabel(b.businessName) || cleanLabel(input.projectName === "Novo projeto" ? "" : input.projectName);
    const brand = brand0 || cleanLabel(pickHeaderBrand(input.prompt)) || cleanLabel(input.prompt.match(/\b(?:[Aa]pp|[Aa]plicativo)\s+(?:d[aoe]s?\s+)?([A-ZÀ-Ú][^,.;:\n]{2,40})/)?.[1]?.replace(/\s+(?:tema|com|para|que)\b.*$/i, "")) || "Seu Negócio"; // não bloqueia: o chat pergunta e o projeto é refeito com o nome real
    const headline = cleanLabel(pickHeadline(input.prompt)) || brand;
    const lead = cleanLabel(b.offer) && !/\bobjetivo|gerar\b/i.test(b.offer ?? "") ? cleanLabel(b.offer) : "";
    const wa = b.contacts.whatsapp ? `https://wa.me/${b.contacts.whatsapp.replace(/\D/g, "")}` : "";
    const reach = { whatsapp: b.contacts.whatsapp ?? null, email: b.contacts.email ?? null, phone: b.contacts.phone ?? null };
    // Site livre: as seções escritas pelo dono, na ordem dele, cada uma no formato do próprio conteúdo. Qualquer serviço
    // do pedido que ficasse de fora, ou falha no portão, devolve o pedido aos caminhos abaixo — nunca perde informação.
    const fs = readFreeSite(input.prompt);
    if (fs) {
      const html = renderFreeSite({ ...fs, accent: fs.accent ?? pickAccentHex(colorHint(input.prompt)) }, { brand, lead, cover: input.images?.find(Boolean) ?? null, userImages: input.userImages ?? [], contact: { ...reach, address: cleanLabel(input.prompt.match(/endere[cç]o\s*:\s*([^\n]{6,160})/i)?.[1]) || ((b.address ?? "").length <= 120 ? b.address ?? null : null), hours: b.hoursLines } });
      const kept = b.serviceFacts.every((s) => !cleanLabel(s.name) || html.includes(esc(cleanLabel(s.name))));
      if (kept && !auditFreeSite(html).length && !auditHtmlLeaks(html).length) { stages.push("site:free", ...(fs.sections.some((s) => s.kind === "rich") ? ["site:showcase"] : []), "gate"); return { ok: true, html, stages, repaired: [] }; }
      stages.push("site:free_skipped");
    }
    // Vitrine rica de site: itens declarados em blocos compilam direto do pedido, cada um com a sua foto; falha → fluxo de site abaixo.
    const sc = readShowcase(input.prompt);
    if (sc) {
      const html = renderShowcase(sc, { brand, lead, userImages: input.userImages ?? [], itemImages: input.itemImages ?? {}, contact: reach });
      if (!auditHtmlLeaks(html).length) { stages.push("site:showcase", "gate"); return { ok: true, html, stages, repaired: [] }; }
      stages.push("site:showcase_leak");
    }
    // IA soberana (Agente Arquiteto): app pessoal/digital lido pela IA → nome, abas e cores vêm da ficha; o Camaleão só executa as funções.
    const ar = input.architect;
    // Soberania de SaaS: pedido explícito de SaaS/CRM/sistema de gestão nunca é sequestrado por app pessoal/Camaleão/rotina.
    const saasLock = detectAppKind(input.prompt) === "saas";
    if (!saasLock && ar && ar.nature === "digital" && (["notes", "tasks", "reading", "finance", "study", "other"].includes(ar.kind) || (ar.kind === "routine" && (hasSovereignTabs(input.prompt) || ar.tabs.length >= 2))) && !hasCommerceVerdict(input.prompt) && (ar.kind !== "other" || isChameleonPrompt(input.prompt) || (ar.fields?.length ?? 0) >= 2)) {
      stages.push("app:chameleon-ai");
      const hint = ({ finance: "gastos", notes: "notas", tasks: "tarefas", reading: "livros", study: "notas" } as Record<string, string>)[ar.kind] ?? "";
      const named = pickAppBrandV2(input.prompt);
      const name = cleanLabel(ar.appName) || (named ? named[1].trim() : pickChameleonBrand(input.prompt) ?? (brand0 || "Meu App"));
      let spec = buildChameleonSpec(`${input.prompt}\n${hint}`, name);
      spec = withAiFields(spec, ar.fields ?? [], ar.categories ?? []);
      if (ar.tabs.length >= 2) { const dt = extractDeclaredTabs(input.prompt); const k = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(); const tl = ar.tabs.map((t, i) => ({ title: t.name, lines: (dt.find((d) => k(d.title) === k(t.name)) ?? dt.find((d) => k(d.title).includes(k(t.name)) || k(t.name).includes(k(d.title))) ?? (dt.length === ar.tabs.length ? dt[i] : undefined))?.lines ?? [] })); if (!tl.some((t) => t.lines.length)) { const bl = promptBullets(input.prompt); const tg = tl.find((t) => !/^in[ií]cio$|perfil|conta|config|ajuste/i.test(k(t.title))) ?? tl[0]; if (bl.length && tg) tg.lines = bl; } spec = withDeclaredTabs(spec, tl); }
      const lum = (h: string) => { const x = h.replace("#", ""); const f = x.length === 3 ? x.split("").map((c) => c + c).join("") : x.slice(0, 6); const n = parseInt(f, 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000; };
      const accent = ar.theme.colors.find((c) => { const l = lum(c); return l > 60 && l < 215; });
      const bg = ar.theme.colors.find((c) => ar.theme.mode === "dark" ? lum(c) < 40 : lum(c) > 235);
      spec = { ...spec, brand: name, theme: ar.theme.mode, ...(accent ? { color: accent } : {}), ...(bg ? { bg } : {}), hero: input.visuals?.hero ?? input.images?.find(Boolean) ?? null, img: input.itemImages ?? {}, ...(ar.vocab ? { ux: ar.vocab } : {}), tools: mergeTools(ar.tools, spec.tools ?? []) };
      spec = { ...spec, plan: guardPlan(ar.plan, { tabs: spec.tabs, fields: spec.fields, tools: spec.tools, prompt: input.prompt }) };
      const html = renderChameleonApp(spec);
      stages.push("gate");
      return { ok: true, html, stages, repaired: [] };
    }
    // Soberania do prompt: abas declaradas mandam — nenhuma palavra solta de nicho anula a estrutura pedida.
    // Abas declaradas + utilitário pessoal: as abas do usuário ganham o motor funcional do Camaleão (criar/editar/apagar).
    if (!saasLock && isAppIntent(input.prompt) && hasSovereignTabs(input.prompt) && !detectAppKind(input.prompt) && isChameleonPrompt(input.prompt)) {
      stages.push("app:chameleon-tabs");
      const named = pickAppBrandV2(input.prompt);
      const spec = { ...withDeclaredTabs(buildChameleonSpec(input.prompt, named ? named[1].trim() : pickChameleonBrand(input.prompt) ?? (brand0 || "Meu App")), extractDeclaredTabs(input.prompt)), hero: input.visuals?.hero ?? input.images?.find(Boolean) ?? null, img: input.itemImages ?? {} };
      const html = renderChameleonApp(spec);
      stages.push("gate");
      return { ok: true, html, stages, repaired: [] };
    }
    if (!saasLock && isAppIntent(input.prompt) && hasSovereignTabs(input.prompt)) {
      stages.push("app:tabs");
      const named = pickAppBrandV2(input.prompt);
      const html = renderTabbedApp(named ? named[1].trim() : pickHeaderBrand(input.prompt) ?? brand, input.prompt, extractDeclaredTabs(input.prompt), input.visuals?.hero ?? input.images?.find(Boolean) ?? null, input.itemImages ?? {}, gateOf(input.architect));
      if (auditHtmlLeaks(html).length) return { ok: false, reason: "LEAK", stages };
      stages.push("gate");
      return { ok: true, html, stages, repaired: [] };
    }
    // APLICATIVO de qualquer nicho sem molde dedicado → app modular (nunca landing page).
    if (!saasLock && isModularAppPrompt(input.prompt)) {
      stages.push("app:modular");
      const named = pickAppBrandV2(input.prompt) ?? input.prompt.match(/chamad[oa]\s+["“]?([A-ZÀ-Ú0-9][\wÀ-ú0-9&-]*(?:\s+[A-ZÀ-Ú0-9][\wÀ-ú0-9&-]*){0,2})/);
      const slogan = input.prompt.match(/(?:faixa|slogan|frase)\s*:?\s*["“]([^"”]{6,160})["”]/i) ?? pickSloganV2(input.prompt);
      const html = renderModularApp(buildModularSpec(input.prompt, named ? named[1].trim() : brand, slogan ? cleanLabel(slogan[1]) : lead), { hero: input.visuals?.hero ?? input.images?.find(Boolean) ?? null, cloud: input.cloud ? { url: input.cloud.url, key: input.cloud.key, app: input.cloud.app } : null });
      if (auditHtmlLeaks(html).length) return { ok: false, reason: "LEAK", stages };
      stages.push("gate");
      return { ok: true, html, stages, repaired: [] };
    }
    const kind = detectAppKind(input.prompt);
    // Aplicativo sem rotina, sem molde e sem abas declaradas: app de telas a partir do próprio texto (nunca rotina forçada).
    // Molde Camaleão: utilitário pessoal sem comércio vira coleção funcional (busca, criar/editar, categorias).
    if (!kind && isAppIntent(input.prompt) && isChameleonPrompt(input.prompt)) {
      stages.push("app:chameleon");
      const named = pickAppBrandV2(input.prompt);
      const html = renderChameleonApp({ ...buildChameleonSpec(input.prompt, named ? named[1].trim() : pickChameleonBrand(input.prompt) ?? (brand0 || "Meu App")), hero: input.visuals?.hero ?? input.images?.find(Boolean) ?? null, img: input.itemImages ?? {} });
      stages.push("gate");
      return { ok: true, html, stages, repaired: [] };
    }
    if (!kind && isAppIntent(input.prompt)) {
      stages.push("app:screens");
      const named = pickAppBrandV2(input.prompt);
      const lines = input.prompt.split(/\r?\n|(?<=[.!?])\s+/).map((s) => unquote(s).replace(/\*\*/g, "").replace(/^[\s\-–•*>]+/, "").trim()).filter((s) => s.length >= 8 && !INSTRUCTION.test(s) && !/\b(cor(?:es)?|estilo|design|visual|paleta|fonte|layout)\b|#[0-9a-f]{3,8}\b/i.test(s));
      const priced = lines.filter((l) => /R\$\s?\d/.test(l));
      const tabs = [{ title: "Início", lines: lines.filter((l) => !priced.includes(l)).slice(0, 8) }];
      if (priced.length) tabs.push({ title: "Catálogo", lines: priced });
      tabs.push({ title: "Perfil", lines: [] });
      const html = renderTabbedApp(named ? named[1].trim() : pickHeaderBrand(input.prompt) ?? brand, input.prompt, tabs, input.visuals?.hero ?? input.images?.find(Boolean) ?? null, input.itemImages ?? {}, gateOf(input.architect));
      if (auditHtmlLeaks(html).length) return { ok: false, reason: "LEAK", stages };
      stages.push("gate");
      return { ok: true, html, stages, repaired: [] };
    }
    if (kind) {
      stages.push(`app:${kind}`);
      // Subtítulo de SaaS: a proposta escrita no prompt ("SaaS X para gestão hospitalar"), nunca nome de plano.
      const sub = input.prompt.match(/chamad[oa]\s+["“]?[^\s,."”]+["”]?\s*,?\s*((?:para|de|um|uma)?\s*[^.\n]{8,140})/i);
      const slogan = input.prompt.match(/(?:faixa|slogan|frase)\s*:?\s*["“]([^"”]{6,160})["”]/i) ?? pickSloganV2(input.prompt);
      const lead2 = slogan ? cleanLabel(slogan[1]) : sub && kind !== "store" ? cleanLabel(sub[1].replace(/^(de|um|uma)\s+/i, "")) : "";
      const listed = kind === "store" ? pickListItems(input.prompt) : [];
      const ci = kind === "store" && !listed.length ? parseCatalogIntent(input.prompt) : null;
      const items = listed.length ? listed : ci ? synthesizeCatalog(ci) : b.serviceFacts.filter((s) => cleanLabel(s.name)).map((s) => ({ name: cleanLabel(s.name), price: s.price ? String(s.price) : null, description: s.description ?? null })).filter((x) => isPlausibleItem(x.name));
      if (!items.length) items.push(...pickListItems(input.prompt));
      // Loja sem nenhum produto identificável: nunca cria produto-reserva; o chat pede a lista.
      if (kind === "store" && !items.length) return { ok: false, reason: "NEEDS_PRODUCTS", stages, questions: [STORE_NEEDS_PRODUCTS] };
      for (const it of items as Array<{ name: string; image?: string | null }>) it.image = input.itemImages?.[it.name] ?? null;
      const questions = appQuestions(kind, items);
      void questions; // perguntas não bloqueiam: seguem no chat
      const named = pickAppBrandV2(input.prompt) ?? input.prompt.match(/chamad[oa]\s+["“]?([A-ZÀ-Ú0-9][\wÀ-ú0-9&-]*(?:\s+[A-ZÀ-Ú0-9][\wÀ-ú0-9&-]*){0,2})/);
      const appBrand = named ? named[1].trim() : brand;
      if (kind === "saas") {
        // Repair ladder: full business contract first, then the plain record contract; a SaaS request never degrades to a website.
        const base = nativeSemanticPlan({ ...parseRequirements(input.prompt), ...(input.entityTables ? { tables: input.entityTables } : {}) }, input.prompt);
        for (const [i, make] of [() => withNativeBusiness(base, input.prompt), () => base].entries()) {
          try {
            const plan = make(), html = compileSemanticApp({ brand: appBrand, prompt: input.prompt, plan, cover: input.visuals?.hero ?? input.images?.find(Boolean) ?? null });
            if (!html || auditCompiledApp(html, plan, input.prompt).length) continue;
            stages.push("saas:compiled", "gate");
            return { ok: true, html, stages, repaired: i ? ["saas:contrato-simples"] : [] };
          } catch { /* next rung */ }
        }
        return { ok: false, reason: "INVALID_SAAS_CONTRACT", stages, questions: [SAAS_NOT_BUILT] };
      }
      const html = renderAppV2({ kind, brand: appBrand, lead: lead2 ? lead2.charAt(0).toUpperCase() + lead2.slice(1) : (items.some((x) => x.name === lead) ? "" : lead), items, wa, cloud: input.cloud, copy: null, structure: null, visuals: input.visuals ?? null, prompt: input.prompt });
      if (auditHtmlLeaks(html).length) return { ok: false, reason: "LEAK", stages };
      stages.push("gate");
      return { ok: true, html, stages, repaired: [] };
    }
    let bp = input.blueprint ?? null;
    if (!bp && input.referenceImage) {
      const bytes = typeof input.referenceImage === "string" ? dataUrlToBytes(input.referenceImage) : input.referenceImage;
      bp = bytes ? analyzeLayoutImage(bytes) : null;
      stages.push(bp ? "vision" : "vision_skipped");
    }
    const c: Ctx = { b, brand, headline, lead, wa, image: input.images?.find(Boolean) ?? null, images: (input.images ?? []).filter(Boolean), bp };
    stages.push("sanitize");

    const parts = { about: about(c, pickAbout(input.prompt)), services: (isStore(input.prompt) && store(c)) || services(c), benefits: why(c), proof: proof(c), faq: faq(pickFaq(input.prompt)), contact: contact(c) };
    const nav: Array<[string, string]> = [["inicio", "Início"]];
    if (parts.about) nav.push(["sobre", "Sobre"]);
    if (parts.services) nav.push(["servicos", "Serviços"]);
    if (parts.benefits) nav.push(["diferenciais", "Diferenciais"]);
    if (parts.faq) nav.push(["faq", "Dúvidas"]);
    if (parts.contact) nav.push(["contato", "Contato"]);
    const body = `${bp && !bp.topbar.present ? "" : topBar(c)}${header(c, nav)}<main id="inicio">${hero(c)}${parts.about}${parts.services}${parts.benefits}${parts.proof}${parts.faq}${parts.contact}</main>${c.wa ? `<a class="v2-fab" href="${c.wa}" target="_blank" rel="noopener" aria-label="WhatsApp">WhatsApp</a>` : ""}<footer class="v2-sec alt"><div class="v2-wrap" style="text-align:center">© ${esc(brand)}</div></footer>`;
    let html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(brand)}</title><meta name="description" content="${esc(lead || headline)}"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;700;800&display=swap"><style>${CSS}${themeVars(bp)}</style></head><body>${body}</body></html>`;
    stages.push("render");

    // PORTÃO BLINDADO — tenta reparar antes de reprovar
    const rep = repairHtmlV2(html);
    if (rep.fixes.length) { html = rep.html; stages.push("repair"); }
    if (auditHtmlLeaks(html).length) return { ok: false, reason: "LEAK", stages };
    if (/href="#"|href=""/.test(html)) return { ok: false, reason: "DEAD_LINK", stages };
    for (const [id] of nav.slice(1)) if (!html.includes(`id="${id}"`)) return { ok: false, reason: `NAV_${id}`, stages };
    // Nunca bloqueia: dados faltantes viram pergunta no chat e são integrados depois (só prompt vazio falha).
    if (!String(input.prompt ?? "").trim()) return { ok: false, reason: "NEEDS_USER_INPUT", stages, questions: missingInfoV2(input) };
    stages.push("gate");
    return { ok: true, html, stages, repaired: rep.fixes };
  } catch (e) {
    return { ok: false, reason: `CRASH:${(e as Error)?.message ?? "?"}`, stages };
  }
}
