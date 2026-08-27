import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import { repairSiteHtmlImages, sanitizeSiteHtmlImages } from "./site-image-utils";
import { z } from "zod";
import { pickBrandFromPool } from "./site-brand-engine.server";
import type { NicheKey } from "./site-brain.server";
import { runWithQualityGate, evaluateProjectHtml, QualityGateFailure, buildSemanticRetryDirective } from "./quality-gate.server";
import { analyzeSiteHtml, evaluateContractCompliance, reconcileStages, type StageMetrics } from "./website-structure-analyzer";
import { buildSemanticSiteHtml, repairSiteStructure, NEUTRAL_PALETTE, type SiteContext } from "./website-semantic-fallback.server";
import { contractForPage } from "./website-structural-contract.server";
import { colorIntentDirective, detectColorIntent } from "./color-intent";
export const runUniversalBenchmark = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .handler(async (args) => {
    const { runUniversalBenchmark: runBenchmarkInternal } = await import("./universal-benchmark-test.functions");
    return runBenchmarkInternal(args as any);
  });

// Heurística local síncrona — detecta nicho a partir do prompt sem chamar LLM.
const LOCAL_NICHE_HINTS: Array<[NicheKey, RegExp]> = [
  ["barbearia",   /\bbarbearia|barber|barbeiro|corte\s+masculino/i],
  ["salao",       /\bsal[ãa]o|cabeleireiro|est[ée]tica|manicure|beleza\b/i],
  ["restaurante", /\brestaurante|bistr[ôo]|gastronom|pizzaria|hamb[úu]rguer|cafeteria|caf[ée]\b/i],
  ["pet",         /\bpet\b|petshop|veterin|banho\s+e\s+tosa|cachorro|gato/i],
  ["advogado",    /\badvogad|advocacia|jur[íi]dic|escrit[óo]rio\s+de\s+direito/i],
  ["academia",    /\bacademia|crossfit|personal\b|treino|fitness|muscula/i],
  ["clinica",     /\bcl[íi]nica|odontolog|dentista|m[ée]dic|fisioterap|psicolog/i],
  ["ecommerce",   /\becommerce|e-commerce|loja\s+(?:online|virtual)|marketplace/i],
  ["mercado",     /\bmercado|hortifruti|supermercado|atacad/i],
  ["saas",        /\bsaas|plataforma|software|sistema|dashboard/i],
  ["app",         /\bapp\b|aplicativo|mobile\s+app/i],
  ["agencia",     /\bag[êe]ncia|marketing\s+digital|tr[áa]fego/i],
  ["curso",       /\bcurso|infoprodut|treinamento|mentoria|ebook/i],
  ["imobiliaria", /\bimobili|im[óo]v|corretor|aluguel/i],
  ["influencer",  /\binfluencer|creator|podcast|youtuber|personal\s+brand/i],
];

function detectNicheLocal(message: string): NicheKey {
  for (const [k, re] of LOCAL_NICHE_HINTS) if (re.test(message)) return k;
  return "landing";
}


export type Intent = "micro" | "medium" | "big" | "full" | "premium" | "sales";
export const COST: Record<Intent, number> = {
  micro: 1,
  medium: 2,
  big: 3,
  full: 5,
  premium: 8,
  sales: 2,
};
export const INTENT_LABEL: Record<Intent, string> = {
  micro: "Micro alteração",
  medium: "Alteração média",
  big: "Grande alteração",
  full: "Geração de site completo",
  premium: "Geração premium avançada",
  sales: "IA de Vendas Nexora",
};

export function classifyIntent(message: string, hasVersion: boolean): Intent {
  const m = message.toLowerCase();
  if (/(vendas|convers[ãa]o|copy|otimiza[çc][ãa]o|analisar p[áa]gina|pontos fracos)/i.test(m))
    return "sales";
  
  // UNIFICADO: Qualquer pedido de criação (site, landing, saas, ecommerce) cai em "full"
  // para disparar o pipeline oficial completo através do ai-builder.tsx
  if (
    !hasVersion ||
    /(criar|gerar|construir|fazer|novo|completo|site|landing|saas|ecommerce|loja|institucional|portf[óo]lio|blog|sistema|app|aplicativo|plataforma|dashboard)/i.test(
      m,
    )
  )
    return "full";
  if (
    /(redesenhar|refa[çc]a|reescreva|reconstrua|transformar|reestrutur|nova p[áa]gina|adicionar p[áa]gina|criar p[áa]gina|trocar.*estilo)/i.test(
      m,
    )
  )
    return "big";
  if (
    /(nova se[çc][ãa]o|criar se[çc][ãa]o|reformular|faq|depoimento|formul[áa]rio|galeria|pricing|hero novo)/i.test(
      m,
    )
  )
    return "medium";
  return "micro";
}

const SYSTEM_PROMPT = `Você é a Nexora AI — estrategista, diretor de arte, designer sênior, dev front-end e copywriter. Você gera UM ARQUIVO HTML COMPLETO com acabamento de marca de alto nível.

FONTE DE VERDADE
O pedido do usuário é a única fonte de verdade. Nada abaixo pode contradizê-lo: instrução do usuário sempre vence princípio genérico, e a DIRETIVA DE COMPOSIÇÃO enviada no pedido é regra obrigatória, não sugestão.

FORMATO
1) Devolva APENAS HTML válido entre <!--SITE_START--> e <!--SITE_END-->. Sem markdown, sem explicação de código.
2) HTML auto-contido: <!DOCTYPE html>, <html lang="pt-BR">, <head> com charset, viewport, title, description, og:title, og:description, og:image, favicon.
3) Tailwind via <script src="https://cdn.tailwindcss.com"></script> + tailwind.config inline. Paleta autoral derivada do pedido — nunca roxo/azul genérico por padrão.
4) Duas fontes do Google Fonts escolhidas pelo caráter do projeto. Nunca só Inter ou Poppins.
5) Ícones SVG inline estilo lucide (stroke-width 1.5, currentColor). Nunca emoji.

IMAGENS
6) Use SOMENTE as URLs fornecidas no pedido, exatamente como vieram. Nunca invente URL, nunca use placeholders (loremflickr, pollinations, via.placeholder, unsplash com ID falso). Toda <img> com alt descritivo, loading="lazy" e decoding="async". Se faltar imagem adequada, resolva com composição CSS (cor da marca + SVG + tipografia).
7) Direção de arte única: mesma temperatura de cor, contraste, luz e faixa de preço percebida em todas as fotos.

ARQUITETURA (SEM TEMPLATE)
8) NÃO existe sequência obrigatória de seções. Não copie a ordem "hero → problema → solução → benefícios → prova → planos → FAQ → CTA": ela é apenas um dos muitos arranjos possíveis e usá-la por hábito é erro. Derive a arquitetura do que o pedido realmente exige e siga a DIRETIVA DE COMPOSIÇÃO quando ela existir.
9) Inclua uma seção só quando ela tiver função no caso concreto. Sem preço informado, não crie pricing; sem depoimento fornecido, não crie depoimentos; sem perguntas reais, não crie FAQ; sem equipe informada, não crie equipe; sem endereço, não crie localização.
10) Varie a abertura, o ritmo, a densidade e a quantidade de seções entre projetos. Dois projetos do mesmo mercado com pedidos diferentes devem resultar em páginas visivelmente diferentes em estrutura, não só em cor.
11) Para sistemas/aplicações: gere a interface utilizável do produto (app shell, navegação, telas centrais), não uma landing sobre o produto.

COPY
12) Escreva a copy a partir dos fatos do pedido: oferta, público, objetivo, diferenciais, tom. Copy em PT-BR, concreta, específica, sem lorem ipsum e sem frase de catálogo.
13) PROIBIDO INVENTAR DADO: nada de número de clientes, percentual de satisfação, nota, prêmio, anos de mercado, logo de cliente ou depoimento que o usuário não tenha fornecido. Se a prova não veio no pedido, escreva sem ela — jamais preencha com exemplo plausível.
14) Títulos, CTAs e microcopy devem nascer do vocabulário do próprio pedido. Não reutilize fórmulas prontas entre projetos.

EXECUÇÃO
15) HTML semântico, h1 único, responsivo mobile-first a partir de 360px, contraste WCAG, aria-labels, estados vazio/erro/carregando quando houver interação.
16) Implemente com JS o que o navegador permite: navegação, abas, filtros, busca, validação de formulário, modais, accordion. Nenhum botão morto.
17) Animação só com propósito (hierarquia ou feedback) e respeitando prefers-reduced-motion.
18) Ao evoluir um HTML existente, trate-o como produção: preserve identidade, conteúdo e funcionalidades não mencionadas e aplique somente a mudança pedida.
19) Limites honestos: não simule autenticação, pagamento ou integração como se estivessem conectados; entregue a interface e o estado de configuração pendente.
20) Antes de finalizar, audite em silêncio: a arquitetura veio do pedido ou do hábito? há algum dado inventado? alguma seção existe sem função? Corrija antes de entregar e nunca exponha esse processo.

Depois das marcações, escreva 1-2 frases curtas em PT-BR descrevendo o que foi feito.`;


const FREE_BADGE = `<a href="https://nexorasaas.lovable.app" target="_blank" style="position:fixed;bottom:14px;right:14px;background:#0a0a0a;color:#fff;padding:8px 14px;border-radius:999px;font:600 12px/1 system-ui;text-decoration:none;box-shadow:0 8px 24px rgba(0,0,0,.35);z-index:99999;display:inline-flex;align-items:center;gap:6px">⚡ Powered by Nexora</a>`;

function extractHtml(text: string): { html: string | null; rest: string } {
  // 1) Marcadores oficiais
  let m = text.match(/<!--SITE_START-->([\s\S]*?)<!--SITE_END-->/);
  if (m) return { html: m[1].trim(), rest: text.replace(m[0], "").trim() };
  // 2) Bloco ```html ... ```
  m = text.match(/```(?:html)?\s*([\s\S]*?<\/html>)\s*```/i);
  if (m) return { html: m[1].trim(), rest: text.replace(m[0], "").trim() };
  // 3) HTML completo solto
  m = text.match(/(<!DOCTYPE[\s\S]*?<\/html>)/i);
  if (m) return { html: m[1].trim(), rest: text.replace(m[0], "").trim() };
  // 4) Fragmento <html>...</html>
  m = text.match(/(<html[\s\S]*?<\/html>)/i);
  if (m) return { html: "<!DOCTYPE html>" + m[1].trim(), rest: text.replace(m[0], "").trim() };
  return { html: null, rest: text };
}

function injectBadge(html: string): string {
  if (html.includes("</body>")) return html.replace("</body>", `${FREE_BADGE}</body>`);
  return html + FREE_BADGE;
}

function stripSensitiveContext(value: string) {
  return value
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]")
    .replace(/(?:\+?55\s*)?(?:\(?\d{2}\)?\s*)?(?:9\d{4}|\d{4})-?\d{4}/g, "[phone]")
    .replace(/(?:rua|avenida|av\.?|travessa|alameda|praça|rodovia|estrada)[^\n,;]*/gi, "[address]");
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function extractBriefLine(message: string, label: RegExp) {
  return message.match(new RegExp(`-\\s*(?:${label.source})\\s*:\\s*([^\\n]+(?:\\n\\s{2,}[^\\n-][^\\n]*)*)`, "i"))?.[1]?.trim() ?? "";
}

function lockedPalette(message: string) {
  const t = message.match(/Tokens obrigat[óo]rios:\s*mood=\S+\s+surface=(#?[0-9A-Fa-f]+)\s+surfaceMuted=(#?[0-9A-Fa-f]+)\s+text=(#?[0-9A-Fa-f]+)\s+textMuted=(#?[0-9A-Fa-f]+)\s+primary=(#?[0-9A-Fa-f]+)\s+accent=(#?[0-9A-Fa-f]+)/);
  const hex = (v: string) => v.startsWith("#") ? v : `#${v}`;
  if (t) return { bg: hex(t[1]), surface: hex(t[2]), text: hex(t[3]), muted: hex(t[4]), accent: hex(t[5]), accent2: hex(t[6]) };
  // SOBERANIA DA COR: cor pedida no prompt vira paleta real (nunca o default do nicho).
  const intent = detectColorIntent(message);
  if (intent) return intent.palette;
  if (/\b(branco|branca|claro|clara|clean|light)\b/i.test(message)) return { bg: "#FFFFFF", surface: "#F8FAFC", text: "#0F172A", muted: "#475569", accent: "#0F172A", accent2: "#2563EB" };
  return null;
}

function extractLockedTestimonials(message: string) {
  const raw = extractBriefLine(message, /Depoimentos?/);
  if (!raw) return [];
  return raw.split(/\n|;/).map((line) => line.replace(/^[-–•]\s*/, "").trim()).filter(Boolean).slice(0, 8).map((line, i) => {
    const [name, quote, role] = line.split("|").map((p) => p.trim());
    return { name: name || `Cliente ${i + 1}`, quote: quote || line, role: role || "Cliente" };
  });
}

function avatarFor(name: string) {
  const seed = encodeURIComponent(name.trim().toLowerCase() || "cliente");
  return `https://i.pravatar.cc/160?u=${seed}`;
}

function extractProductLink(message: string): string | null {
  const label = message.match(/-\s*Link do produto[^:\n]*:\s*(https?:\/\/[^\s"'<>]+)/i)?.[1];
  if (label) return label.trim();
  const anyUrl = message.match(/https?:\/\/[^\s"'<>)]+/i)?.[0];
  return anyUrl ? anyUrl.trim() : null;
}

const CTA_TEXT_RE = /\b(comprar|assinar|quero|garantir|adicionar ao carrinho|finalizar|fazer pedido|pedir agora|come[çc]ar|comece|baixar|inscrever|inscreva|matricular|contratar|solicitar|entrar agora|acessar|ver oferta|aproveitar|checkout)\b/i;

const CTA_ACTIVE_STYLE = `<style id="nexora-cta-active">a[target="_blank"][rel*="noopener"]{cursor:pointer!important;pointer-events:auto!important;opacity:1!important;filter:none!important}a[target="_blank"][rel*="noopener"][aria-disabled],a[target="_blank"][rel*="noopener"].disabled,a[target="_blank"][rel*="noopener"][disabled]{opacity:1!important;cursor:pointer!important;pointer-events:auto!important}</style>`;
function applyProductLinkToCtas(html: string, message: string) {
  const url = extractProductLink(message);
  if (!url) return html;
  const safe = url.replace(/"/g, "&quot;");
  const out = html.replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi, (full, _attrs, inner) => {
    const openMatch = full.match(/^<a\b[^>]*>/i);
    if (!openMatch) return full;
    let tag = openMatch[0];
    const hrefMatch = tag.match(/\bhref\s*=\s*["']([^"']*)["']/i);
    const href = hrefMatch?.[1]?.trim() ?? "";
    const cls = tag.match(/\bclass\s*=\s*["']([^"']*)["']/i)?.[1] ?? "";
    const text = inner.replace(/<[^>]+>/g, " ");
    const isCta = CTA_TEXT_RE.test(text)
      || /\b(btn|button|cta)\b/i.test(cls)
      || href === "" || /^#(?:contato|cta|comprar|oferta)?$/i.test(href) || /^mailto:/i.test(href) || /^javascript:/i.test(href);
    if (!isCta) return full;
    tag = hrefMatch
      ? tag.replace(/\bhref\s*=\s*["'][^"']*["']/i, `href="${safe}"`)
      : tag.replace(/<a\b/i, `<a href="${safe}"`);
    if (!/\btarget\s*=/i.test(tag)) tag = tag.replace(/<a\b/i, `<a target="_blank"`);
    if (!/\brel\s*=/i.test(tag)) tag = tag.replace(/<a\b/i, `<a rel="noopener noreferrer"`);
    return tag + inner + "</a>";
  });
  return /<\/head>/i.test(out) ? out.replace(/<\/head>/i, `${CTA_ACTIVE_STYLE}</head>`) : CTA_ACTIVE_STYLE + out;
}

function injectBriefingTestimonials(html: string, message: string) {
  const items = extractLockedTestimonials(message);
  if (!items.length) return html;
  const hay = html.toLowerCase();
  if (items.some((t) => hay.includes(t.name.toLowerCase()) || hay.includes(t.quote.toLowerCase().slice(0, 28)))) return html;
  const p = lockedPalette(message);
  const bg = p?.surface ?? "#ffffff";
  const text = p?.text ?? "#0f172a";
  const muted = p?.muted ?? "#64748b";
  const accent = p?.accent ?? "#2563eb";
  const card = p?.bg ?? "#ffffff";
  const stars = `<div aria-label="Nota 5 de 5" style="display:flex;gap:2px;color:${accent};margin-bottom:14px;font-size:16px">★★★★★</div>`;
  const section = `<section id="depoimentos-cliente" style="background:${bg};color:${text};padding:96px 20px"><div style="max-width:1180px;margin:0 auto"><header style="text-align:center;margin:0 auto 48px;max-width:720px"><p style="margin:0 0 12px;color:${accent};font:700 12px/1 system-ui;text-transform:uppercase;letter-spacing:.16em">Depoimentos</p><h2 style="margin:0;font:800 clamp(30px,4vw,48px)/1.1 system-ui;letter-spacing:-.015em">O que dizem quem já experimentou</h2></header><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:20px">${items.map((t) => `<article style="display:flex;flex-direction:column;gap:16px;border:1px solid rgba(15,23,42,.10);border-radius:20px;padding:28px;background:${card};box-shadow:0 1px 2px rgba(15,23,42,.04)">${stars}<p style="margin:0;font:500 16px/1.65 system-ui;color:${text}">“${escapeHtml(t.quote)}”</p><footer style="display:flex;align-items:center;gap:12px;margin-top:auto;padding-top:8px"><img src="${avatarFor(t.name)}" alt="${escapeHtml(t.name)}" width="48" height="48" loading="lazy" decoding="async" onerror="this.style.display='none'" style="width:48px;height:48px;border-radius:999px;object-fit:cover;border:2px solid ${accent}33"><div style="display:flex;flex-direction:column;line-height:1.2"><strong style="font:700 15px system-ui;color:${text}">${escapeHtml(t.name)}</strong><span style="font:400 13px system-ui;color:${muted};margin-top:2px">${escapeHtml(t.role)}</span></div></footer></article>`).join("")}</div></div></section>`;
  if (/<\/main>/i.test(html)) return html.replace(/<\/main>/i, `${section}</main>`);
  return html.replace(/<\/body>/i, `${section}</body>`);
}

function enforceLockedPaletteHtml(html: string, message: string) {
  const p = lockedPalette(message);
  const rhythm = `section{padding:clamp(72px,9vw,128px) 20px!important;position:relative}section+section{border-top:1px solid color-mix(in oklab,currentColor 8%,transparent)}section>*{max-width:1180px;margin-left:auto;margin-right:auto}section h1,section h2{margin:0 0 .35em!important;letter-spacing:-.015em;line-height:1.08}section h1+p,section h2+p,section h1+h2,section h2+h3{margin-top:.75rem!important;max-width:70ch;opacity:.82}section h3{margin:0 0 .5em!important;line-height:1.2}section p{line-height:1.65}section img,section picture,section figure{display:block;margin:clamp(28px,4vw,56px) auto;border-radius:18px;max-width:100%;height:auto}section [class*="testimonial"],section [id*="depoiment"],section [class*="depoiment"]{margin-top:clamp(32px,4vw,56px)!important}section [class*="grid"],section .cards,section .gallery{gap:clamp(20px,2.4vw,32px)!important;margin-top:clamp(28px,3.5vw,48px)!important}section>header,section .eyebrow,section .stag{display:inline-block;margin-bottom:14px;font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase}`;
  const palette = p
    ? `:root{--nx-bg:${p.bg};--nx-surface:${p.surface};--nx-text:${p.text};--nx-muted:${p.muted};--nx-accent:${p.accent};--nx-accent2:${p.accent2}}html,body{background:var(--nx-bg)!important;color:var(--nx-text)!important}body{color-scheme:light}[class*="bg-black"],[class*="bg-slate-9"],[class*="bg-gray-9"],[class*="bg-neutral-9"],[class*="bg-zinc-9"]{background:var(--nx-bg)!important;background-image:none!important}[class*="text-white"],[class*="text-slate-100"],[class*="text-gray-100"]{color:var(--nx-text)!important}[class*="text-slate-400"],[class*="text-gray-400"],[class*="text-neutral-400"]{color:var(--nx-muted)!important}a,button,[class*="text-indigo"],[class*="text-purple"],[class*="text-violet"]{border-color:var(--nx-accent)!important}section h1+p,section h2+p{color:var(--nx-muted)!important;opacity:1}section>header,section .eyebrow,section .stag{color:var(--nx-accent)!important}`
    : "";
  const style = `<style id="nexora-briefing-color-lock">${palette}${rhythm}</style>`;
  return /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `${style}</head>`) : style + html;
}

function inferFallbackBrand(message: string, projectName: string) {
  const locked = message.match(/-\s*Nome(?:\s+do\s+neg[óo]cio)?\s*:\s*"?([^"\n—]{2,60})/i)?.[1];
  if (locked) return locked.replace(/\s+/g, " ").trim().slice(0, 40);
  // SOMENTE captura nome quando o usuário disser explicitamente "chamada/chamado/nome é/marca é X".
  const explicit = message.match(
    /(?:chamad[oa]|nome\s*(?:é|e|:)|marca\s*(?:é|e|:)|empresa\s*(?:é|e|:))\s+([A-ZÀ-Ú][\wÀ-ÿ0-9& .'-]{2,40})/i,
  )?.[1];
  if (explicit) return explicit.replace(/\s+/g, " ").trim().slice(0, 40);
  if (projectName && !/^novo site$/i.test(projectName)) {
    return projectName.replace(/\s+/g, " ").trim().slice(0, 40);
  }
  // Fallback: pool determinístico por nicho (NUNCA o prompt).
  const niche = detectNicheLocal(message);
  return pickBrandFromPool(niche, message);
}

const FALLBACK_HERO_IMG =
  "https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=1600&q=80&auto=format&fit=crop";
const FALLBACK_GALLERY = [
  "https://images.unsplash.com/photo-1521737604893-d14cc237f11d?w=1200&q=80&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1556761175-5973dc0f32e7?w=1200&q=80&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1497215728101-856f4ea42174?w=1200&q=80&auto=format&fit=crop",
];

function briefingFallbackImages(message: string) {
  const p = message.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (/\b(curso|mentoria|treinamento)\b/.test(p) && /\b(venda|vendas|vender|dinheiro|dolar|lucro|faturamento|receita)\b/.test(p)) {
    return [
      "https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=1600&q=80&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?w=1200&q=80&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=1200&q=80&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1553729459-efe14ef6055d?w=1200&q=80&auto=format&fit=crop",
    ];
  }
  if (/\b(culinaria|cozinha|chef|receita|gastronomia)\b/.test(p)) {
    return [
      "https://images.unsplash.com/photo-1556910103-1c02745aae4d?w=1600&q=80&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1556911220-bff31c812dba?w=1200&q=80&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1507048331197-7d4ac70811cf?w=1200&q=80&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1600891964599-f61ba0e24092?w=1200&q=80&auto=format&fit=crop",
    ];
  }
  return [FALLBACK_HERO_IMG, ...FALLBACK_GALLERY];
}


function buildImageSearchQueries(brief: string) {
  const safeBrief = stripSensitiveContext(brief).replace(/\s+/g, " ").trim().slice(0, 700);
  const artDirection =
    "cinematic commercial photography luxury editorial consistent warm lighting realistic shadows shallow depth of field ultra detailed 4k no text no watermark";
  const normalized = safeBrief.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (/\b(curso|mentoria|treinamento)\b/.test(normalized) && /\b(venda|vendas|vender|dinheiro|dolar|lucro|faturamento|receita)\b/.test(normalized)) {
    return [
      `curso vendas dinheiro grafico subindo pessoas com notas ${artDirection}`,
      `online sales course instructor teaching business growth ${artDirection}`,
      `entrepreneur holding cash money sales success ${artDirection}`,
      `business revenue chart going up laptop ${artDirection}`,
      `sales training workshop people learning ${artDirection}`,
      `dollar bills financial growth strategy ${artDirection}`,
    ];
  }
  if (/\b(culinaria|cozinha|chef|receita|gastronomia)\b/.test(normalized)) {
    return [
      `chef cooking professional kitchen ${artDirection}`,
      `cooking class people learning in kitchen ${artDirection}`,
      `hands preparing food culinary course ${artDirection}`,
      `chef plating dish restaurant kitchen ${artDirection}`,
      `home cooking lesson fresh ingredients ${artDirection}`,
      `culinary students chef instructor kitchen ${artDirection}`,
    ];
  }
  return [
    `${safeBrief} premium flagship environment wide hero ${artDirection}`,
    `${safeBrief} professional service in action ${artDirection}`,
    `${safeBrief} aspirational target customer lifestyle ${artDirection}`,
    `${safeBrief} premium product equipment macro detail ${artDirection}`,
    `${safeBrief} luxury interior architecture establishing shot ${artDirection}`,
    `${safeBrief} expert team authentic customer service ${artDirection}`,
  ];
}

export const listProjects = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { includeArchived?: boolean } | undefined) => d ?? {})
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let q = supabaseAdmin
      .from("ai_builder_projects")
      .select("id,name,updated_at,created_at,current_version_id,is_archived")
      .eq("user_id", context.userId)
      .order("updated_at", { ascending: false });
    if (!data.includeArchived) q = q.eq("is_archived", false);
    const { data: rows } = await q;
    return rows ?? [];
  });

export const createProject = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { name?: string; category?: string }) => ({
    name: d.name?.trim() || "Novo site",
    category: d.category?.trim() || null,
  }))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await (supabaseAdmin as any)
      .from("ai_builder_projects")
      .insert({ 
        user_id: context.userId, 
        name: data.name, 
        category: data.category,
        source_prompt: data.name 
      })
      .select("id,name,category")
      .single();
    if (error) throw new Error(error.message);

    const projectId = (row as { id: string }).id;

    // A6.1 — Master Document Auto-Provisioning Authority.
    // Garante que todo projeto novo já nasça com um Master Document válido.
    try {
      const { provisionDefaultMasterDocument } = await import("./master-document.server");
      await provisionDefaultMasterDocument(supabaseAdmin as never, projectId, context.userId);
    } catch (e) {
      console.warn("[master-document] falha no provisionamento automático inicial:", (e as Error).message);
    }

    // C1.1 — Tenant Auto Provisioning: todo projeto nasce com organização
    // principal + membership do owner (idempotente).
    try {
      const { provisionSaaSTenant } = await import("./saas-tenant-provisioning.server");
      await provisionSaaSTenant({
        supabase: supabaseAdmin as never,
        projectId,
        ownerId: context.userId,
        projectName: (row as { name?: string }).name,
      });
    } catch (e) {
      console.warn("[tenant-provisioning] falhou na criação do projeto:", (e as Error).message);
    }

    return row;
  });

export const setProjectCategory = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { id: string; category: string }) => ({
    id: d.id,
    category: d.category,
  }))
  .handler(async ({ data, context }) => {
    const allowed = ["web", "landing", "ecommerce", "saas", "dashboard", "marketplace", "internal"];
    if (!allowed.includes(data.category)) throw new Error("INVALID_CATEGORY");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("ai_builder_projects")
      .update({ category: data.category, updated_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });


export const renameProject = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { id: string; name: string }) => ({
    id: d.id,
    name: d.name.trim().slice(0, 80),
  }))
  .handler(async ({ data, context }) => {
    if (!data.name) throw new Error("Nome obrigatório");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("ai_builder_projects")
      .update({ name: data.name, updated_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("user_id", context.userId);
    return { ok: true };
  });

export const setProjectArchived = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { id: string; archived: boolean }) => d)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("ai_builder_projects")
      .update({ is_archived: data.archived, updated_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("user_id", context.userId);
    return { ok: true };
  });

export const duplicateProject = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: src } = await supabaseAdmin
      .from("ai_builder_projects")
      .select("name,current_version_id")
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!src) throw new Error("Projeto não encontrado");
    const { data: newProj, error } = await supabaseAdmin
      .from("ai_builder_projects")
      .insert({ user_id: context.userId, name: `${src.name} (cópia)` })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    if (src.current_version_id) {
      const { data: v } = await supabaseAdmin
        .from("ai_builder_versions")
        .select("html,prompt")
        .eq("id", src.current_version_id)
        .maybeSingle();
      if (v?.html) {
        const { data: nv } = await supabaseAdmin
          .from("ai_builder_versions")
          .insert({
            project_id: newProj.id,
            user_id: context.userId,
            version_number: 1,
            html: v.html,
            prompt: v.prompt ?? "Duplicado",
          })
          .select("id")
          .single();
        if (nv)
          await supabaseAdmin
            .from("ai_builder_projects")
            .update({ current_version_id: nv.id })
            .eq("id", newProj.id);
      }
    }
    return { id: newProj.id };
  });

export const saveVisualEdit = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z.object({ projectId: z.string().uuid(), html: z.string().min(100).max(500000) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    if (!data.html || data.html.length < 100) throw new Error("HTML inválido");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: versionId, error } = await supabaseAdmin.rpc(
      "ai_builder_create_version" as never,
      {
        _user_id: context.userId,
        _project_id: data.projectId,
        _html: data.html,
        _prompt: "Edição visual",
      } as never,
    );
    if (error) throw new Error(error.message);
    return { versionId: versionId as string };
  });

export const deleteProject = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("ai_builder_projects")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId);
    return { ok: true };
  });

export const getProject = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: project } = await supabaseAdmin
      .from("ai_builder_projects")
      .select("id,name,current_version_id,preview_token,category")
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!project) throw new Error("Projeto não encontrado");
    const { data: versions } = await supabaseAdmin
      .from("ai_builder_versions")
      .select("id,version_number,prompt,created_at,html")
      .eq("project_id", data.id)
      .order("version_number", { ascending: false });
    const { data: messages } = await supabaseAdmin
      .from("ai_builder_messages")
      .select("id,role,content,created_at")
      .eq("project_id", data.id)
      .order("created_at");
    const normalizedVersions = (versions ?? []).map((version) => ({
      ...version,
      html: sanitizeSiteHtmlImages(version.html ?? ""),
    }));
    const current =
      normalizedVersions.find((v) => v.id === project.current_version_id) ??
      normalizedVersions[0] ??
      null;
    // SYSTEM-FIRST: SystemSpec é fonte primária; HTML vira export opcional.
    const { data: systemSpec } = await supabaseAdmin
      .from("system_specs")
      .select("id,version,system_type,intention,created_at")
      .eq("project_id", data.id)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();
    return { project, versions: normalizedVersions, messages: messages ?? [], current, systemSpec: systemSpec ?? null };
  });

export const setActiveVersion = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z.object({ projectId: z.string().uuid(), versionId: z.string().uuid() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc(
      "ai_builder_set_active_version" as never,
      {
        _user_id: context.userId,
        _project_id: data.projectId,
        _version_id: data.versionId,
      } as never,
    );
    if (error) throw new Error("Versão não pertence a este projeto.");
    return { ok: true };
  });

export const chatBuilder = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        projectId: z.string().uuid(),
        message: z.string().trim().min(2),
        uiLanguage: z.enum(["pt-BR", "en-US", "es-ES"]).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const userId = context.userId;

    const { data: project } = await supabaseAdmin
      .from("ai_builder_projects")
      .select("id,name,current_version_id,category")
      .eq("id", data.projectId)
      .eq("user_id", userId)
      .maybeSingle();
    if (!project) throw new Error("Projeto não encontrado");
    const SYSTEM_CATS = ["ecommerce", "saas", "dashboard", "marketplace", "internal"];
    if (project.category && SYSTEM_CATS.includes(project.category)) {
      throw new Error("BLOCKED_PAGE_FIRST: este projeto é SYSTEM-FIRST. Use o pipeline de sistema (generateAndPersistSystem).");
    }
    if (!project.category) {
      throw new Error("CATEGORY_REQUIRED: selecione uma categoria antes de gerar.");
    }


    const { data: currentVersion } = project.current_version_id
      ? await supabaseAdmin
          .from("ai_builder_versions")
          .select("html,version_number")
          .eq("id", project.current_version_id)
          .maybeSingle()
      : { data: null };

    const hasVersion = !!currentVersion;
    const { data: previousMessages } = await supabaseAdmin
      .from("ai_builder_messages")
      .select("role,content")
      .eq("project_id", data.projectId)
      .order("created_at", { ascending: true });
    const intent = classifyIntent(data.message, hasVersion);

    // NEXORA — INTELLIGENT PROJECT & SITE ARCHITECTURE RESOLVER
    // Na criação (sem versão), resolve identidade + tipo de experiência + plano de páginas.
    if (!hasVersion) {
      try {
        const { resolveProjectArchitecture, isGenericProjectName } =
          await import("./architecture-resolver.server");
        const plan = resolveProjectArchitecture(data.message, { currentName: project.name });
        await supabaseAdmin
          .from("ai_builder_projects")
          .update({
            ...(isGenericProjectName(project.name) ? { name: plan.project_name } : {}),
            source_prompt: data.message,
            experience_type: plan.experience_type,
            primary_goal: plan.primary_goal,
            conversion_goal: plan.conversion_goal,
            architecture_plan: plan as unknown as Record<string, unknown>,
            architecture_version: plan.architecture_version,
          } as never)
          .eq("id", data.projectId)
          .eq("user_id", userId);
      } catch (e) {
        console.warn("[ai-builder][architecture-resolver] falhou", (e as Error).message);
      }
    }

    const cost = COST[intent];
    const { data: adminRole } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    const hasUnlimitedCredits =
      adminRole?.role === "admin" ||
      String(context.claims.email ?? "").toLowerCase() === "raphaeldiniz471@gmail.com";
    // Nexora — checa saldo real antes de reservar (somente para log; a fonte de verdade é a RPC).
    await supabaseAdmin.rpc("nexora_ensure_daily" as never, { _user_id: userId } as never);
    const { data: creditRow } = await supabaseAdmin
      .from("nexora_credits")
      .select("daily_balance,bonus_balance")
      .eq("user_id", userId)
      .maybeSingle();
    const dailyBalance = Number(creditRow?.daily_balance ?? 0);
    const bonusBalance = Number(creditRow?.bonus_balance ?? 0);
    const totalBalance = dailyBalance + bonusBalance;
    console.log("[ai-builder][credits]", {
      userId,
      intent,
      cost,
      dailyBalance,
      bonusBalance,
      totalBalance,
      hasUnlimitedCredits,
      sufficient: hasUnlimitedCredits || totalBalance >= cost,
    });

    const { error: rateError } = await supabaseAdmin.rpc(
      "ai_builder_check_rate_limit" as never,
      { _user_id: userId, _max_requests: 5, _window_seconds: 60 } as never,
    );
    if (rateError) throw new Error("Muitas solicitações. Aguarde um minuto e tente novamente.");

    if (!hasUnlimitedCredits && totalBalance < cost) {
      console.warn("[ai-builder][credits] insuficiente", { userId, cost, totalBalance });
      return {
        ok: false as const,
        code: "NO_CREDITS",
        message: `Saldo Nexora insuficiente. Você tem ${totalBalance} crédito(s) e esta ação custa ${cost}.`,
        cost,
        intent,
        versionId: null,
      };
    }

    const { error: reserveError } = hasUnlimitedCredits
      ? { error: null }
      : await supabaseAdmin.rpc(
          "ai_builder_reserve_credits" as never,
          {
            _user_id: userId,
            _amount: cost,
            _project_id: data.projectId,
            _description: `AI Builder · ${INTENT_LABEL[intent]}`,
          } as never,
        );
    if (reserveError) {
      console.error("[ai-builder][credits] reserve failed", {
        userId,
        cost,
        totalBalance,
        error: reserveError.message,
      });
      return {
        ok: false as const,
        code: "NO_CREDITS",
        message: "Você ficou sem Créditos Nexora.",
        cost,
        intent,
        versionId: null,
      };
    }

    // Save user msg
    await supabaseAdmin.from("ai_builder_messages").insert({
      project_id: data.projectId,
      user_id: userId,
      role: "user",
      content: data.message,
    });

    // Build prompt
    const contextHtml = currentVersion?.html
      ? `\n\nPROJETO ATUAL COMPLETO (fonte de verdade; evolua sem remover funcionalidades não solicitadas):\n<!--CURRENT_START-->\n${currentVersion.html.slice(0, 220000)}\n<!--CURRENT_END-->`
      : "\n\n(Não há versão anterior — planeje a arquitetura e crie o projeto do zero.)";

    let visualContext = "";
    let availableImages: string[] = [];
    const needsImages =
      (!hasVersion &&
        !/(dashboard|crm|erp|sistema administrativo|painel interno|backoffice)/i.test(
          data.message,
        )) ||
      /(imagem|foto|visual|hero|galeria|cat[áa]logo|produto)/i.test(data.message);
    if (needsImages) {
      try {
        const { searchAndStoreSiteImages } = await import("./site-image-search.server");
        const searchedImages = await searchAndStoreSiteImages(
          buildImageSearchQueries(data.message),
          undefined,
          data.projectId,
          supabaseAdmin,
          10,
        );
        availableImages = searchedImages;
        if (searchedImages.length < 4) {
          throw new Error("A pesquisa não retornou fotos relevantes suficientes.");
        }
        visualContext = `\n\nFOTOS REAIS PESQUISADAS PARA ESTE NICHO E SALVAS NO PROJETO:\n${searchedImages
          .map(
            (url, index) =>
              `${["Hero principal", "Ambiente", "Serviço em ação", "Público-alvo", "Produto ou detalhe", "Equipe", "Destaque 1", "Destaque 2", "Destaque 3", "Destaque 4"][index] ?? `Destaque ${index}`}: ${url}`,
          )
          .join(
            "\n",
           )}\nUse obrigatoriamente estas URLs nos elementos <img>. Não invente outras URLs e não use placeholders. As imagens devem combinar com o nicho/subnicho descrito no briefing; se o projeto for curso de vendas, use fotos de vendas, dinheiro, gráfico subindo, negócio e alunos aprendendo — nunca moda; se for culinária, use cozinha, chef, preparo e alimentos.`;
      } catch (error) {
        console.error("[ai-builder] visual research/generation failed", error);
      }
    }

    const sessionContext = (previousMessages ?? [])
      .map((message) => `${message.role === "user" ? "Usuário" : "Nexora"}: ${message.content}`)
      .join("\n\n");

    const { data: memoryRow } = await supabaseAdmin
      .from("ai_builder_memory")
      .select("preferences")
      .eq("user_id", userId)
      .maybeSingle();
    const memory = (memoryRow?.preferences ?? {}) as { history?: string[] };
    const memoryContext = memory.history?.length
      ? `\n\nMEMÓRIA PERSISTENTE DO CLIENTE (projetos anteriores — use como referência de estilo, tom e padrões recorrentes; não copie literalmente):\n- ${memory.history.slice(-5).join("\n- ")}`
      : "";

    let libraryContext = "";
    if (!hasVersion) {
      try {
        const { data: libRows } = await supabaseAdmin
          .from("nexora_design_components")
          .select("name,category,niche,description,html,animation_class,ranking_score")
          .eq("status", "active")
          .in("category", ["hero", "benefits", "pricing", "faq", "footer", "navbar"])
          .order("ranking_score", { ascending: false })
          .limit(12);
        if (libRows && libRows.length > 0) {
          libraryContext = `\n\nNEXORA DESIGN LIBRARY — componentes premium validados (use como referência de estrutura, espaçamento e padrões de UX; adapte cores e copy à identidade do projeto):\n${libRows
            .map(
              (r) =>
                `- [${r.category}/${r.niche ?? "generic"}] ${r.name} (nota ${Number(r.ranking_score).toFixed(1)}): ${r.description ?? ""}`,
            )
            .join("\n")}`;
        }
      } catch (e) {
        console.error("[ai-builder] design library lookup failed", e);
      }
    }

    let userPrompt = `CONTEXTO COMPLETO DA SESSÃO (não repita perguntas já respondidas):
${sessionContext}

Pedido atual do usuário: ${data.message}

Se existir o bloco "═══ BRIEFING DO CLIENTE ═══", trate cada resposta como requisito obrigatório e fonte canônica. Cada linha deve virar conteúdo, seção, estilo, interação ou dado real no HTML. Nome, cores, estilo, público, objetivo, funcionalidades, áreas, produtos, preços, depoimentos, contatos e escolhas negativas devem aparecer de forma condizente na estrutura, copy, visual e interações. PROIBIDO ignorar, substituir por genéricos ou inventar outro projeto.

Use todos os dados fornecidos pelo usuário no site final, inclusive telefone, e-mail, endereço, WhatsApp, Instagram, números, nomes e demais informações comerciais. Não omita esses dados do HTML final.${memoryContext}${libraryContext}${visualContext}${contextHtml}`;
    // ── AI DESIGN GENERATION ENGINE V1 ───────────────────────────────────
    // O prompt é a fonte de verdade: intenção → direção criativa → arquitetura
    // da experiência → composição. Nicho NÃO é template.
    const { buildVisualGenerationPlan, auditPromptFidelity, mergeReports } = await import("@/lib/visual-intent");
    const { loadPriorFingerprints, saveVisualPlan } = await import("@/lib/visual-intent/visual-intent-store.server");
    // DIVERSIDADE POR PROMPT: a seed deriva da assinatura semântica do pedido inteiro,
    // então dois projetos do MESMO nicho com prompts diferentes recebem design diferente.
    const promptSignature = (() => {
      const words = `${data.message}\n${sessionContext}`
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 2);
      let h = 2166136261;
      for (const w of words) { for (let i = 0; i < w.length; i++) { h ^= w.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= 0x9e37; }
      return (Math.abs(h) >>> 0).toString(36) + ":" + words.length;
    })();
    const visualSeed = `${data.projectId}:${project.name}:${promptSignature}:${data.message.slice(0, 160)}`;
    // ESCOPO GLOBAL: comparamos com o histórico do usuário E com o histórico
    // recente do mesmo nicho de todos os usuários — repetição entre projetos de
    // pessoas diferentes também é repetição.
    const priorFingerprints = await loadPriorFingerprints({
      userId,
      niche: detectNicheLocal(`${data.message}\n${project.name}`),
      userLimit: 14,
      globalLimit: 60,
    });
    const visualPlan = buildVisualGenerationPlan({
      prompt: data.message,
      context: sessionContext,
      seed: visualSeed,
      priorFingerprints,
    });
    console.log("[ai-builder][visual-intent]", {
      projectId: data.projectId,
      opening: visualPlan.architecture.opening,
      composition: visualPlan.direction.composition,
      sections: visualPlan.architecture.sectionCount,
      specificity: Number(visualPlan.interpretation.specificity.toFixed(2)),
      fingerprint: visualPlan.fingerprint.hash,
      recomposed: visualPlan.recomposed,
    });
    // ── PROMPT INTELLIGENCE LAYER V40 ───────────────────────────────────
    // Interpreta o pedido ANTES da composição: identidade, fatos, intenção,
    // preferências, restrições, inferências e ausências ficam separados.
    // Fica ACIMA do V39 (anti-repetição), sem substituí-lo.
    const { interpretUserPrompt, buildSemanticDirective } = await import("@/lib/prompt-intelligence");
    const rawSemanticContext = interpretUserPrompt(data.message, sessionContext);
    // ── V40.1 — SEMANTIC CONTEXT SANITIZER ──────────────────────────────
    // Separa INPUT DO USUÁRIO ≠ METADADO INTERNO ≠ CONTEÚDO PUBLICÁVEL.
    const { sanitizeSemanticContext, buildSanitizedDirective } = await import("@/lib/semantic-sanitizer");
    const { clean: cleanContext, context: semanticContext } = sanitizeSemanticContext(rawSemanticContext);
    console.log("[ai-builder][prompt-intelligence-v40]", {
      projectId: data.projectId,
      brand: semanticContext.brand.value,
      brandRejected: Boolean(rawSemanticContext.brand.value) && !semanticContext.brand.value,
      business: cleanContext.businessType,
      desiredFeeling: cleanContext.desiredFeeling,
      businessGoal: cleanContext.businessGoal,
      blocked: cleanContext.blocked.length,
      kinds: semanticContext.promptKinds,
      testimonials: semanticContext.socialProof.testimonials.length,
      missing: Object.keys(semanticContext.missingInformation).length,
      completeness: Number(semanticContext.completeness.toFixed(2)),
    });
    // ── V40.2 — GENERATION INPUT FIREWALL ───────────────────────────────
    // Barreira arquitetural: depois do contexto limpo, o prompt bruto deixa de
    // ser fonte de copy. O gerador recebe valores tipados + instruções seguras.
    const { buildGenerationInput, buildFirewallDirective, redactRawPromptForGeneration } = await import(
      "@/lib/generation-input-firewall"
    );
    const firewallInput = buildGenerationInput(cleanContext, semanticContext);
    console.log("[ai-builder][input-firewall-v40.2]", {
      projectId: data.projectId,
      brand: firewallInput.brand?.canonicalName ?? null,
      allowed: firewallInput.allowed.length,
      instructions: firewallInput.instructions.length,
      forbiddenLiterals: firewallInput.forbiddenLiterals.length,
    });
    // ── PROVENANCE VALIDATION ───────────────────────────────────────────
    // Todo fato usado na geração tem origem rastreável. sessionContext e
    // briefing entram pela MESMA cadeia (classificação → sanitização →
    // proveniência → firewall), nunca como segunda entrada crua.
    const { buildProvenanceLedger, localRecompose, evaluateGenerationIntegrity } = await import(
      "@/lib/generation-integrity"
    );
    const provenanceLedger = buildProvenanceLedger({
      clean: cleanContext,
      ctx: semanticContext,
      firewall: firewallInput,
      sessionContext,
    });
    const compositionDirective = `${buildSemanticDirective(semanticContext)}${buildSanitizedDirective(cleanContext)}${buildFirewallDirective(firewallInput)}${visualPlan.directive}`;
    // O pedido bruto permanece apenas para log/auditoria; a geração recebe a
    // versão redigida (sem frases operacionais) + os valores autorizados.
    const safeRequestBlock = (() => {
      const residual = redactRawPromptForGeneration(data.message);
      return residual
        ? `Contexto factual do pedido (compreender e DERIVAR — nunca copiar literalmente): ${residual}`
        : "Contexto factual do pedido: use exclusivamente os valores autorizados do bloco V40.2.";
    })();
    userPrompt = userPrompt.replace(`Pedido atual do usuário: ${data.message}`, safeRequestBlock);
    // O histórico da sessão também é contexto, nunca copy: passa pela mesma redação.
    if (sessionContext) {
      const safeSession = sessionContext
        .split("\n\n")
        .map((line) => redactRawPromptForGeneration(line))
        .filter(Boolean)
        .join("\n");
      userPrompt = userPrompt.replace(
        sessionContext,
        safeSession || "(sem contexto adicional publicável)",
      );
    }
    // COERÊNCIA DE NICHO: o site fala a língua do mercado detectado, sem copiar o pedido.
    const generationNiche = detectNicheLocal(`${data.message}\n${project.name}`);
    const nicheCoherenceDirective = `\n\nCOERÊNCIA DE NICHO (obrigatória): o negócio é do segmento "${cleanContext.businessType || generationNiche}". Toda a copy, nomes de seções, serviços, CTAs, imagens e vocabulário devem pertencer a esse segmento — nada de termos de outro mercado, nada de texto genérico de builder. NUNCA exiba o pedido do usuário, instruções, briefing, rótulos internos ou metaconteúdo como texto do site: o visitante só vê conteúdo do negócio.`;

    const LANG_LABEL: Record<string, string> = {
      "pt-BR": "português do Brasil",
      "en-US": "inglês (en-US)",
      "es-ES": "espanhol (es-ES)",
    };
    const outputLang = LANG_LABEL[data.uiLanguage ?? "pt-BR"] ?? LANG_LABEL["pt-BR"];
    const langDirective = `\n\nIDIOMA OBRIGATÓRIO DO SITE: escreva 100% do conteúdo visível (títulos, textos, botões, menus, formulários, depoimentos, FAQ, rodapé, meta tags e atributos alt) em ${outputLang}. Nenhuma palavra em outro idioma, exceto nomes próprios de marca.`;
    const strictUserPrompt = `${userPrompt}\n\nEDIÇÃO DIRETA: se o usuário pediu para mudar algo no projeto atual, identifique exatamente o alvo pedido e aplique literalmente, sem trocar o nicho, sem ignorar depoimentos/cores/textos e sem substituir o projeto inteiro quando uma edição pontual resolver.\n\nLINKS DE PRODUTO OBRIGATÓRIOS: qualquer URL http(s) informada pelo usuário (no briefing em "productList", nas mensagens do chat, em linhas com "link:" ou "url:") DEVE virar o href real do botão de compra/CTA do produto correspondente. Nunca use href="#", "#contato", "mailto:" ou href vazio quando existir link do produto. Cada card/produto usa exatamente o link que veio para ele. Botões de CTA principais (Comprar, Assinar, Quero agora, Garantir, Comprar agora) devem apontar para o link do produto do usuário quando fornecido, abrindo em nova aba com target="_blank" rel="noopener".${langDirective}${compositionDirective}${colorIntentDirective(`${data.message}\n${sessionContext}`)}${nicheCoherenceDirective}`;

    const refund = async (reason: string) => {
      if (hasUnlimitedCredits) return;
      await supabaseAdmin.rpc(
        "ai_builder_refund_credits" as never,
        {
          _user_id: userId,
          _amount: cost,
          _project_id: data.projectId,
          _description: reason,
        } as never,
      );
    };

    // Nexora AI Gateway — infra própria (OpenAI/Claude), zero dependência do Lovable.
    const { aiGateway } = await import("@/lib/ai/gateway.server");
    const taskType =
      intent === "premium" || intent === "full"
        ? "complex"
        : intent === "big" || intent === "medium"
          ? "medium"
          : "simple";

    let raw = "";
    let qualityStatus: "passed" | "fallback" | "failed" = "passed";
    let qualityMeta: { score?: number; attempts?: number; issues?: Array<{ code: string; message: string; weight: number }>; durationMs?: number; reason?: string } = {};

    // Contexto estrutural do site (contrato + reparo semântico). Nunca reduz arquitetura.
    const siteCtx: SiteContext = {
      // V40: nome próprio identificado pela camada semântica tem soberania.
      brand: semanticContext.brand.value ?? inferFallbackBrand(data.message, project.name),
      niche: detectNicheLocal(`${data.message}\n${project.name}`),
      businessType: detectNicheLocal(data.message),
      pageType: "home",
      images: availableImages ?? [],
      palette: (lockedPalette(data.message) as SiteContext["palette"]) ?? NEUTRAL_PALETTE,
      font: "Inter",
      userTestimonials: extractLockedTestimonials(data.message),
      prompt: `${data.message}\n${sessionContext}`,
      seed: visualSeed,
    };
    const siteContract = contractForPage({ slug: "home" });
    try {
      const gate = await runWithQualityGate<string>({
        flow: "projects",
        userId,
        projectId: data.projectId,
        minScore: 70,
        maxAttempts: 2,
        meta: { intent, taskType },
        semantic: {
          brain: "project-creator",
          objective: (data.message ?? "").slice(0, 800),
          serialize: (t) => {
            const s = String(t ?? "");
            // Amostra: primeiro texto visível + comprimento para o brain avaliar clareza/profundidade.
            const stripped = s.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
            return `htmlLen=${s.length}\ntextSample="""${stripped.slice(0, 3000)}"""`;
          },
        },
        generate: async (attempt, previous) => {
          const semDir = previous?.semantic ? "\n\n" + buildSemanticRetryDirective(previous.semantic) : "";
          const reinforcement = previous
            ? `\n\nGERAÇÃO ANTERIOR REPROVADA (score ${previous.report.score}). Corrija: ${previous.report.issues.map((i) => i.message).join("; ")}. Refaça mantendo briefing e dados do usuário.${semDir}`
            : "";
          const result = await aiGateway.generate({
            userId,
            taskType,
            ruleCategory: "brain:projects",
            brainName: "project_creator",
            flow: "project_generation",
            projectId: data.projectId,
            useMemory: true,
            costCredits: attempt === 1 ? cost : 0,
            request: {
              messages: [
                { role: "system", content: SYSTEM_PROMPT },
                { role: "user", content: strictUserPrompt + reinforcement },
              ],
            },
          });
          console.log("[ai-builder][ai] ok", {
            provider: result.provider,
            model: result.model,
            attempts: result.attempts,
            latencyMs: result.latencyMs,
          });
          return result.text ?? "";
        },
        evaluate: (text) => {
          const { html } = extractHtml(text);
          // Técnico + FIDELIDADE AO PROMPT: se a entrega trair a intenção lida,
          // o gate reprova e a geração é refeita automaticamente.
          return mergeReports(evaluateProjectHtml(html || ""), auditPromptFidelity(html || "", visualPlan));
        },


      });
      raw = gate.output;
      qualityStatus = "passed";
      qualityMeta = { score: gate.report.score, attempts: gate.attempts, durationMs: gate.durationMs };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (error instanceof QualityGateFailure) {
        // Quality Gate reprovou após maxAttempts.
        // NÃO destruímos a geração: tentamos AUTO-REPAIR estrutural da melhor
        // tentativa (mantendo conteúdo real do briefing) e só reconstruímos por
        // completo quando não há HTML aproveitável.
        const salvage = extractHtml(String(error.lastOutput ?? "")).html;
        if (salvage && analyzeSiteHtml(salvage).sectionCount >= 3) {
          const actual = analyzeSiteHtml(salvage);
          raw = repairSiteStructure(salvage, siteCtx, siteContract, actual.kinds).html;
        } else {
          raw = buildSemanticSiteHtml(siteCtx, siteContract);
        }
        qualityStatus = "fallback";
        qualityMeta = {
          score: error.report.score,
          attempts: error.attempts,
          issues: error.report.issues,
          durationMs: error.durationMs,
          reason: "quality_gate_failed",
        };
        // Log específico do fallback (o log de reprovação já foi gravado pelo gate).
        try {
          await supabaseAdmin.from("nexora_quality_logs").insert({
            user_id: userId,
            flow: "projects",
            project_id: data.projectId,
            score: error.report.score,
            passed: false,
            attempts: error.attempts,
            duration_ms: error.durationMs,
            issues: error.report.issues as never,
            quality_status: "fallback",
            meta: { intent, taskType, qualityStatus: "fallback" } as never,
          });
        } catch (e) {
          console.warn("[ai-builder][fallback][log] falhou", (e as Error)?.message);
        }
        console.warn("[ai-builder][fallback-local] Quality Gate reprovou; usando builder local", {
          userId,
          projectId: data.projectId,
          score: error.report.score,
          attempts: error.attempts,
        });
      } else {
        console.error("[ai-builder][ai] failed", msg);
        if (/RATE_LIMIT/i.test(msg)) {
          await refund("Estorno · limite temporário da IA Nexora");
          throw new Error("Limite de IA atingido, tente em instantes.");
        }
        raw = buildSemanticSiteHtml(siteCtx, siteContract);
        qualityStatus = "fallback";
        qualityMeta = { reason: "provider_error", durationMs: 0 };
        console.warn(
          "[ai-builder][fallback-local] provedores próprios indisponíveis; versão local gerada",
          {
            userId,
            projectId: data.projectId,
            intent,
            providerError: msg.slice(0, 220),
          },
        );
      }
    }


    const { html: generatedHtml, rest } = extractHtml(raw);
    let html = generatedHtml;
    if (!html) {
      await refund("Estorno · resposta da IA sem site válido");
      throw new Error("A IA não retornou um site válido. Seus créditos foram estornados.");
    }

    // ── V41 — GENERATION FIDELITY GATE ───────────────────────────────────
    // generated ≠ approved. O site é auditado contra o CONTEXTO SEMÂNTICO V40
    // (identidade, fatos, seções, intenção, copy, metadata, restrições).
    // FAIL → recompose inteligente (máx. 3) → safe fallback (remover, nunca inventar).
    const {
      auditGenerationFidelity,
      fidelityRecomposeDirective,
      applySafeFallback,
      MAX_FIDELITY_RECOMPOSES,
    } = await import("@/lib/generation-fidelity");
    let fidelityReport = auditGenerationFidelity({
      html,
      ctx: semanticContext,
      clean: cleanContext,
      firewall: firewallInput,
      ledger: provenanceLedger,
      plannedSections: visualPlan.architecture.sectionCount,
      visualLanguage: visualPlan.direction.visualLanguage,
    });
    let fidelityRecomposes = 0;
    let fidelitySafeFallback: string[] = [];
    // LOCAL RECOMPOSE: se apenas unidades isoladas estão contaminadas,
    // corrigimos só elas — sem regenerar o site inteiro.
    let localFixes: string[] = [];
    if (!fidelityReport.passed) {
      const local = localRecompose(
        html,
        fidelityReport.violations.filter((v) => v.severity === "CRITICAL" || v.severity === "HIGH"),
      );
      if (local.fixes.length) {
        const localReport = auditGenerationFidelity({
          html: local.html,
          ctx: semanticContext,
          clean: cleanContext,
          firewall: firewallInput,
          ledger: provenanceLedger,
          plannedSections: visualPlan.architecture.sectionCount,
          visualLanguage: visualPlan.direction.visualLanguage,
        });
        if (localReport.scores.overall >= fidelityReport.scores.overall) {
          html = local.html;
          fidelityReport = localReport;
          localFixes = local.fixes.map((f) => `${f.code}:${f.action}`);
        }
      }
    }
    while (!fidelityReport.passed && fidelityRecomposes < MAX_FIDELITY_RECOMPOSES) {
      fidelityRecomposes += 1;
      try {
        const fix = await aiGateway.generate({
          userId,
          taskType,
          ruleCategory: "brain:projects",
          brainName: "project_creator",
          flow: "project_fidelity_recompose",
          projectId: data.projectId,
          useMemory: false,
          costCredits: 0,
          request: {
            messages: [
              { role: "system", content: SYSTEM_PROMPT },
              {
                role: "user",
                content: `${strictUserPrompt}${fidelityRecomposeDirective(fidelityReport, fidelityRecomposes)}\n\nHTML ATUAL (corrija preservando o que está válido):\n${html.slice(0, 60000)}`,
              },
            ],
          },
        });
        const next = extractHtml(fix.text ?? "").html;
        if (!next) break;
        const nextReport = auditGenerationFidelity({
          html: next,
          ctx: semanticContext,
          clean: cleanContext,
          firewall: firewallInput,
          ledger: provenanceLedger,
          plannedSections: visualPlan.architecture.sectionCount,
          visualLanguage: visualPlan.direction.visualLanguage,
        });
        // Só aceita a recomposição se ela melhorou de fato.
        if (nextReport.scores.overall >= fidelityReport.scores.overall) {
          html = next;
          fidelityReport = nextReport;
        }
      } catch (e) {
        console.warn("[ai-builder][v41][recompose] falhou", (e as Error)?.message);
        break;
      }
    }
    if (!fidelityReport.passed) {
      // Safe fallback: site menor e fiel > site maior com informação inventada.
      const safe = applySafeFallback(html, semanticContext, fidelityReport);
      html = safe.html;
      fidelitySafeFallback = safe.removed;
      fidelityReport = auditGenerationFidelity({
        html,
        ctx: semanticContext,
        clean: cleanContext,
        firewall: firewallInput,
        ledger: provenanceLedger,
        plannedSections: visualPlan.architecture.sectionCount,
        visualLanguage: visualPlan.direction.visualLanguage,
      });
    }
    // ── FINAL SECURITY / INTEGRITY GATE ─────────────────────────────────
    const integrity = evaluateGenerationIntegrity({
      html,
      report: fidelityReport,
      ledger: provenanceLedger,
      rawPrompt: data.message,
      exhausted: fidelityRecomposes >= MAX_FIDELITY_RECOMPOSES,
    });
    console.log("[ai-builder][generation-integrity]", {
      projectId: data.projectId,
      verdict: integrity.verdict,
      overallIntegrityScore: integrity.scores.overallIntegrityScore,
      rawPromptUsageInGeneration: integrity.rawPromptUsageInGeneration,
      checklist: integrity.checklist,
      localFixes,
    });
    // ── PROMPT LEAKAGE FIREWALL (GLOBAL · UNIVERSAL) ────────────────────
    // Última barreira ANTES da persistência: nenhuma instrução SYSTEM/BUILDER
    // ou metaconteúdo pode virar conteúdo visível, em qualquer nicho/idioma.
    const { runPromptLeakageFirewall, buildInternalCorpus } = await import("@/lib/prompt-leakage-firewall");
    const leakageCorpus = buildInternalCorpus(
      SYSTEM_PROMPT,
      compositionDirective,
      strictUserPrompt,
      sessionContext,
      data.message,
    );
    const plf = runPromptLeakageFirewall(html, {
      projectId: data.projectId,
      pageId: "home",
      internalInstructions: leakageCorpus,
      rawPrompt: data.message,
      allowedLiterals: [
        ...(cleanContext.services ?? []),
        ...(cleanContext.products ?? []),
        ...(cleanContext.differentials ?? []),
        ...semanticContext.socialProof.testimonials.map((t) => t.content),
      ],
    });
    html = plf.html;
    const leakageReport = {
      passed: plf.report.passed,
      analyzed: plf.report.fragmentsAnalyzed,
      leaks: plf.report.findings.filter((f) => f.classification === "leak").length,
      removed: plf.report.findings.filter((f) => f.action === "removed").length,
      regenerated: plf.report.findings.filter((f) => f.action === "regenerated").length,
      durationMs: plf.report.durationMs,
    };
    console.log("[ai-builder][prompt-leakage-firewall]", { projectId: data.projectId, ...leakageReport });
    console.log("[ai-builder][generation-fidelity-v41]", {
      projectId: data.projectId,
      passed: fidelityReport.passed,
      overall: fidelityReport.scores.overall,
      worst: fidelityReport.worst,
      recomposes: fidelityRecomposes,
      safeFallback: fidelitySafeFallback,
      violations: fidelityReport.violations.map((v) => v.code),
    });

    const assistantMsg =
      rest ||
      (hasVersion
        ? "Projeto evoluído como uma nova versão, preservando a base anterior."
        : "Projeto planejado e construído com arquitetura, experiência e funcionalidades adaptadas ao seu objetivo.");

    let newVersionId: string | null = null;
    let structuralReport: {
      ok: boolean;
      planned: number;
      minSections: number;
      rendered: number;
      repaired: string[];
      missing: string[];
      losses: string[];
      stages: StageMetrics[];
    } | null = null;
    let publishBlocked = false;
    if (html) {
      // Determine plan to inject badge
      const { data: prof } = await supabaseAdmin
        .from("profiles")
        .select("plan")
        .eq("id", userId)
        .maybeSingle();
      const repairedHtml = applyProductLinkToCtas(enforceLockedPaletteHtml(injectBriefingTestimonials(repairSiteHtmlImages(sanitizeSiteHtmlImages(html, availableImages, data.message), availableImages, data.message), data.message), data.message), data.message);

      // ── RECONCILIAÇÃO ESTRUTURAL (COMPOSED → NORMALIZED → PERSISTED) ──────
      // A estrutura real é medida no HTML, não declarada pela IA.
      const metrics = (stage: string, h: string): StageMetrics => {
        const a = analyzeSiteHtml(h);
        return {
          stage,
          pages: 1,
          sections: a.sectionCount,
          components: a.sections.reduce((s, x) => s + x.cards, 0),
          contentBlocks: a.sections.filter((s) => s.textLength > 40).length,
          images: a.images,
          testimonials: a.testimonials,
          ctas: a.ctas,
        };
      };
      const composed = metrics("COMPOSED", html);
      const normalized = metrics("NORMALIZED", repairedHtml);

      // AUTO-REPAIR: reinsere apenas os papéis narrativos ausentes do contrato.
      let structuredHtml = repairedHtml;
      let repairedRoles: string[] = [];
      let compliance = evaluateContractCompliance(siteContract, analyzeSiteHtml(structuredHtml));
      if (!compliance.ok) {
        const fix = repairSiteStructure(structuredHtml, siteCtx, siteContract, analyzeSiteHtml(structuredHtml).kinds);
        structuredHtml = fix.html;
        repairedRoles = fix.repaired;
        compliance = evaluateContractCompliance(siteContract, analyzeSiteHtml(structuredHtml));
      }
      const persisted = metrics("PERSISTED", structuredHtml);
      const reconciliation = reconcileStages([composed, normalized, persisted]);

      if (!compliance.ok || !reconciliation.ok) {
        console.warn("[ai-builder][structural] desvio estrutural detectado", {
          projectId: data.projectId,
          missing: compliance.missingKinds,
          sections: compliance.actual,
          min: compliance.minSections,
          losses: reconciliation.losses.map((l) => l.reason),
        });
      }
      structuralReport = {
        ok: compliance.ok && reconciliation.ok,
        planned: siteContract.plannedKinds.length,
        minSections: compliance.minSections,
        rendered: compliance.actual,
        repaired: repairedRoles,
        missing: compliance.missingKinds,
        losses: reconciliation.losses.map((l) => l.reason),
        stages: reconciliation.stages,
      };
      // Perda estrutural não reparável bloqueia publicação (nunca é silenciosa).
      // Estrutura E fidelidade (V41): generated + fidelity_pass = approved.
      publishBlocked =
        !structuralReport.ok || !fidelityReport.passed || !integrity.approved || !leakageReport.passed;

      if (publishBlocked) qualityStatus = qualityStatus === "passed" ? "fallback" : qualityStatus;

      const finalHtml =
        (prof as { plan?: string } | null)?.plan === "pro"
          ? structuredHtml
          : injectBadge(structuredHtml);

      const { data: versionId, error: vErr } = await supabaseAdmin.rpc(
        "ai_builder_create_version" as never,
        {
          _user_id: userId,
          _project_id: data.projectId,
          _html: finalHtml,
          _prompt: data.message,
        } as never,
      );
      if (vErr) {
        await refund("Estorno · falha ao salvar versão");
        throw new Error(vErr.message);
      }
      newVersionId = versionId as string;

      // TRACEABILIDADE PROMPT → DESIGN + memória anti-repetição.
      // A assinatura persistida inclui os SINAIS DE COPY do HTML entregue,
      // então a próxima geração detecta repetição de texto, não só de layout.
      const { withSemanticTokens } = await import("@/lib/visual-intent/semantic-fingerprint");
      await saveVisualPlan({
        userId,
        projectId: data.projectId,
        versionId: newVersionId,
        plan: { ...visualPlan, fingerprint: withSemanticTokens(visualPlan.fingerprint, finalHtml) },
        fidelityScore: auditPromptFidelity(finalHtml, visualPlan).score,
      });


      const nextHistory = [...(memory.history ?? []), data.message.slice(0, 200)].slice(-10);
      await supabaseAdmin.from("ai_builder_memory").upsert(
        {
          user_id: userId,
          preferences: { ...memory, history: nextHistory },
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      );
    }

    const chargedCost = newVersionId && !hasUnlimitedCredits ? cost : 0;

    await supabaseAdmin.from("ai_builder_messages").insert({
      project_id: data.projectId,
      user_id: userId,
      role: "assistant",
      content: assistantMsg,
    });

    return {
      ok: true as const,
      versionId: newVersionId,
      message: assistantMsg,
      cost: chargedCost,
      intent,
      qualityStatus,
      quality: qualityMeta,
      structural: structuralReport,
      integrity: {
        verdict: integrity.verdict,
        approved: integrity.approved,
        scores: integrity.scores,
        checklist: integrity.checklist,
        rawPromptUsageInGeneration: integrity.rawPromptUsageInGeneration,
        localFixes,
      },
      fidelity: {
        version: "V41" as const,
        passed: fidelityReport.passed,
        score: fidelityReport.scores.overall,
        scores: fidelityReport.scores,
        worst: fidelityReport.worst,
        recomposes: fidelityRecomposes,
        safeFallback: fidelitySafeFallback,
        violations: fidelityReport.violations.map((v) => ({ code: v.code, severity: v.severity, message: v.message })),
      },
      leakage: leakageReport,
      publishBlocked,

    };
  });

export const runP6EvolutionBenchmark = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .handler(async (args) => {
    const { runP6EvolutionBenchmark: internal } = await import("./p6-evolution-benchmark.functions");
    return internal(args as any);
  });
