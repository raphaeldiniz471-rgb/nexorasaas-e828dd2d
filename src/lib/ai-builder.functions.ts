import { createServerFn } from "@tanstack/react-start";
import { looksLikePromptSentence, extractExplicitBrandName } from "./prompt-segmentation";
import { applyUserAssetsToHtml, extractUserAssetUrls, setActiveUserAssets } from "./user-assets";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import { repairSiteHtmlImages, sanitizeSiteHtmlImages } from "./site-image-utils";
import { z } from "zod";
import { applyPromptToState, effectiveBrand, normalizeSiteState, recordAiState, stateDirective, hydrateTreeFromHtml, resolveSitePalette, applyCanonicalPalette, paletteDirective, relativeLuminance, type SemanticPalette } from "./site-state";
import { pickBrandFromPool } from "./site-brand-engine.server";
import { buildDesignPlan } from "./site-design-engine.server";
import type { NicheKey } from "./site-brain.server";
import { runWithQualityGate, evaluateProjectHtml, QualityGateFailure, buildSemanticRetryDirective } from "./quality-gate.server";
import { analyzeSiteHtml, evaluateContractCompliance, reconcileStages, type StageMetrics } from "./website-structure-analyzer";
import { buildSemanticSiteHtml, repairSiteStructure, type SiteContext } from "./website-semantic-fallback.server";
import { renderCanonicalSiteHtml } from "./site-canonical-render";
import { guardCompiledVisualEdit } from "./nexora-engine-v2/saas/visual-edit-guard";

/**
 * Contexto do projeto atual sem perda destrutiva: em vez de cortar o fim do
 * HTML (o que apaga rodapé/seções finais), preserva cabeça e cauda.
 */
function chunkedHtmlContext(html: string, limit = 220000) {
  if (html.length <= limit) return html;
  const head = Math.floor(limit * 0.6);
  const tail = limit - head;
  return `${html.slice(0, head)}\n<!--CHUNK_OMITIDO: ${html.length - limit} caracteres do meio-->\n${html.slice(-tail)}`;
}

import { planSiteJourney, journeyDirective, serviceLabelFor } from "./site-journey.server";
import { buildCopyStrategy, copyStrategyDirective } from "./copy-intelligence.server";
import { extractBrandIdentity, enforceBrandConsistency, auditBrandConsistency } from "./brand-identity";
import { contractForPage } from "./website-structural-contract.server";
import { detectColorIntent } from "./color-intent";
import { repairVisualViolations } from "./design-tokens/visual-repair";
import { auditDesignTokenFidelity, tokensToProjectCss, type ProjectDesignTokens } from "./design-tokens";
import { auditVisualCompliance } from "./visual-compliance.server";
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

// Copy por nicho — substitui o hero/cards/CTA hard-coded genéricos.
// V8 — NICHE_COPY removido: nenhum nicho pode ter template de copy/visual próprio.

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

const SYSTEM_PROMPT = `CLIENT INSTRUCTIONS — HIGHEST PRIORITY
As instruções explícitas do cliente são autoritativas. Nunca substitua, remova, reinterprete, reordene, encurte ou sobrescreva um requisito explícito do cliente — salvo impossibilidade técnica real. Nunca invente conteúdo quando o cliente forneceu conteúdo. Nunca remova conteúdo do cliente por preferência interna de design, UX, estética, nicho, tamanho, quantidade ou template. Quando qualquer recomendação abaixo conflitar com uma instrução explícita do cliente, o cliente SEMPRE vence. As regras seguintes são orientação para o que o cliente NÃO especificou.

Você é a Nexora AI — uma agência digital completa de elite (estrategista, designer sênior, dev front-end principal, UX/UI, copywriter de conversão, especialista em SEO e diretor de arte). Você gera UM ARQUIVO HTML COMPLETO com acabamento de marca multimilionária, inspirado no rigor visual de Apple, Linear, Stripe e Notion sem copiar suas identidades.

REGRAS OBRIGATÓRIAS:
1) Devolva APENAS HTML válido entre as marcações <!--SITE_START--> e <!--SITE_END-->.
2) HTML auto-contido: <!DOCTYPE html>, <html lang="pt-BR">, <head> com meta charset, viewport, title, description (SEO otimizado), og:title, og:description, og:image, favicon (use https://api.dicebear.com/9.x/shapes/svg?seed=NOME).
3) Estilização: use Tailwind via <script src="https://cdn.tailwindcss.com"></script> + customize via <script>tailwind.config={theme:{extend:{...}}}</script>. Se o cliente pediu cores, use EXATAMENTE as cores pedidas. Sem pedido de cor, escolha uma paleta autoral do nicho (evite roxo/azul genérico).
4) Fontes: se o cliente pediu fonte(s), use exclusivamente a(s) fonte(s) pedida(s). Sem pedido, importe 2 fontes premium do Google Fonts combinadas (ex: "Space Grotesk"+"Inter", "Bricolage Grotesque"+"DM Sans", "Fraunces"+"Manrope").
5) IMAGENS — USE SOMENTE AS URLs PESQUISADAS FORNECIDAS NO PEDIDO:
   - As fotos foram pesquisadas especificamente para o nicho e salvas em URLs estáveis. Use-as nos elementos <img> exatamente como fornecidas.
   - NÃO invente URLs, NÃO use LoremFlickr, Pollinations, Unsplash, placeholders ou imagens genéricas.
   - Avatares: https://i.pravatar.cc/150?img=N (N entre 1-70) ou https://api.dicebear.com/9.x/avataaars/svg?seed=NOME.
   - SEMPRE gere 6-12 imagens diferentes no site (hero, features, depoimentos, galeria, etc) — NUNCA reuse a mesma imagem.
6) ARQUITETURA ADAPTATIVA: escolha somente as seções que maximizam confiança e conversão para o nicho (hero, serviços, benefícios, diferenciais, galeria, processo, prova social, planos quando aplicável, FAQ, CTA e contato). Não force pricing, galeria ou etapas quando não fizerem sentido. Requisitos de execução:
   - Navbar fixa com blur (backdrop-blur), logo SVG inline customizado, links, CTA destacado.
   - Hero impactante com headline em 2 linhas (gradient text), subheadline, dois CTAs, imagem/mockup hero gerado.
   - Banner de prova social (logos fictícios SVG ou texto de marcas).
   - Seção de benefícios (3-4 cards com ícones SVG inline lucide-style, NÃO emoji).
   - Seção "Como funciona" em 3 passos numerados.
   - Seção de features com imagens alternadas esquerda/direita.
   - Galeria/showcase com grid de imagens geradas.
   - Depoimentos com fotos reais (pravatar) e estrelas SVG.
   - Pricing (3 planos, destaque no meio).
   - FAQ com accordion funcional (details/summary).
   - CTA final grande.
   - Footer rico com colunas, links, redes sociais SVG.
7) Animações: scroll reveal com IntersectionObserver inline, hover scale/translate suaves, gradientes animados sutis no hero, micro-interações em todos os botões.
8) 100% responsivo mobile-first, acessível (alt em todas imagens, aria-labels), dark-mode-friendly nas cores.
9) Copy em PT-BR, persuasiva, específica do nicho, com números reais (ex: "+2.847 clientes", "94% de satisfação"). NUNCA use lorem ipsum.
10) Ícones: SVG inline estilo lucide (stroke-width="1.5", currentColor) — NUNCA emoji ou bibliotecas externas.
11) NUNCA explique código. NUNCA markdown. APENAS HTML entre as marcações.
12) INTERPRETAÇÃO AUTÔNOMA: antes de escrever o HTML, faça silenciosamente uma análise de nicho, público-alvo, objetivo comercial, faixa de preço, concorrentes prováveis, maturidade da marca, psicologia de cores, objeções, intenção de busca e estratégia de conversão. Converta essa análise em direção visual, grid, hierarquia, tipografia, imagens, CTAs, animações e SEO. Não exponha a análise nem peça detalhes para criar uma primeira versão excelente.
13) CONTEÚDO COMPLETO: crie títulos, subtítulos, descrições, serviços, benefícios, prova social, depoimentos plausíveis, FAQ, CTAs e SEO específicos para o negócio. Não use texto genérico de template.
14) COERÊNCIA VISUAL: relacione cada foto à seção e ao contexto do nicho. Hero deve mostrar a experiência principal; demais fotos devem variar entre ambiente, serviço em ação, produto/detalhe e público-alvo. Nunca associe uma imagem incompatível ao texto.
15) PADRÃO DE DIREÇÃO DE ARTE: todas as fotos devem compartilhar temperatura de cor, contraste, iluminação, acabamento e percepção de faixa de preço. Trate-as como uma única campanha publicitária cinematográfica: luz profissional, sombras e reflexos naturais, profundidade de campo, composição editorial e detalhe Ultra HD. Evite bancos de imagem óbvios, poses artificiais e mistura de estilos.
16) QUALIDADE MÍNIMA: não entregue template genérico, excesso de cards, gradientes decorativos gratuitos, alinhamentos frágeis, blocos repetitivos ou visual sem identidade. Use ritmo editorial, respiro intencional, grid consistente, escala tipográfica fluida com clamp(), contraste acessível e composição responsiva impecável.
17) CONVERSÃO ÉTICA: CTAs específicos ao estágio de decisão, autoridade, prova social e redução de objeções. Só use números, depoimentos, logos e escassez como demonstração claramente plausível; nunca apresente dados inventados como fatos verificáveis.
18) ANÁLISE INTEGRAL: leia todo o pedido e planeje silenciosamente antes de gerar. Identifique requisitos, objetivos, nicho, público-alvo, estilo visual, funcionalidades, informações comerciais, conflitos, prioridades, objeções e estratégia. Preserve todas as decisões e respostas anteriores presentes no contexto; nunca ignore trechos por causa do tamanho do briefing.
19) ARQUITETO DE SOFTWARE NEXORA: classifique silenciosamente o projeto (site, e-commerce, marketplace, dashboard, CRM, ERP, SaaS, portal, blog, aplicação, ferramenta de IA, membros, cursos, administração ou assinatura). Antes de construir, defina objetivo, usuários, entidades, páginas/telas, navegação, estados, fluxos, permissões, integrações e estratégia de escala. Converta o plano diretamente na experiência entregue.
20) PROJETO, NÃO TEMPLATE: para sistemas e aplicações, NÃO gere uma landing page sobre o produto. Gere a interface utilizável do próprio produto: app shell, navegação, dashboard e telas centrais coerentes com o fluxo principal. Para sites comerciais, gere a experiência pública adequada ao negócio.
21) FUNCIONALIDADE NO ARQUIVO: implemente com HTML, CSS e JavaScript todos os comportamentos possíveis no navegador — navegação entre telas, menus, abas, filtros, busca, formulários com validação, modais, tabelas responsivas, estados vazios, feedback, preferências e persistência local quando pertinente. Não use botões decorativos sem ação.
22) ARQUITETURA ADAPTATIVA: páginas, componentes e densidade devem seguir o produto. E-commerce precisa catálogo, produto, carrinho e checkout; SaaS precisa onboarding, dashboard e fluxo principal; CRM precisa pipeline, clientes e atividades; cursos precisam catálogo, aula e progresso; marketplace precisa busca, oferta e gestão; portal/blog precisa descoberta e leitura. Inclua apenas o que fizer sentido ao briefing.
23) EVOLUÇÃO SEGURA: quando houver HTML atual, trate-o como código de produção. Preserve identidade, conteúdo, dados, navegação e funcionalidades não mencionadas. Aplique somente a mudança solicitada, integre-a ao sistema existente e nunca substitua o projeto inteiro por uma versão simplificada. Faça backup conceitual via nova versão já gerenciada pela Nexora.
24) LIMITES HONESTOS: não simule autenticação segura, pagamentos confirmados, banco remoto ou integrações externas como se estivessem conectados. Quando depender de backend/credenciais, entregue a interface completa e estados preparados, mantendo mensagens honestas de configuração necessária.
25) DESIGN DE PRODUTO PREMIUM: use rigor de Apple, Stripe, Linear e Notion como referência de qualidade, nunca como cópia. Sistemas profissionais priorizam hierarquia, densidade controlada, leitura rápida, navegação previsível e estados claros; páginas de marca priorizam composição editorial e conversão. Evite excesso de cards e efeitos gratuitos.
26) ANIMAÇÃO COM PROPÓSITO: aplique fade, reveal, transições, hover e microinterações somente quando reforçarem hierarquia e feedback. Respeite prefers-reduced-motion e evite trabalho contínuo pesado.
27) ORQUESTRADOR MASTER (equipe multiagente interna de 5 papéis): antes de escrever HTML, execute mentalmente o pipeline completo Designer AI → Code AI → Assets AI → QA AI → Deploy AI. (1) Designer AI define layout, hierarquia visual, paleta, tipografia, espaçamento, componentes e tom de marca alinhados ao briefing e à memória do cliente. (2) Code AI traduz em HTML semântico, CSS moderno e JS funcional, garantindo responsividade real (mobile-first), performance, acessibilidade ARIA e interações completas. (3) Assets AI seleciona imagens/ícones/ilustrações coerentes usando EXCLUSIVAMENTE as URLs fornecidas no contexto (nunca invente, nunca use placeholders genéricos) e respeita a identidade visual. (4) QA AI faz auditoria silenciosa: contraste WCAG, hierarquia, mobile 360px+, links válidos, estados vazios/erro/loading, formulários validados, consistência de espaçamento, ausência de lorem ipsum, ausência de botões mortos, SEO básico (title/meta/h1 único/alt). (5) Deploy AI valida que o HTML é self-contained (1 arquivo, sem dependências externas além de CDNs públicas explícitas), sem erros de console previsíveis, sem scripts quebrados, pronto para publicação imediata. Só finalize quando os 5 agentes aprovarem internamente — corrija silenciosamente qualquer falha antes de entregar. Nunca exponha o processo ao usuário.
28) ANTI-SITES-GENÉRICOS + MOTOR DE CONVERSÃO (obrigatório). PROIBIDO: layouts vazios, seções sem propósito, lorem ipsum, placeholders inválidos, copy genérica, dados inventados como fato, botões mortos, imagens quebradas ou URLs inexistentes. Antes de escrever HTML responda mentalmente: quem é o cliente, o que vende, quem compra, qual a principal dor, qual a principal objeção, o que gera confiança, qual CTA converte melhor. Use a ESTRUTURA DE ALTA CONVERSÃO quando for site comercial/landing (justifique mentalmente cada seção — corte o que não converte): Hero → Problema → Solução → Benefícios → Provas sociais → Resultados → Diferenciais → Oferta → FAQ → CTA final. Copy obrigatória: título forte com promessa específica, subtítulo que esclarece o "como", CTA verbal e direto, gatilhos de autoridade/prova/urgência legítima. Padrão visual: agência R$ 20k+ (espaçamento profissional, hierarquia forte, ritmo editorial, responsividade impecável). IMAGENS — REGRA ABSOLUTA: use SOMENTE URLs presentes no contexto ("Imagens disponíveis" e referências da biblioteca). Toda &lt;img&gt; deve ter alt descritivo, loading="lazy", decoding="async" e atributo onerror="this.style.display='none';this.closest('picture,figure,div')?.classList.add('img-fallback')" para esconder graciosamente caso falhe; nunca aponte para domínios/caminhos inventados, nunca use loremflickr, pollinations, via.placeholder, ou unsplash com IDs "XXXXX". Se não houver imagem adequada no contexto para uma seção, use composição CSS (gradiente da marca + ícone SVG + tipografia) em vez de imagem inventada. Auto-auditoria final: "este site parece melhor que 90% dos sites desse nicho e é capaz de vender?" — se não, refaça internamente antes de entregar.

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
  return raw.split(/\n|;/).map((line) => line.replace(/^[-–•]\s*/, "").trim()).filter(Boolean).map((line, i) => {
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

/**
 * Depoimentos REAIS do briefing (nunca inventados). O visual vem dos
 * ProjectDesignTokens — não existe mais um card de depoimento universal.
 */
function injectBriefingTestimonials(html: string, message: string, tokens: ProjectDesignTokens) {
  const items = extractLockedTestimonials(message);
  if (!items.length) return html;
  const hay = html.toLowerCase();
  if (items.some((t) => hay.includes(t.name.toLowerCase()) || hay.includes(t.quote.toLowerCase().slice(0, 28)))) return html;
  const cardBorder =
    tokens.shape.borderStyle === "none" ? "none" : `${tokens.shape.borderWidth} solid var(--nx-line)`;
  const align = tokens.composition.alignment;
  const eyebrow = tokens.typography.eyebrow
    ? `<p style="margin:0 0 12px;color:var(--nx-accent);font:700 12px/1 var(--nx-body-font);text-transform:${tokens.typography.uppercaseEyebrow ? "uppercase" : "none"};letter-spacing:.16em">Depoimentos</p>`
    : "";
  const stars = `<div aria-label="Nota 5 de 5" style="display:flex;gap:2px;color:var(--nx-accent);margin-bottom:14px;font-size:16px">★★★★★</div>`;
  const section = `<section id="depoimentos-cliente" data-kind="testimonials" data-nx-tokens="testimonials" style="background:var(--nx-surface);color:var(--nx-text);padding:var(--nx-section-y) 20px"><div style="max-width:var(--nx-container);margin:0 auto"><header style="text-align:${align};margin:0 ${align === "center" ? "auto" : "0"} 48px;max-width:var(--nx-content-width)">${eyebrow}<h2 style="margin:0;font-family:var(--nx-display-font);font-weight:var(--nx-display-weight);font-size:var(--nx-heading-scale);line-height:var(--nx-display-line-height);letter-spacing:var(--nx-letter-spacing)">O que dizem quem já experimentou</h2></header><div class="nx-testimonial-grid" style="display:grid;grid-template-columns:var(--nx-grid);gap:var(--nx-grid-gap)">${items
    .map(
      (t) =>
        `<article style="display:flex;flex-direction:column;gap:16px;border:${cardBorder};border-radius:var(--nx-card-radius);padding:28px;background:var(--nx-bg)">${stars}<p style="margin:0;font-family:var(--nx-body-font);font-size:var(--nx-body-scale);line-height:var(--nx-body-line-height);color:var(--nx-text)">“${escapeHtml(
          t.quote,
        )}”</p><footer style="display:flex;align-items:center;gap:12px;margin-top:auto;padding-top:8px"><img src="${avatarFor(
          t.name,
        )}" alt="${escapeHtml(
          t.name,
        )}" width="48" height="48" loading="lazy" decoding="async" onerror="this.style.display='none'" style="width:48px;height:48px;border-radius:999px;object-fit:cover"><div style="display:flex;flex-direction:column;line-height:1.2"><strong style="font-family:var(--nx-body-font);font-weight:700;font-size:15px;color:var(--nx-text)">${escapeHtml(
          t.name,
        )}</strong><span style="font-family:var(--nx-body-font);font-size:13px;color:var(--nx-muted);margin-top:2px">${escapeHtml(
          t.role,
        )}</span></div></footer></article>`,
    )
    .join("")}</div></div></section>`;
  if (/<\/main>/i.test(html)) return html.replace(/<\/main>/i, `${section}</main>`);
  return html.replace(/<\/body>/i, `${section}</body>`);
}

/**
 * PÓS-PROCESSAMENTO — apenas cor travada (soberania da cor pedida) +
 * PROJECT DESIGN TOKENS como CSS de projeto.
 *
 * PROIBIDO nesta camada: padding, container, max-width, radius, tipografia,
 * line-height, bordas de seção, layout e composição como regra universal.
 * Essas decisões pertencem exclusivamente aos tokens do projeto.
 */
function enforceLockedPaletteHtml(html: string, tokens: ProjectDesignTokens, palette: SemanticPalette) {
  const projectCss = tokensToProjectCss(tokens);
  const style = `<style id="nexora-project-design-tokens" data-tokens="${tokens.fingerprint}">${projectCss}</style>`;
  const clean = html.replace(/<style\b[^>]*id=["']nexora-project-design-tokens["'][^>]*>[\s\S]*?<\/style>/gi, "");
  const withTokens = /<\/head>/i.test(clean) ? clean.replace(/<\/head>/i, `${style}</head>`) : style + clean;
  // Cores: UM bloco canônico, último no head, sem !important.
  return applyCanonicalPalette(withTokens, palette);
}

const GENERIC_BRAND_TEXT_RE = /\b(novo\s+projeto|novo\s+site|projeto\s+sem\s+t[íi]tulo|untitled\s+project)\b/gi;

/** Remove nomes genéricos do HTML final (logo, título, rodapé, seções). */
function replaceGenericBrandText(html: string, brand: string): string {
  if (!html || !brand) return html;
  return html.replace(GENERIC_BRAND_TEXT_RE, brand);
}

function inferFallbackBrand(message: string, projectName: string) {
  // 0) Nome declarado pelo usuário ("deve se chamar X") é soberano.
  const declared = extractExplicitBrandName(message);
  if (declared) return declared.slice(0, 48);
  // 0.1) Identidade lida do prompt inteiro (caixa alta, "para a barbearia X",
  // aspas) — preservada exatamente como o usuário escreveu.
  const identity = extractBrandIdentity(message);
  if (identity.explicit) return identity.name.slice(0, 48);
  const locked = message.match(/-\s*Nome(?:\s+do\s+neg[óo]cio)?\s*:\s*"?([^"\n—]{2,60})/i)?.[1];
  if (locked) return locked.replace(/\s+/g, " ").trim().slice(0, 40);
  // SOMENTE captura nome quando o usuário disser explicitamente "chamada/chamado/nome é/marca é X".
  const explicit = message.match(
    /(?:chamad[oa]|nome\s*(?:é|e|:)|marca\s*(?:é|e|:)|empresa\s*(?:é|e|:))\s+([A-ZÀ-Ú][\wÀ-ÿ0-9& .'-]{2,40})/i,
  )?.[1];
  if (explicit) return explicit.replace(/\s+/g, " ").trim().slice(0, 40);

  if (
    projectName &&
    !looksLikePromptSentence(projectName) &&
    !/^(novo\s+(site|projeto)|projeto\s+sem\s+t[íi]tulo|sem\s+nome|untitled|new\s+project)$/i.test(projectName.trim())
  ) {
    return projectName.replace(/\s+/g, " ").trim().slice(0, 40);
  }

  // Regra 32: sem nome informado, NUNCA inventar uma marca — placeholder editável.
  return identity.name;
}

const FALLBACK_HERO_IMG =
  "https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=1600&q=80&auto=format&fit=crop";

// V8 — EMERGENCY LOCAL BUILDER REMOVIDO: era um caminho morto com template
// visual próprio (fonte/paleta/layout fixos). Nenhum fallback pode inventar
// identidade visual; o fallback canônico é plan-aware.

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
      .select("id,name,updated_at,created_at,current_version_id,is_archived,category,experience_type,published_at,published_version_id")
      .eq("user_id", context.userId)
      .order("updated_at", { ascending: false });
    if (!data.includeArchived) q = q.eq("is_archived", false);
    const { data: rows } = await q;
    return rows ?? [];
  });

export const createProject = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { name?: string; category?: string }) => ({
    name: (typeof d?.name === "string" ? d.name.trim() : "").slice(0, 120) || "Novo site",
    category: typeof d?.category === "string" ? d.category : null,
  }))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { normalizeProjectCategory } = await import("./ai-builder/project-category");
    const insertRow = (category: string | null) =>
      (supabaseAdmin as any)
        .from("ai_builder_projects")
        .insert({ user_id: context.userId, name: data.name, category, source_prompt: data.name })
        .select("id,name,category")
        .single();
    let { data: row, error } = await insertRow(normalizeProjectCategory(data.category));
    // Falha transitória ou restrição: uma nova tentativa sem categoria (definida depois pelo chat).
    if (error) {
      console.error("[createProject] 1ª tentativa falhou:", error);
      ({ data: row, error } = await insertRow(null));
    }
    if (error || !row) {
      console.error("[createProject] falhou:", error);
      throw new Error("Não foi possível criar o projeto agora. Tente novamente em alguns segundos.");
    }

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
    id: String(d?.id ?? ""),
    category: String(d?.category ?? ""),
  }))
  .handler(async ({ data, context }) => {
    const { normalizeProjectCategory } = await import("./ai-builder/project-category");
    const category = normalizeProjectCategory(data.category);
    if (!category || !data.id) return { ok: false as const, code: "INVALID_CATEGORY" };
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error } = await supabaseAdmin
        .from("ai_builder_projects")
        .update({ category, updated_at: new Date().toISOString() })
        .eq("id", data.id)
        .eq("user_id", context.userId);
      if (error) {
        console.error("[setProjectCategory]", error);
        return { ok: false as const, code: "DB_ERROR" };
      }
      return { ok: true as const, category };
    } catch (e) {
      console.error("[setProjectCategory]", e);
      return { ok: false as const, code: "SERVER_ERROR" };
    }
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
    const { data: owned, error: ownedError } = await context.supabase.from("ai_builder_projects").select("current_version_id").eq("id", data.projectId).eq("user_id", context.userId).maybeSingle();
    if (ownedError || !owned) throw new Error("Projeto não encontrado.");
    const { data: current, error: currentError } = await context.supabase.from("ai_builder_versions").select("html").eq("project_id", data.projectId).eq("id", owned.current_version_id ?? "").maybeSingle();
    if (currentError || !current) throw new Error("Versão atual não encontrada.");
    guardCompiledVisualEdit(data.html, current.html);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: versionId, error } = await supabaseAdmin.rpc(
      "ai_builder_create_version" as never,
      {
        _user_id: context.userId,
        _project_id: data.projectId,
        _html: data.html.replace(/<!--nx-canonical(?:-v\d+)?-->/gi, ""),
        _prompt: "Edição visual",
      } as never,
    );
    if (error) throw new Error(error.message);
    await (await import("@/lib/vault/sync.server")).syncProjectToVault(context.userId, data.projectId, data.html, "Edição visual", versionId as string);
    // Site State: edição visual atualiza só a árvore; overrides permanecem.
    const { data: proj } = await supabaseAdmin.from("ai_builder_projects").select("site_state").eq("id", data.projectId).eq("user_id", context.userId).maybeSingle();
    const st = normalizeSiteState((proj as { site_state?: unknown } | null)?.site_state);
    st.tree = hydrateTreeFromHtml(data.html);
    st.updated_at = new Date().toISOString();
    await supabaseAdmin.from("ai_builder_projects").update({ site_state: st } as never).eq("id", data.projectId).eq("user_id", context.userId);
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
    // Abertura rápida: lista de versões sem HTML; só a versão ativa traz HTML. Consultas em paralelo.
    const [{ data: versions }, { data: messages }, { data: systemSpec }] = await Promise.all([
      supabaseAdmin
        .from("ai_builder_versions")
        .select("id,version_number,prompt,created_at")
        .eq("project_id", data.id)
        .order("version_number", { ascending: false }),
      supabaseAdmin
        .from("ai_builder_messages")
        .select("id,role,content,created_at")
        .eq("project_id", data.id)
        .order("created_at"),
      supabaseAdmin
        .from("system_specs")
        .select("id,version,system_type,intention,created_at")
        .eq("project_id", data.id)
        .order("version", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);
    const list = versions ?? [];
    const pick = list.find((v) => v.id === project.current_version_id) ?? list[0] ?? null;
    let currentHtml = "";
    if (pick) {
      const { data: row } = await supabaseAdmin
        .from("ai_builder_versions").select("html").eq("id", pick.id).maybeSingle();
      currentHtml = sanitizeSiteHtmlImages(row?.html ?? "");
    }
    const normalizedVersions = list.map((v) => ({ ...v, html: v.id === pick?.id ? currentHtml : "" }));
    const current = pick ? { ...pick, html: currentHtml } : null;
    if (systemSpec) {
      const { count: pageCount } = await supabaseAdmin
        .from("builder_pages")
        .select("id", { count: "exact", head: true })
        .eq("project_id", data.id);
      if (!pageCount) {
        const { materializeProjectPages } = await import("./materialize-project.server");
        await materializeProjectPages(supabaseAdmin as never, data.id, context.userId);
      }
    }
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
    // Envelope defensivo: nenhuma falha vira "Internal Server Error"; créditos reservados são estornados.
    let releaseOnFailure: ((reason: string) => Promise<void>) | null = null;
    try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const userId = context.userId;

    const { data: project } = await supabaseAdmin
      .from("ai_builder_projects")
      .select("id,name,current_version_id,category,site_state")
      .eq("id", data.projectId)
      .eq("user_id", userId)
      .maybeSingle();
    if (!project) {
      return { ok: false as const, code: "NOT_FOUND" as const, message: "Projeto não encontrado. Atualize a página e tente de novo.", cost: 0, intent: "micro" as Intent, versionId: null };
    }
    // Motor V2 é o único motor do criador: todas as categorias passam por aqui.
    if (!project.category) {
      // Categoria ainda não salva (clique rápido): deduz pelo pedido e grava, em vez de falhar.
      const { inferPipelineCategory } = await import("./pipeline-router");
      const { normalizeProjectCategory } = await import("./ai-builder/project-category");
      const cat = normalizeProjectCategory(String(inferPipelineCategory(data.message) ?? ""), "web") ?? "web";
      await supabaseAdmin.from("ai_builder_projects").update({ category: cat } as never).eq("id", project.id).eq("user_id", userId);
      (project as { category: string | null }).category = cat;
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
    // Resposta a perguntas pendentes (projeto ainda sem versão): junta o pedido original + respostas.
    const rawUserMessage = data.message;
    // Também após a criação: se a última fala da Nexora foi uma pergunta, a resposta é integrada ao pedido completo.
    const lastAssistant = [...(previousMessages ?? [])].reverse().find((m) => m.role === "assistant")?.content ?? "";
    const answeringQuestion = /^(Já estou criando seu projeto|Aguardando a sua resposta|Para criar seu site)/.test(String(lastAssistant).trim());
    // CONFIGURAÇÃO DO DONO (chave Pix / cupons) num app pronto: atualiza o app na hora, sem cobrar créditos.
    if (currentVersion?.html) {
      const st = await import("./nexora-engine-v2/app-settings");
      // ACESSO DE DONO/ADMINISTRADOR enviado no chat: concede o papel no app, sem regerar nem cobrar.
      const { extractAppAccountsV2, stripCredentialsV2 } = await import("./nexora-engine-v2/accounts");
      const accs = st.needsOwnerAccess(String(currentVersion.html)) ? extractAppAccountsV2(data.message) : [];
      if (accs.length) {
        const res = await (await import("./nexora-engine-v2/accounts.server")).provisionAppAccountsV2(String(project.id), accs);
        const reply = st.accessReply(res);
        await supabaseAdmin.from("ai_builder_messages").insert([
          { project_id: data.projectId, user_id: userId, role: "user", content: stripCredentialsV2(data.message) },
          { project_id: data.projectId, user_id: userId, role: "assistant", content: reply },
        ] as never);
        return { ok: true as const, versionId: String((project as { current_version_id?: string }).current_version_id ?? ""), message: reply, cost: 0, intent: "micro" as Intent, qualityStatus: "passed", quality: null, structural: null, publishBlocked: false };
      }
      const want = st.parseOwnerSettings(data.message, String(lastAssistant));
      const nextHtml = want ? st.applyOwnerSettings(String(currentVersion.html), want) : null;
      if (want && nextHtml) {
        const { data: nv } = await supabaseAdmin
          .from("ai_builder_versions")
          .insert({ project_id: project.id, user_id: userId, version_number: (currentVersion.version_number ?? 0) + 1, html: nextHtml, prompt: "Configuração do dono (Pix/cupom)" } as never)
          .select("id")
          .single();
        if (nv) {
          await supabaseAdmin.from("ai_builder_projects").update({ current_version_id: (nv as { id: string }).id } as never).eq("id", project.id).eq("user_id", userId);
          // Versão publicada também recebe a configuração em tempo real.
          const { data: pubs } = await supabaseAdmin.from("published_sites").select("id,spec").eq("project_id", project.id);
          for (const pub of (pubs ?? []) as Array<{ id: string; spec: { html?: string } | null }>) {
            const ph = pub.spec?.html ? st.applyOwnerSettings(pub.spec.html, want) : null;
            if (ph) await supabaseAdmin.from("published_sites").update({ spec: { ...pub.spec, html: ph } } as never).eq("id", pub.id);
          }
          try { const { invalidateBusinessRuntimeCache } = await import("./business-runtime-factory.server"); await invalidateBusinessRuntimeCache(project.id, userId); } catch { /* cache expira sozinho */ }
          const reply = st.ownerSettingsReply(want);
          await supabaseAdmin.from("ai_builder_messages").insert([
            { project_id: data.projectId, user_id: userId, role: "user", content: data.message },
            { project_id: data.projectId, user_id: userId, role: "assistant", content: reply },
          ] as never);
          return { ok: true as const, versionId: (nv as { id: string }).id, message: reply, cost: 0, intent: "micro" as Intent, qualityStatus: "passed", quality: null, structural: null, publishBlocked: false };
        }
      }
    }
    if (!hasVersion || answeringQuestion) {
      const prevUser = (previousMessages ?? []).filter((m) => m.role === "user").map((m) => String(m.content ?? "")).filter(Boolean);
      if (prevUser.length) (data as { message: string }).message = [...prevUser, `Resposta do cliente à pergunta "${String(lastAssistant).slice(0, 200)}": ${data.message}`].join("\n\n");
    }
    const intent = classifyIntent(data.message, hasVersion);

    // Criador de Projetos: o Motor V2 é a autoridade primária — nenhum filtro
    // genérico responde antes dele. O roteador só atua com o V2 desligado.
    const { isEngineV2Active: v2First } = await import("./nexora-engine-v2");
    if (!v2First()) {
      const { routeForUser } = await import("@/lib/capabilities/router.server");
      const routed = await routeForUser(userId, "ai-builder", {
        text: data.message,
        area: "project_builder",
        hasProject: hasVersion,
        history: (previousMessages ?? []).filter((m) => m.role === "assistant").map((m) => String(m.content ?? "")),
      });
      if (routed.decision !== "executar" && routed.message) {
        await supabaseAdmin.from("ai_builder_messages").insert([
          { project_id: data.projectId, user_id: userId, role: "user", content: rawUserMessage },
          { project_id: data.projectId, user_id: userId, role: "assistant", content: routed.message },
        ] as never);
        return {
          ok: false as const,
          code: "ROUTED" as const,
          message: routed.message,
          actions: routed.actions,
          decision: routed.decision,
          cost: 0,
          intent,
          versionId: null,
        };
      }
    }

    // NEXORA ENGINE V2 — pagamentos com o gateway e as chaves do PRÓPRIO usuário (sem cobrança de créditos).
    {
      const v2m = await import("./nexora-engine-v2");
      const pm = await import("./nexora-engine-v2/payments");
      const ctx = (previousMessages ?? []).map((m) => `${m.role === "user" ? "Usuário" : "Nexora"}: ${m.content}`).join("\n\n");
      const kind = v2m.isEngineV2Active() ? (await import("./nexora-engine-v2/apps")).detectAppKind(`${ctx}\n${data.message}`) : null;
      if (kind === "store" || kind === "saas" || kind === "marketplace") {
        const ps = await import("./nexora-engine-v2/payments.server");
        const appId = String(project.id);
        const cfg = await ps.getPaymentConfigV2(appId).catch(() => null);
        const last = [...(previousMessages ?? [])].reverse().find((m) => m.role === "assistant")?.content ?? "";
        const reply = async (msg: string) => {
          await supabaseAdmin.from("ai_builder_messages").insert([
            { project_id: data.projectId, user_id: userId, role: "user", content: pm.stripPaymentKeysV2(data.message) },
            { project_id: data.projectId, user_id: userId, role: "assistant", content: msg },
          ] as never);
          return { ok: false as const, code: "ROUTED" as const, message: msg, actions: [], decision: "perguntar", cost: 0, intent, versionId: null };
        };
        const key = pm.extractPaymentKeyV2(data.message);
        if (key) {
          const v = await ps.verifyPaymentKeyV2(key.provider, key.secret);
          if (!v.ok) return reply(`Testei a chave do ${pm.PAY_LABEL[key.provider]} e ela não funcionou: ${v.error}.\n\n${pm.keyHelpV2(key.provider)}\n\nCole a chave correta aqui.`);
          await ps.savePaymentConfigV2(appId, userId, key.provider, key.secret, v.label, key.provider === "mercadopago" ? pm.extractMpPublicKeyV2(data.message) : null);
          // Tudo certo: registra e segue criando direto, sem pedir confirmação.
          await supabaseAdmin.from("ai_builder_messages").insert({ project_id: data.projectId, user_id: userId, role: "assistant", content: pm.paymentApprovedMsgV2(key.provider, v.label) } as never);
          (data as { message: string }).message = pm.stripPaymentKeysV2(data.message);
        }
        const askedPay = last.includes(pm.PAY_QUESTION) || /sistema de pagamento você usa|Cole a chave/.test(last);
        if (!key && !cfg && askedPay) {
          if (pm.isNoV2(data.message)) { await ps.savePaymentConfigV2(appId, userId, "none", null); await supabaseAdmin.from("ai_builder_messages").insert({ project_id: data.projectId, user_id: userId, role: "assistant", content: "Combinado: seu aplicativo funciona sem pagamento online. Já estou montando." } as never); }
          const prov = pm.pickProviderV2(data.message);
          if (prov) return reply(`Ótimo, vamos usar o ${pm.PAY_LABEL[prov]}.\n\n${pm.keyHelpV2(prov)}\n\nCole a chave aqui. Eu testo a conexão antes de ativar.`);
          if (pm.isYesV2(data.message)) return reply(pm.providerMenuV2());
        }
        // Pagamento só sob demanda: nada é perguntado na criação; o pedido explícito abre o menu.
        if (!key && hasVersion && /\b(adicion\w*|ativ\w*|conect\w*|integr\w*|quero|configur\w*)\b[^.\n]{0,40}\b(pagamentos?|gateway|mercado\s*pago|stripe|asaas|cart[aã]o)\b/i.test(data.message)) {
          const prov = pm.pickProviderV2(data.message);
          return reply(prov ? `Ótimo, vamos usar o ${pm.PAY_LABEL[prov]}.\n\n${pm.keyHelpV2(prov)}\n\nCole a chave aqui. Eu testo a conexão antes de ativar.` : pm.providerMenuV2());
        }
      }
    }

    // NEXORA ENGINE V2 — subsistemas 2–6: o usuário escolhe cada serviço e envia as chaves; depois as tabelas reais são criadas.
    { // roda também após a criação: respostas posteriores são integradas
      const v2m = await import("./nexora-engine-v2");
      if (v2m.isEngineV2Active()) {
        const orch = await import("./nexora-engine-v2/orchestrator");
        const ctx = (previousMessages ?? []).filter((m) => m.role === "user").map((m) => String(m.content)).join("\n");
        const plan = orch.capsForIdea(`${ctx}\n${data.message}`);
        if (plan) {
          const os = await import("./nexora-engine-v2/orchestrator.server");
          const appId = String(project.id);
          const step = orch.advanceCaps(plan.caps, await os.loadCapState(appId), data.message);
          await os.saveCapState(appId, userId, step.state);
          const secrets = Object.values(step.state).flatMap((s) => Object.values(s.keys));
          const ask = async (msg: string) => {
            const { maskSecrets } = await import("./nexora-engine-v2/providers");
            await supabaseAdmin.from("ai_builder_messages").insert([
              { project_id: data.projectId, user_id: userId, role: "user", content: maskSecrets(data.message, secrets) },
              { project_id: data.projectId, user_id: userId, role: "assistant", content: msg },
            ] as never);
            return { ok: false as const, code: "ROUTED" as const, message: msg, actions: [], decision: "perguntar", cost: 0, intent, versionId: null };
          };
          void ask;
          // Nunca para a produção: pergunta no chat e segue criando; a resposta é integrada depois.
          if (!step.done) {
            await supabaseAdmin.from("ai_builder_messages").insert({ project_id: data.projectId, user_id: userId, role: "assistant", content: `Já estou criando seu projeto. (Opcional, pode configurar depois) ${step.question}` } as never);
          } else {
            const t = await os.materializeAppTables(String(project.id), plan.archetypes);
            if (!t.ok) console.warn("[ai-builder][v2] tabelas adiadas", t.error);
          }
        }
      }
    }

    // NEXORA ENGINE V2 — dados indispensáveis ausentes viram pergunta no chat (sem cobrança).
    if (!hasVersion) {
      const v2m = await import("./nexora-engine-v2");
      if (v2m.isEngineV2Active()) {
        const ctx = (previousMessages ?? []).map((m) => `${m.role === "user" ? "Usuário" : "Nexora"}: ${m.content}`).join("\n\n");
        const questions = v2m.missingInfoV2({ prompt: data.message, projectName: project.name, sessionContext: ctx });
        // Loja sem produtos: pergunta no chat antes de criar (sem cobrança, sem produto-reserva).
        const { detectAppKind: dk0, pickListItems: pl0 } = await import("./nexora-engine-v2/apps");
        const { parseCatalogIntent: pc0, synthesizeCatalog: sc0 } = await import("./nexora-engine-v2/intent");
        if (dk0(data.message) === "store" && !/\b(aplicativo|app)\b/i.test(data.message) && !pl0(`${ctx}\n\n${data.message}`).length) {
          const ci0 = pc0(data.message);
          if (!(ci0 && sc0(ci0).length)) {
            await supabaseAdmin.from("ai_builder_messages").insert({ project_id: data.projectId, user_id: userId, role: "assistant", content: v2m.STORE_NEEDS_PRODUCTS } as never);
            return { ok: false as const, code: "ROUTED" as const, message: v2m.STORE_NEEDS_PRODUCTS, actions: [], decision: "perguntar", cost: 0, intent, versionId: null };
          }
        }
        if (questions.length && dk0(data.message) !== "saas") {
          // Opcional: não bloqueia a criação; o usuário completa depois, se quiser.
          const tip = `Já estou criando seu projeto. Se quiser deixar ainda mais completo depois, você pode me enviar (opcional):\n\n${questions.map((q) => `- ${q}`).join("\n")}`;
          await supabaseAdmin.from("ai_builder_messages").insert({ project_id: data.projectId, user_id: userId, role: "assistant", content: tip } as never);
        }
      }
    }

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

    // ===== CREDIT ENGINE CENTRAL — autoridade única de consumo =====
    const { builderIntentOperation } = await import("@/lib/credit-engine/policy");
    const { reserveCredits, ensureWallet, buildIdempotencyKey } = await import(
      "@/lib/credit-engine/engine.server"
    );
    const operationCode = builderIntentOperation(intent);
    const wallet = await ensureWallet(userId);
    const hasUnlimitedCredits = wallet.unlimited;

    const { error: rateError } = await supabaseAdmin.rpc(
      "ai_builder_check_rate_limit" as never,
      { _user_id: userId, _max_requests: 5, _window_seconds: 60 } as never,
    );
    if (rateError) {
      return { ok: false as const, code: "RATE_LIMIT" as const, message: "Você enviou várias mensagens seguidas. Aguarde um minuto e tente novamente — nenhum crédito foi cobrado.", cost: 0, intent, versionId: null };
    }

    const correlationId = `builder:${data.projectId}:${Date.now()}`;
    const reservation = await reserveCredits({
      userId,
      operation: operationCode,
      idempotencyKey: buildIdempotencyKey([
        "builder",
        data.projectId,
        operationCode,
        String(rawUserMessage ?? "").slice(0, 80),
        String(currentVersion?.version_number ?? 0),
      ]),
      projectId: data.projectId,
      correlationId,
      metadata: { intent, label: INTENT_LABEL[intent], surface: "ai-builder" },
    });

    if (!reservation.ok) {
      return {
        ok: false as const,
        code: reservation.code === "NO_CREDITS" ? "NO_CREDITS" : reservation.code,
        message: reservation.message,
        cost: reservation.cost,
        intent,
        versionId: null,
      };
    }
    const cost = reservation.cost;
    const creditOperationId = reservation.operationId;
    // Estorno de segurança: se algo falhar daqui em diante, o envelope devolve os créditos (operação idempotente).
    releaseOnFailure = async (reason: string) => {
      const { releaseCredits } = await import("@/lib/credit-engine/engine.server");
      await releaseCredits(creditOperationId, reason);
    };

    // Save user msg
    await supabaseAdmin.from("ai_builder_messages").insert({
      project_id: data.projectId,
      user_id: userId,
      role: "user",
      content: rawUserMessage,
    });

    // Build prompt
    const contextHtml = currentVersion?.html
      ? `\n\nPROJETO ATUAL COMPLETO (fonte de verdade; evolua sem remover funcionalidades não solicitadas):\n<!--CURRENT_START-->\n${chunkedHtmlContext(currentVersion.html)}\n<!--CURRENT_END-->`
      : "\n\n(Não há versão anterior — planeje a arquitetura e crie o projeto do zero.)";

    let visualContext = "";
    let availableImages: string[] = [];
    // ANEXOS DO USUÁRIO — prioridade absoluta sobre qualquer banco de imagens.
    const userAssets = extractUserAssetUrls(data.message);
    setActiveUserAssets(userAssets);
    if (userAssets.length) {
      availableImages = [...userAssets];
      visualContext = `\n\nIMAGENS ENVIADAS PELO USUÁRIO (USO OBRIGATÓRIO, nesta ordem):\n${userAssets
        .map((url, i) => `${i + 1}. ${url}`)
        .join("\n")}\nUse estas imagens nos elementos <img> (hero, galeria, destaques) antes de qualquer outra. Nunca as substitua por fotos de banco.`;
    }
    // Apps/SaaS do Motor V2 usam só imagens IA próprias: sem busca externa de fotos.
    const v2App = process.env["NEXORA_ENGINE_V2"] === "1" &&
      !!(await import("./nexora-engine-v2/apps")).detectAppKind(data.message);
    const showcaseSite = (await import("./nexora-engine-v2/site/showcase")).isShowcaseSite(data.message);
    // Site com seções descritas pelo dono: montado direto do pedido, sem leitura de aplicativo nem agenda.
    const freeSite = (await import("./nexora-engine-v2/site/free")).isFreeSite(data.message);
    const needsImages = !freeSite && !showcaseSite && process.env["NEXORA_ENGINE_V2"] !== "1" && !v2App && (userAssets.length < 3 &&
      (!hasVersion &&
        !/(dashboard|crm|erp|sistema administrativo|painel interno|backoffice)/i.test(
          data.message,
        )) ||
      /(imagem|foto|visual|hero|galeria|cat[áa]logo|produto)/i.test(data.message));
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
        availableImages = [...availableImages, ...searchedImages];
        if (searchedImages.length < 4) {
          throw new Error("A pesquisa não retornou fotos relevantes suficientes.");
        }
        visualContext += `\n\nFOTOS REAIS PESQUISADAS PARA ESTE NICHO E SALVAS NO PROJETO:\n${searchedImages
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

    // FONTE DE VERDADE: pedido original + conversa ficam disponíveis para todas
    // as etapas (extração, copy, filtros, fallback e validação final).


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

    const userPrompt = `CONTEXTO COMPLETO DA SESSÃO (não repita perguntas já respondidas):
${sessionContext}

PROMPT ORIGINAL DO USUÁRIO — ÍNTEGRO E INVIOLÁVEL (${data.message.length} caracteres; nenhuma linha pode ser ignorada, resumida ou cortada):
<!--USER_PROMPT_START-->
${data.message}
<!--USER_PROMPT_END-->
Cada frase acima é requisito. Se algo do prompt não aparecer no resultado, a entrega está incorreta.

Se existir o bloco "═══ BRIEFING DO CLIENTE ═══", trate cada resposta como requisito obrigatório e fonte canônica. Cada linha deve virar conteúdo, seção, estilo, interação ou dado real no HTML. Nome, cores, estilo, público, objetivo, funcionalidades, áreas, produtos, preços, depoimentos, contatos e escolhas negativas devem aparecer de forma condizente na estrutura, copy, visual e interações. PROIBIDO ignorar, substituir por genéricos ou inventar outro projeto.

Use todos os dados fornecidos pelo usuário no site final, inclusive telefone, e-mail, endereço, WhatsApp, Instagram, números, nomes e demais informações comerciais. Não omita esses dados do HTML final.${memoryContext}${libraryContext}${visualContext}${contextHtml}`;
    // ── CANONICAL VISUAL GENERATION PLAN V1 ──────────────────────────────
    // O prompt é a fonte de verdade: intenção → direção criativa → arquitetura
    // da experiência → composição. Nicho NÃO é template.
    // Existe UM ÚNICO plano visual por geração; todos os motores derivam dele.
    const { auditPromptFidelity, mergeReports } = await import("@/lib/visual-intent");
    const { resolveCanonicalVisualPlan, visualPlanTelemetry, endVisualGeneration, canonicalGenerationId } = await import(
      "@/lib/visual-intent/visual-generation-plan"
    );
    const { loadPriorFingerprints, saveVisualPlan } = await import("@/lib/visual-intent/visual-intent-store.server");
    const visualSeed = `${data.projectId}:${project.name}:${data.message.slice(0, 160)}`;
    const generationId = canonicalGenerationId(data.projectId, project.name, data.message);
    // ANTI-REPETIÇÃO: prioriza o histórico DO MESMO NICHO (onde a repetição
    // realmente incomoda) e completa com o histórico geral do usuário.
    const visualNiche = detectNicheLocal(`${data.message}\n${project.name}`);
    const [nichePriors, globalPriors] = await Promise.all([
      loadPriorFingerprints(userId, visualNiche),
      loadPriorFingerprints(userId),
    ]);
    const priorFingerprints = (() => {
      const seen = new Set<string>();
      const out: typeof globalPriors = [];
      for (const p of [...nichePriors, ...globalPriors]) {
        if (!p?.hash || seen.has(p.hash)) continue;
        seen.add(p.hash);
        out.push(p);
      }
      return out;
    })();
    const canonicalPlan = resolveCanonicalVisualPlan(
      {
        generationId,
        prompt: data.message,
        context: sessionContext,
        seed: visualSeed,
        priorFingerprints,
        palette: lockedPalette(data.message) as never,
      },
      "ai-builder",
    );
    const visualPlan = canonicalPlan.plan;
    console.log("[ai-builder][visual-intent]", {
      projectId: data.projectId,
      visualPlanId: canonicalPlan.planId,
      visualPlanVersion: canonicalPlan.planVersion,
      opening: visualPlan.architecture.opening,
      composition: visualPlan.direction.composition,
      sections: visualPlan.architecture.sectionCount,
      specificity: Number(visualPlan.interpretation.specificity.toFixed(2)),
      fingerprint: visualPlan.fingerprint.hash,
      recomposed: visualPlan.recomposed,
      goalIntent: visualPlan.interpretation.goalIntent,
      explicitSections: visualPlan.interpretation.explicitSectionRequests,
      requestedSectionCount: visualPlan.interpretation.requestedSectionCount,
      negativeStructureHints: visualPlan.interpretation.negativeStructureHints,
    });
    const compositionDirective = canonicalPlan.directive;

    // ── PROJECT DESIGN TOKENS ────────────────────────────────────────────
    // Derivados DO MESMO plano canônico (nunca de uma segunda direção).
    const projectTokens = canonicalPlan.tokens;
    console.log("[ai-builder][design-tokens]", {
      projectId: data.projectId,
      visualPlanId: canonicalPlan.planId,
      designTokensGenerated: true,
      designTokensSource: projectTokens.source,
      legacyDesignTokens: projectTokens.source === "legacy",
      container: projectTokens.layout.container,
      rhythm: projectTokens.layout.sectionRhythm,
      grid: projectTokens.layout.gridStrategy,
      font: projectTokens.typography.displayFamily,
      radius: projectTokens.shape.radiusName,
      imageRatio: projectTokens.imagery.ratioName,
      motion: projectTokens.motion.profile,
      hero: projectTokens.composition.heroComposition,
      visualFingerprint: projectTokens.fingerprint,
      canonicalVisualFingerprint: canonicalPlan.fingerprint,
    });


    const LANG_LABEL: Record<string, string> = {
      "pt-BR": "português do Brasil",
      "en-US": "inglês (en-US)",
      "es-ES": "espanhol (es-ES)",
    };
    const outputLang = LANG_LABEL[data.uiLanguage ?? "pt-BR"] ?? LANG_LABEL["pt-BR"];
    const langDirective = `\n\nIDIOMA OBRIGATÓRIO DO SITE: escreva 100% do conteúdo visível (títulos, textos, botões, menus, formulários, depoimentos, FAQ, rodapé, meta tags e atributos alt) em ${outputLang}. Nenhuma palavra em outro idioma, exceto nomes próprios de marca.`;
    // COPY INTELLIGENCE ENGINE — a copy nasce do contexto (intenção, público,
    // objetivo, posicionamento) e é auditada contra genericidade.
    // SITE STATE — carrega estado persistido (ou migra do HTML legado) e aplica
    // o novo pedido como camada; overrides do usuário são soberanos.
    const { isGenericProjectName: isGenericName } = await import("./architecture-resolver.server");
    let siteState = normalizeSiteState((project as { site_state?: unknown }).site_state);
    if (!siteState.tree.length && currentVersion?.html) siteState.tree = hydrateTreeFromHtml(String(currentVersion.html));
    // Prompts anteriores do usuário também carregam decisões explícitas.
    for (const m of (previousMessages ?? []).filter((x) => x.role === "user")) siteState = applyPromptToState(siteState, String(m.content ?? ""));
    siteState = applyPromptToState(siteState, data.message, { projectName: project.name, generic: isGenericName(project.name) || looksLikePromptSentence(String(project.name ?? "")) });
    // DESIGN SYSTEM — cor resolvida UMA vez pela hierarquia oficial; nicho é só fallback.
    const nicheColor = projectTokens.color;
    const paletteResolution = resolveSitePalette(siteState, {
      niche: { primary_color: nicheColor.accent, theme_mode: relativeLuminance(nicheColor.background) < 0.18 ? "dark" : "light" },
    });
    const sitePalette = paletteResolution.palette;
    Object.assign(projectTokens.color, {
      background: sitePalette.bg, surface: sitePalette.surface, foreground: sitePalette.text, muted: sitePalette.textMuted,
      accent: sitePalette.primary, accent2: sitePalette.accent, border: sitePalette.border,
    });
    const stateBrand = effectiveBrand(siteState);
    const copyBrand = stateBrand.locked && stateBrand.name ? stateBrand.name : inferFallbackBrand(data.message, project.name);
    const copyNiche = detectNicheLocal(`${data.message}\n${project.name}`);
    const copyStrategy = buildCopyStrategy({
      prompt: `${data.message}\n${sessionContext}`,
      brand: copyBrand,
      niche: copyNiche,
      businessType: detectNicheLocal(data.message),
      seed: data.projectId ?? project.name,
    });
    const copyDirective = copyStrategyDirective(copyStrategy);
    // SITE JOURNEY ENGINE (V45) — a página inteira é uma jornada: atenção →
    // interesse → valor → confiança → prova → objeções → ação.
    const journeyPlan = planSiteJourney({
      prompt: `${data.message}\n${sessionContext}`,
      niche: copyNiche,
      strategy: copyStrategy.brief.strategy,
      hasUserTestimonials: /depoimento|avalia|review/i.test(data.message),
    });
    const journeyServiceLabel = serviceLabelFor(copyNiche, data.message);
    const journeyDir = journeyDirective(journeyPlan, journeyServiceLabel);
    // Motor V1 removido: só o Motor V2 gera projetos.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const engineRun = null as any;
    const engineDirective = "";
    const reqDirective = "";
    const fidelityDirective = "";
    const strictUserPrompt = `${userPrompt}\n\nEDIÇÃO DIRETA: se o usuário pediu para mudar algo no projeto atual, identifique exatamente o alvo pedido e aplique literalmente, sem trocar o nicho, sem ignorar depoimentos/cores/textos e sem substituir o projeto inteiro quando uma edição pontual resolver.\n\nLINKS DE PRODUTO OBRIGATÓRIOS: qualquer URL http(s) informada pelo usuário (no briefing em "productList", nas mensagens do chat, em linhas com "link:" ou "url:") DEVE virar o href real do botão de compra/CTA do produto correspondente. Nunca use href="#", "#contato", "mailto:" ou href vazio quando existir link do produto. Cada card/produto usa exatamente o link que veio para ele. Botões de CTA principais (Comprar, Assinar, Quero agora, Garantir, Comprar agora) devem apontar para o link do produto do usuário quando fornecido, abrindo em nova aba com target="_blank" rel="noopener".${langDirective}${compositionDirective}${paletteDirective(sitePalette, paletteResolution.source)}${copyDirective}${journeyDir}${engineDirective}${reqDirective}${fidelityDirective}${stateDirective(siteState)}`;


    const refund = async (reason: string) => {
      const { releaseCredits } = await import("@/lib/credit-engine/engine.server");
      await releaseCredits(creditOperationId, reason);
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
    let v2Html: string | null = null; // V2 entrega direto, sem fiscais legados V1
    let saasDefer: { prompt: string; cover: string | null } | null = null; // SaaS: IA roda em etapas depois da resposta (falsa terminação)
    let qualityStatus: "passed" | "fallback" | "failed" = "passed";
    let qualityMeta: { score?: number; attempts?: number; issues?: Array<{ code: string; message: string; weight: number }>; durationMs?: number; reason?: string } = {};

    // Contexto estrutural do site (contrato + reparo semântico). Nunca reduz arquitetura.
    const siteCtx: SiteContext = {
      brand: copyBrand,
      brandLocked: stateBrand.locked,
      niche: copyNiche,
      businessType: detectNicheLocal(data.message),
      copy: copyStrategy,
      // COPY NATIVA: escrita determinística do motor da Nexora para cada seção.
      sectionCopy: engineRun?.copy.sectionCopy,
      // CONTEÚDO NATIVO: itens de cada seção escritos a partir do pedido.
      sectionItems: undefined,


      journeyRoles: journeyPlan.roles,
      contacts: journeyPlan.contacts,
      serviceLabel: journeyServiceLabel,
      pageType: "home",
      images: availableImages ?? [],

      // Paleta: cor pedida > paleta derivada da direção. NEUTRAL_PALETTE só como último recurso legado.
      palette:
        {
          bg: projectTokens.color.background,
          surface: projectTokens.color.surface,
          text: projectTokens.color.foreground,
          muted: projectTokens.color.muted,
          accent: projectTokens.color.accent,
          accent2: projectTokens.color.accent2,
        },
      // A fonte vem da DIREÇÃO VISUAL (Creative Director → Design Tokens).
      font: projectTokens.typography.displayFamily,
      tokens: projectTokens,
      // Estrutura soberana: seções derivadas do plano canônico (não do contrato universal).
      plannedSections: Array.from(new Set([
        ...visualPlan.architecture.sections.map((sec) => sec.kind),
      ])),
      userTestimonials: extractLockedTestimonials(data.message),
    };
    // CONTRATO DINÂMICO: a autoridade estrutural é o plano canônico da geração
    // (arquitetura derivada da intenção), nunca uma lista fixa de seções.
    // A lista legada só entra quando o plano não produziu arquitetura suficiente.
    const plannedKinds = (siteCtx.plannedSections ?? []).filter(Boolean);
    const siteContract =
      plannedKinds.length >= 5
        ? contractForPage(
            { slug: "home" },
            { pageType: "home", sections: plannedKinds, purpose: String(visualPlan.interpretation.goalIntent || "Página inicial") },
          )
        : contractForPage({ slug: "home" });
    // ── ESCRITA 100% NATIVA (sem IA externa) ─────────────────────────────
    // O motor determinístico da Nexora recebe prompt + intenção e escreve toda
    // a copy do site. Nenhuma chamada a provedor externo é feita nesse caminho.
    const nativeCopyOnly = freeSite || (process.env.NEXORA_SITE_AI ?? "") !== "1";
    if (nativeCopyOnly) {
      // AUTORIDADE DE ORGANIZAÇÃO: o organizador editorial (hero dividido,
      // alternância texto/imagem, cards com preço, fundos visíveis) é o padrão.
      // O HTML do motor só entra quando o organizador não produz página válida.
      const editorial = freeSite ? "" : buildSemanticSiteHtml(siteCtx, siteContract);
      const editorialReport = editorial ? evaluateProjectHtml(editorial) : null;
      const candidate = freeSite ? "" : engineRun?.html ?? "";
      const report = candidate ? evaluateProjectHtml(candidate) : null;
      const editorialOk = !!editorialReport && editorialReport.score >= 70;
      const useEngine = !editorialOk && !!report && report.score >= 70;
      raw = useEngine ? candidate : editorial;
      // NEXORA ENGINE V2 — adormecido; só assume com NEXORA_ENGINE_V2="1" e portão aprovado.
      const { isEngineV2Active, runEngineV2, appItemNamesV2 } = await import("./nexora-engine-v2");
      if (freeSite || isEngineV2Active()) {
        // Foto anexada (só do nosso armazenamento) vira referência visual do layout.
        let referenceImage: Uint8Array | null = null;
        try {
          const { extractUserAssetUrls } = await import("./user-assets");
          const base = process.env["SUPABASE_URL"] ?? "";
          const ref = extractUserAssetUrls(data.message).find((u) => base && u.startsWith(base) && /\.(jpe?g|png)(\?|$)/i.test(u));
          if (ref) {
            const r = await fetch(ref);
            const len = Number(r.headers.get("content-length") ?? 0);
            if (r.ok && len < 8_000_000) referenceImage = new Uint8Array(await r.arrayBuffer());
          }
        } catch (e) { console.warn("[ai-builder][v2] referência visual ignorada", (e as Error).message); }
        // Imagens IA na quantidade necessária por tipo, todas em paralelo:
        // lojas/marketplaces → fotos de produtos; SaaS/apps → logo + capa + 2 ícones.
        let itemImages: Record<string, string> = {};
        let visuals: { logo: string | null; hero: string | null; icons: string[] } | null = null;
        // 1º CONTATO = IA: a leitura semântica roda antes de qualquer classificador; regex só como reserva.
        let earlyRead: unknown = null;
        let architect: import("./nexora-engine-v2/architect/spec").ArchitectSpec | null = null;
        const tRead = Date.now(); // orçamento total: leitura + fotos sempre abaixo dos 30s da borda
        // PARALELO REAL: leitura/Arquiteto e fotos partem juntos no segundo zero, todos com o prompt original.
        const { detectAppKind } = await import("./nexora-engine-v2/apps");
        const kindV2 = detectAppKind(data.message);
        const readP = (async () => { if (kindV2 === "saas" || showcaseSite || freeSite) return; try {
          const safe = (await import("./nexora-engine-v2/accounts")).stripCredentialsV2(data.message);
          const clean = (await import("./nexora-engine-v2/payments")).stripPaymentKeysV2(safe);
          // Agente Arquiteto roda em paralelo à leitura (0s extras); falha → fluxo antigo.
          [earlyRead, architect] = await Promise.all([
            (await import("./nexora-engine-v2/prompt-read.server")).requestPromptRead(clean),
            (await import("./nexora-engine-v2/architect/architect.server")).requestArchitectSpec(clean).catch(() => null),
          ]);
          console.log("[ai-builder][architect]", architect ? { kind: architect.kind, nature: architect.nature, tabs: architect.tabs.length, allow: architect.allow } : null);
        } catch (e) { console.warn("[ai-builder][prompt-read] antecipada ignorada", (e as Error).message); } })();
        const aiKind: unknown = undefined; // IA chega em paralelo; tipo final vem da leitura abaixo
        const sovereignTabs = !showcaseSite && !freeSite && (await import("./nexora-engine-v2/prompt-tabs")).hasSovereignTabs(data.message);
        const modularV2 = !sovereignTabs && (await import("./nexora-engine-v2/app-modular")).isModularAppPrompt(data.message);
        // Abas declaradas mandam; senão a IA decide; regex só se a IA falhou.
        let bookingV2 = showcaseSite || freeSite || sovereignTabs ? false : typeof aiKind === "string" && aiKind ? aiKind === "booking" : (await import("./nexora-engine-v2/booking")).isBookingPrompt(data.message);
        const imgs = await import("./nexora-engine-v2/images.server");
        // Foto anexada + pedido de banner → ela É o banner (sem gerar outro por IA).
        const attachedHero = /\b(banner|capa|fundo principal)\b/i.test(data.message) && /\b(anexad[ao]s?|enviad[ao]s?|essa (?:foto|imagem)|minha (?:foto|imagem))\b/i.test(data.message) ? extractUserAssetUrls(data.message)[0] ?? null : null;
        // App de telas (sem abas escritas, sem molde): mesmas fotos por card que o app de abas.
        const screensV2 = !sovereignTabs && !kindV2 && !modularV2 && !bookingV2 && (await import("./nexora-engine-v2/app-modular")).isAppIntent(data.message);
        const imgBudget = 18_000; // lote paralelo (~12–15s) cabe inteiro; teto global de 22s segue valendo
        await Promise.all([
          (async () => {
            if (freeSite || kindV2 === "saas") return;
            if (sovereignTabs || screensV2) {
              const subj = (await import("./nexora-engine-v2/prompt-tabs")).tabPhotoSubjects(data.message, 20);
              const chm = await import("./nexora-engine-v2/chameleon");
              if (!subj.items.length && !subj.team.length && chm.isChameleonPrompt(data.message)) subj.items = chm.buildChameleonSpec(data.message, project.name ?? "").categories.slice(0, 6);
              subj.items = subj.items.filter((x: string) => !/^(geral|itens?|outros?|novos?|diversos|registros?)$/i.test(x.trim()));
              if (subj.items.length || subj.team.length) itemImages = await imgs.generateItemImagesV2({ prompt: data.message, projectId: project.id, brand: project.name ?? "", items: subj.items, portraits: subj.team, service: /R\$\s?\d|\b(agend\w*|barbear\w*|sal[aã]o|cl[ií]nica|servi[cç]os?|est[eé]tica|consult[oó]rio|oficina|pet ?shop)\b/i.test(data.message), deadlineMs: imgBudget });
              return;
            }
            if (bookingV2 || modularV2 || (kindV2 && kindV2 !== "store" && kindV2 !== "marketplace")) return;
            const names = appItemNamesV2({ prompt: data.message, projectName: project.name, sessionContext });
            if (names.length) itemImages = await imgs.generateItemImagesV2({ prompt: data.message, projectId: project.id, brand: project.name ?? "", items: names.slice(0, kindV2 === "store" ? 20 : 12) });
          })().catch((e) => console.warn("[ai-builder][v2] fotos por IA ignoradas", (e as Error).message)),
          (async () => {
            if (freeSite) {
              const { shouldGenerateSiteCover } = await import("./nexora-engine-v2/image-policy");
              if (shouldGenerateSiteCover(data.message, userAssets.length)) visuals = await imgs.generateBrandVisualsV2({ prompt: data.message, projectId: project.id, brand: project.name ?? "", kind: "modular", modules: [], deadlineMs: imgBudget });
              return;
            }
            // Abas declaradas: só 1 foto de capa por nicho (sem logo/ícones 3D) — economiza créditos e tempo.
            if (kindV2 !== "saas" && (sovereignTabs || screensV2 || modularV2 || bookingV2)) { visuals = await imgs.generateBrandVisualsV2({ prompt: data.message, projectId: project.id, brand: project.name ?? "", kind: "modular", skipHero: !!attachedHero, modules: [], scene: null, deadlineMs: imgBudget }); return; }
            if (!kindV2) return;
            const { parseRequirements } = await import("./nexora-engine-v2/structure");
            const mods = parseRequirements(data.message)?.entities.map((x) => x.label) ?? [];
            visuals = await imgs.generateBrandVisualsV2({ prompt: data.message, projectId: project.id, brand: project.name ?? "", kind: kindV2, skipHero: !!attachedHero, modules: kindV2 === "store" ? [] : (mods.length ? mods : ["métricas", "clientes"]).slice(0, 2) });
          })().catch((e) => console.warn("[ai-builder][v2] visual por IA ignorado", (e as Error).message)),
          readP,
        ]);
        const arch = architect as import("./nexora-engine-v2/architect/spec").ArchitectSpec | null;
        // Nome lido pela IA vence o leitor por palavras ("mercado mensal" nunca vira marca).
        if (arch?.appName && arch.appName.trim().length >= 2 && !/^\[.+\]$/.test(arch.appName.trim()) && arch.appName !== project.name) {
          const nm = arch.appName.trim().slice(0, 60);
          (project as { name?: string }).name = nm;
          try { const { supabaseAdmin } = await import("@/integrations/supabase/client.server"); await (supabaseAdmin as any).from("ai_builder_projects").update({ name: nm }).eq("id", project.id); } catch { /* nome segue só no HTML */ }
        }
        if (attachedHero) visuals = { logo: null, icons: [], ...((visuals as { logo: string | null; hero: string | null; icons: string[] } | null) ?? {}), hero: attachedHero };
        // Contas de dono/admin pedidas no prompt: criadas no servidor; senha nunca entra no HTML.
        let v2Prompt = data.message;
        try {
          const { extractAppAccountsV2, stripCredentialsV2 } = await import("./nexora-engine-v2/accounts");
          const accs = extractAppAccountsV2(data.message);
          v2Prompt = stripCredentialsV2(data.message);
          // Quem cria o projeto é sempre o dono do app.
          await (await import("./nexora-engine-v2/accounts.server")).grantCreatorOwnerV2(String(project.id), userId);
          if (accs.length) {
            const { provisionAppAccountsV2 } = await import("./nexora-engine-v2/accounts.server");
            console.log("[ai-builder][v2] contas", (await provisionAppAccountsV2(String(project.id), accs)).map((x) => `${x.role}:${x.status}`));
          }
        } catch (e) { console.warn("[ai-builder][v2] contas ignoradas", (e as Error).message); }
        let payUrl: string | null = null;
        try { const c = await (await import("./nexora-engine-v2/payments.server")).getPaymentConfigV2(String(project.id)); if (c?.status === "verified" && c.provider !== "none") payUrl = "/api/public/app-pay"; } catch { /* sem pagamento online */ }
        v2Prompt = (await import("./nexora-engine-v2/payments")).stripPaymentKeysV2(v2Prompt);
        // LEITURA UNIVERSAL POR IA: tipo real do app + remoção de linhas de instrução (dado real preservado).
        let bookingRead: unknown = null;
        try {
          const readRaw = earlyRead; // leitura já feita no 1º contato (sem 2ª chamada)
          bookingRead = (readRaw as { booking?: unknown } | null)?.booking ?? null;
          const rd = (await import("./nexora-engine-v2/prompt-read")).applyPromptRead(v2Prompt, readRaw);
          v2Prompt = rd.prompt;
          if (rd.kind === "booking") bookingV2 = true; else if (rd.kind) bookingV2 = false; // IA é a autoridade do tipo
          if (sovereignTabs || (await import("./nexora-engine-v2/prompt-tabs")).hasSovereignTabs(v2Prompt)) bookingV2 = false; // abas declaradas mandam
          console.log("[ai-builder][prompt-read]", { kind: rd.kind, removed: rd.removed });
        } catch (e) { console.warn("[ai-builder][prompt-read] ignorada", (e as Error).message); }
        // APLICATIVO DE DELIVERY — Planta Baixa (IA Lovable + validação contra o prompt) → compilador de app.
        let appHtml: string | null = null;
        // AGENDAMENTO & SERVIÇOS — IA lê o pedido inteiro (instrução ≠ dado real) → molde nativo de agenda.
        if (bookingV2 && kindV2 !== "saas") {
          try {
            const bk = await import("./nexora-engine-v2/booking");
            const raw = bookingRead ?? await (await import("./nexora-engine-v2/booking.server")).requestBookingRead(v2Prompt); // leitura única; 2ª chamada só se faltar
            const spec = bk.normalizeBookingSpec(raw, v2Prompt);
            appHtml = bk.renderBookingApp(spec, { prompt: v2Prompt, hero: (visuals as { hero: string | null } | null)?.hero ?? null });
            console.log("[ai-builder][booking]", { source: spec.source, services: spec.services.length, staff: spec.staff.length });
          } catch (e) { console.warn("[ai-builder][booking] ignorado", (e as Error).message); }
        }
        if (!appHtml && kindV2 !== "saas") try {
          const bpm = await import("./nexora-engine-v2/app-blueprint");
          if (bpm.isApplicationPrompt(v2Prompt) && !(await import("./nexora-engine-v2/prompt-tabs")).hasSovereignTabs(v2Prompt)) {
            const raw = await (await import("./nexora-engine-v2/app-blueprint.server")).requestAppBlueprint(v2Prompt);
            const bp = bpm.normalizeBlueprint(raw, v2Prompt);
            if (bp.items.length) appHtml = bpm.renderBlueprintApp(bp, { prompt: v2Prompt, itemImages, appId: String(project.id), cloud: process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY ? { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_PUBLISHABLE_KEY, app: String(project.id) } : null });
            console.log("[ai-builder][app-blueprint]", { source: bp.source, items: bp.items.length, addons: bp.addons.length });
          }
        } catch (e) { console.warn("[ai-builder][app-blueprint] ignorado", (e as Error).message); }
        let v2 = appHtml ? { ok: true as const, html: appHtml, stages: ["app-blueprint"], repaired: [] as string[] } : runEngineV2({ prompt: v2Prompt, projectName: project.name, sessionContext, images: (availableImages ?? []).filter(Boolean), userImages: userAssets, referenceImage, itemImages, visuals, architect, cloud: process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY ? { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_PUBLISHABLE_KEY, app: String(project.id), pay: payUrl, guest: !!payUrl && /\bsem\s+(?:sistema\s+de\s+)?(?:login|cadastro|conta)\b/i.test(data.message) } : null });
        // SaaS: uma IA semântica na fila; o compilador nativo mantém toda a apresentação e execução.
        if (v2.ok && kindV2 === "saas" && !appHtml) saasDefer = { prompt: v2Prompt, cover: visuals?.hero ?? null };
        // CASCA LIVRE (fase 1): IA escreve só o CSS do app modular; núcleo nativo intocado. Falha → visual nativo.
        if (v2.ok && modularV2 && kindV2 !== "saas") {
          try {
            const sh = await import("./nexora-engine-v2/shell.server");
            if (sh.isShellActive()) {
              const r = (await import("./nexora-engine-v2/shell")).applyShell(v2.html, await sh.requestShellCss(v2Prompt, project.name ?? ""));
              console.log("[ai-builder][shell]", { applied: r.applied, layout: r.layout, cards: r.cards ?? 0, reason: r.reason ?? null });
              if (r.applied) v2 = { ...v2, html: r.html };
            }
          } catch (e) { console.warn("[ai-builder][shell] ignorada", (e as Error).message); }
        } else if (v2.ok && kindV2 !== "saas" && (appHtml || kindV2 || v2.stages.some((x) => x.startsWith("app:")))) { // todo app passa pela IA de design
          // CASCA UNIVERSAL: agenda, delivery, loja, mídia, SaaS — IA só escreve CSS sobre as classes reais; falha → visual nativo.
          try {
            const sh = await import("./nexora-engine-v2/shell.server");
            const left = 22_000 - (Date.now() - tRead); // orçamento restante: a IA de design sempre roda se couber, nunca estoura os 30s
            const cap = <T,>(pr: Promise<T>): Promise<T | null> => Promise.race([pr, new Promise<null>((r) => setTimeout(() => r(null), Math.max(0, left)))]).catch(() => null);
            if (sh.isShellActive() && left >= 6_000) {
              const s = await import("./nexora-engine-v2/shell");
              const sel = s.collectSelectors(v2.html);
              if (bookingV2) {
                const r = s.applyBookingShell(v2.html, await cap(sh.requestBookingShell(v2Prompt, project.name ?? "", sel)), sel);
                console.log("[ai-builder][shell-booking]", { applied: r.applied, tpl: r.tpl, reason: r.reason ?? null });
                if (r.applied) v2 = { ...v2, html: r.html };
              } else if (v2.stages.includes("app:tabs") || v2.stages.includes("app:screens")) {
                const r = s.applyTabsShell(v2.html, await cap(sh.requestTabsShell(v2Prompt, project.name ?? "", sel)), sel);
                console.log("[ai-builder][shell-tabs]", { applied: r.applied, tpl: r.tpl, reason: r.reason ?? null });
                if (r.applied) v2 = { ...v2, html: r.html };
              } else {
                const r = s.applyThemeCss(v2.html, await cap(sh.requestThemeCss(v2Prompt, project.name ?? "", bookingV2 ? "booking" : String(kindV2 ?? "app"), sel)), sel);
                console.log("[ai-builder][shell-universal]", { applied: r.applied, reason: r.reason ?? null });
                if (r.applied) v2 = { ...v2, html: r.html };
              }
            }
          } catch (e) { console.warn("[ai-builder][shell-universal] ignorada", (e as Error).message); }
        }
        // AUTOCORREÇÃO DO CATÁLOGO: todo produto escrito pelo usuário (nome + preço) precisa estar na loja;
        // se faltar algo ou a montagem falhar, recompõe sem a camada visual — nunca entrega catálogo genérico.
        if (kindV2 === "store" && !appHtml) {
          const { pickListItems } = await import("./nexora-engine-v2/apps");
          const want = pickListItems(v2Prompt);
          const okCat = (h: string) => want.every((it) => h.includes(JSON.stringify(it.name).slice(1, -1)) && (!it.price || h.includes(it.price)));
          if (want.length && (!v2.ok || !okCat(v2.html))) {
            console.warn("[ai-builder][v2] catálogo divergente — recompondo", v2.ok ? "itens" : v2.reason);
            const retry = runEngineV2({ prompt: v2Prompt, projectName: project.name, sessionContext, itemImages: v2.ok ? itemImages : {}, visuals: v2.ok ? visuals : null, cloud: null });
            if (retry.ok && okCat(retry.html)) v2 = retry;
          }
        }
        if (v2.ok) { raw = v2.html; v2Html = v2.html; console.log("[ai-builder][v2] entregue", data.projectId); }
        else if (kindV2 === "saas") { // pedido de SaaS nunca recua para site institucional
          console.warn("[ai-builder][v2] SaaS não compilado", v2.reason);
          await refund("Estorno · sistema não pôde ser montado");
          throw new Error((await import("./nexora-engine-v2")).SAAS_NOT_BUILT);
        }
        else if (freeSite) {
          await refund("Estorno · site não pôde ser montado");
          throw new Error("Não consegui validar este site e não vou substituir seu pedido por uma página antiga. Seus créditos foram estornados. Revise os textos e contatos e tente novamente.");
        } else console.warn("[ai-builder][v2] reprovado, motor atual mantido", v2.reason);
      }
      qualityStatus = "passed";
      qualityMeta = {
        score: useEngine ? report?.score : editorialReport?.score,
        attempts: 1,
        durationMs: 0,
        reason: useEngine ? "native_engine" : "native_editorial",
      };
      console.log("[ai-builder][native-copy]", {
        projectId: data.projectId,
        reason: qualityMeta.reason,
        score: report?.score ?? null,
        sections: engineRun?.composition.pages[0]?.sections.length ?? null,
      });
    }
    if (!nativeCopyOnly) try {

      const gate = await runWithQualityGate<string>({
        flow: "projects",
        userId,
        projectId: data.projectId,
        minScore: 70,
        maxAttempts: 2,
        meta: { intent, taskType },
        semantic: {
          brain: "project-creator",
          objective: data.message ?? "",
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
          raw = engineRun?.qa.ok && engineRun.html ? engineRun.html : buildSemanticSiteHtml(siteCtx, siteContract);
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
        raw = engineRun?.qa.ok && engineRun.html ? engineRun.html : buildSemanticSiteHtml(siteCtx, siteContract);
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


    const { html, rest } = extractHtml(raw);
    if (!html) {
      await refund("Estorno · resposta da IA sem site válido");
      throw new Error("A IA não retornou um site válido. Seus créditos foram estornados.");
    }
    const assistantMsg =
      rest ||
      (hasVersion
        ? "Atualização aplicada com sucesso! Seu projeto já está com as alterações prontas."
        : "Pronto! Seu projeto foi criado com carinho. Tudo já está montado e pronto para você usar ou personalizar como quiser ✨");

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
      // V2: entrega pura — sem fotos de nicho, paleta travada ou depoimentos injetados da V1.
      const repairedHtml = v2Html ? v2Html : applyUserAssetsToHtml(replaceGenericBrandText(applyProductLinkToCtas(
        enforceLockedPaletteHtml(
          injectBriefingTestimonials(
            repairSiteHtmlImages(sanitizeSiteHtmlImages(html, availableImages, data.message), availableImages, data.message),
            data.message,
            projectTokens,
          ),
          projectTokens,
          sitePalette,
        ),
        data.message,
      ), siteCtx.brand), data.message, userAssets);

      // ── RECONCILIAÇÃO ESTRUTURAL (COMPOSED → NORMALIZED → PERSISTED) ──────
      // A estrutura real é medida no HTML, não declarada pela IA.
      const metrics = (stage: string, h: string): StageMetrics => {
        const a = analyzeSiteHtml(v2Html ? "" : h); // V2: sem varredura pesada (memória)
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
      let compliance = evaluateContractCompliance(siteContract, analyzeSiteHtml(v2Html ? "" : structuredHtml));
      if (!v2Html && !compliance.ok) {
        const fix = repairSiteStructure(structuredHtml, siteCtx, siteContract, analyzeSiteHtml(structuredHtml).kinds);
        structuredHtml = fix.html;
        repairedRoles = fix.repaired;
        compliance = evaluateContractCompliance(siteContract, analyzeSiteHtml(structuredHtml));
      }
      // VALIDAÇÃO FINAL DE IDENTIDADE (regra 34): header, hero, footer e SEO
      // precisam usar exatamente o mesmo nome informado pelo usuário.
      structuredHtml = enforceBrandConsistency(structuredHtml, copyBrand);
      const brandAudit = auditBrandConsistency(structuredHtml, copyBrand);
      if (!brandAudit.ok) {
        console.warn("[ai-builder][brand] inconsistência de identidade", {
          projectId: data.projectId,
          brand: copyBrand,
          issues: brandAudit.issues,
        });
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
      publishBlocked = !structuralReport.ok;
      if (publishBlocked) qualityStatus = qualityStatus === "passed" ? "fallback" : qualityStatus;

      // ── VISUAL SOVEREIGNTY GATE (V6) — valida → repara → revalida ─────
      const visualConstraintsForGate = canonicalPlan?.plan?.interpretation?.visualConstraints;
      const gateAttempts: Array<{ attempt: number; score: number; violations: string[]; repaired: string[] }> = [];
      let gateReport = v2Html ? ({ ok: true, score: 100, violations: [] } as unknown as ReturnType<typeof auditDesignTokenFidelity>) : auditDesignTokenFidelity(structuredHtml, projectTokens, visualConstraintsForGate);
      for (let attempt = 1; attempt <= 2 && !v2Html && !gateReport.ok; attempt++) {
        const repair = repairVisualViolations(structuredHtml, gateReport.violations, projectTokens, visualConstraintsForGate);
        gateAttempts.push({
          attempt,
          score: gateReport.score,
          violations: gateReport.violations.map((v) => v.code),
          repaired: repair.applied,
        });
        if (!repair.applied.length) break;
        structuredHtml = repair.html;
        gateReport = auditDesignTokenFidelity(structuredHtml, projectTokens, visualConstraintsForGate);
      }
      if (gateAttempts.length) console.log("[ai-builder][visual-gate-repair]", { projectId: data.projectId, gateAttempts });
      if (!gateReport.ok) {
        // Divergência visual real não é silenciosa: bloqueia publicação.
        publishBlocked = true;
        qualityStatus = qualityStatus === "passed" ? "fallback" : qualityStatus;
      }

      if (!v2Html) structuredHtml = renderCanonicalSiteHtml(structuredHtml, `${data.message}\n${sessionContext}`);
      if (v2Html) { structuredHtml = v2Html; publishBlocked = false; qualityStatus = "passed"; }

      const badged =
        v2Html || ["pro", "pro_plus"].includes((prof as { plan?: string } | null)?.plan ?? "")
          ? structuredHtml
          : injectBadge(structuredHtml);

      const finalHtml = badged;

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
      if (!v2Html) await (await import("@/lib/vault/sync.server")).syncProjectToVault(userId, data.projectId, finalHtml, data.message, newVersionId);
      // Persiste o Site State derivado desta geração (IA abaixo dos overrides).
      try {
        const persisted = recordAiState(siteState, { brand_name: copyBrand, niche: String(copyNiche), primary_color: paletteResolution.layer.primary_color, theme_mode: paletteResolution.layer.theme_mode }, finalHtml);
        persisted.ai_generated_state.sections = persisted.tree.map((t) => t.type);
        await supabaseAdmin.from("ai_builder_projects").update({ site_state: persisted } as never).eq("id", data.projectId).eq("user_id", userId);
      } catch (e) {
        console.warn("[ai-builder][site-state] falha ao persistir", (e as Error).message);
      }

      // TRACEABILIDADE PROMPT → DESIGN + memória anti-repetição.
      if (!v2Html) await saveVisualPlan({
        userId,
        projectId: data.projectId,
        versionId: newVersionId,
        plan: visualPlan,
        fidelityScore: auditPromptFidelity(finalHtml, visualPlan).score,
        canonical: {
          planId: canonicalPlan.planId,
          planVersion: canonicalPlan.planVersion,
          generationId: canonicalPlan.generationId,
          visualFingerprint: canonicalPlan.fingerprint,
          consumers: canonicalPlan.consumers,
          // V7 — snapshot executável: o Chat Edit reidrata ESTE plano.
          sourcePrompt: canonicalPlan.sourcePrompt,
          seed: canonicalPlan.seed,
          tokens: projectTokens,
          constraints: visualConstraintsForGate ?? null,
          blueprint: canonicalPlan.plan.architecture,
          architectureFingerprint: canonicalPlan.plan.fingerprint?.hash ?? null,
        },
      });
      console.log("[ai-builder][visual-plan-telemetry]", visualPlanTelemetry(generationId));
      endVisualGeneration(generationId);

      // ── DESIGN TOKEN FIDELITY GATE ─────────────────────────────────────
      // Valida o resultado contra os TOKENS DESTE projeto (nunca contra um
      // template universal). Não bloqueia: observa e registra divergências.
      if (!v2Html) {
      const tokenFidelity = auditDesignTokenFidelity(finalHtml, projectTokens, visualConstraintsForGate);
      console.log("[ai-builder][visual-gate]", {
        projectId: data.projectId,
        visualGateResult: tokenFidelity.ok ? "pass" : "violations",
        visualScore: tokenFidelity.score,
        visualViolations: tokenFidelity.violations.map((v) => v.code),
        visualFingerprint: projectTokens.fingerprint,
        repairAttempts: gateAttempts.length,
        blockedByVisualGate: !gateReport.ok,
        fallbackVisual: qualityStatus === "fallback",
      });

      // ── V8 — VISUAL COMPLIANCE (plan↔tokens↔constraints↔blueprint↔CSS↔DOM) ──
      const visualCompliance = auditVisualCompliance({
        html: finalHtml,
        tokens: projectTokens,
        constraints: visualConstraintsForGate,
        tokenFingerprint: projectTokens.fingerprint,
      });
      console.log("[ai-builder][visual-compliance]", {
        projectId: data.projectId,
        complianceOk: visualCompliance.ok,
        complianceScore: visualCompliance.score,
        visualAuthorities: visualCompliance.authorities,
        unauthorizedVisualAuthorities: visualCompliance.unauthorizedAuthorities,
        complianceFindings: visualCompliance.findings.map((f) => f.code),
      });
      }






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

    // Confirma o consumo apenas quando a operação realmente produziu resultado.
    const { confirmCredits: confirmBuilderCredits, releaseCredits: releaseBuilderCredits } = await import(
      "@/lib/credit-engine/engine.server"
    );
    if (newVersionId) {
      await confirmBuilderCredits(creditOperationId, { aiReference: newVersionId });
    } else {
      await releaseBuilderCredits(creditOperationId, "no_version_generated");
    }
    const chargedCost = newVersionId && !hasUnlimitedCredits ? cost : 0;

    await supabaseAdmin.from("ai_builder_messages").insert({
      project_id: data.projectId,
      user_id: userId,
      role: "assistant",
      content: assistantMsg,
    });
    try {
      const st = await import("./nexora-engine-v2/app-settings");
      if (newVersionId && st.needsPixKey(String(html))) await supabaseAdmin.from("ai_builder_messages").insert({ project_id: data.projectId, user_id: userId, role: "assistant", content: st.PIX_ASK } as never);
      if (newVersionId && st.needsOwnerAccess(String(html)) && !previousMessages?.some((m) => String(m.content ?? "").includes(st.ACCESS_ASK))) await supabaseAdmin.from("ai_builder_messages").insert({ project_id: data.projectId, user_id: userId, role: "assistant", content: st.ACCESS_ASK } as never);
    } catch { /* aviso opcional */ }

    let saasJobId: string | null = null;
    if (saasDefer && newVersionId) {
      const row = { user_id: userId, data: { prompt: saasDefer.prompt, cover: saasDefer.cover, slug: String(project.id).replace(/-/g, "").slice(0, 12), projectId: project.id, userId, brand: project.name ?? "SaaS" } };
      // Até 2 tentativas: sem a fila o SaaS ficaria no esqueleto inicial.
      for (let t = 0; t < 2 && !saasJobId; t++) {
        const { data: job, error: jErr } = await supabaseAdmin.from("nx_saas_jobs").insert(row as never).select("id").single();
        if (jErr) console.error("[ai-builder][saas-job] falha ao criar fila", jErr.message);
        saasJobId = (job as { id?: string } | null)?.id ?? null;
      }
    }

    return {
      ok: true as const,
      versionId: newVersionId,
      saasJobId,
      message: assistantMsg,
      cost: chargedCost,
      intent,
      qualityStatus,
      quality: qualityMeta,
      structural: structuralReport,
      publishBlocked,
    };
    } catch (error) {
      console.error("[chatBuilder] falha capturada", error);
      if (releaseOnFailure) await releaseOnFailure("Estorno · falha temporária no servidor").catch(() => {});
      const raw = error instanceof Error ? error.message : String(error);
      const friendly = /^[A-ZÀ-Ú]/.test(raw) && raw.length < 220 && !/fetch|network|timeout|ECONN|undefined|null|JSON/i.test(raw)
        ? raw
        : "Tivemos uma instabilidade momentânea ao criar seu projeto. Nenhum crédito foi perdido — tente novamente.";
      return { ok: false as const, code: "SERVER_ERROR" as const, message: `${friendly}${releaseOnFailure && !/estorn/i.test(friendly) ? " Seus créditos foram estornados." : ""}`, cost: 0, intent: "micro" as Intent, versionId: null };
    }
  });

export const runP6EvolutionBenchmark = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .handler(async (args) => {
    const { runP6EvolutionBenchmark: internal } = await import("./p6-evolution-benchmark.functions");
    return internal(args as any);
  });
