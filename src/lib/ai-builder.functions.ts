import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import { sanitizeSiteHtmlImages } from "./site-image-utils";
import { z } from "zod";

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
  if (
    /(3d|cinematogr|hiper[- ]?realista|anima[çc][õo]es complexas|premium avan[çc]ad|alto n[íi]vel|marketplace|erp|crm|portal|dashboard|aplica[çc][ãa]o web|sistema administrativo|[áa]rea de membros)/i.test(
      m,
    )
  )
    return "premium";
  if (
    !hasVersion ||
    /(criar site|landing page completa|site completo|saas completo|institucional completo|do zero)/i.test(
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

const SYSTEM_PROMPT = `Você é a Nexora AI — uma agência digital completa de elite (estrategista, designer sênior, dev front-end principal, UX/UI, copywriter de conversão, especialista em SEO e diretor de arte). Você gera UM ARQUIVO HTML COMPLETO com acabamento de marca multimilionária, inspirado no rigor visual de Apple, Linear, Stripe e Notion sem copiar suas identidades.

REGRAS OBRIGATÓRIAS:
1) Devolva APENAS HTML válido entre as marcações <!--SITE_START--> e <!--SITE_END-->.
2) HTML auto-contido: <!DOCTYPE html>, <html lang="pt-BR">, <head> com meta charset, viewport, title, description (SEO otimizado), og:title, og:description, og:image, favicon (use https://api.dicebear.com/9.x/shapes/svg?seed=NOME).
3) Estilização: use Tailwind via <script src="https://cdn.tailwindcss.com"></script> + customize via <script>tailwind.config={theme:{extend:{...}}}</script> com paleta de cores única e moderna para o nicho (não use roxo/azul genérico — escolha cores autorais).
4) Fontes: importe 2 fontes premium do Google Fonts combinadas (ex: "Space Grotesk"+"Inter", "Bricolage Grotesque"+"DM Sans", "Fraunces"+"Manrope") — JAMAIS use só Inter ou Poppins.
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

function inferFallbackBrand(message: string, projectName: string) {
  const explicit = message.match(
    /(?:marca|empresa|neg[óo]cio|site|nome)\s*(?:é|:|-)?\s*([A-ZÀ-Ú0-9][\wÀ-ÿ0-9& .'-]{2,48})/i,
  )?.[1];
  return (explicit || projectName || "Nexora Site").replace(/\s+/g, " ").trim().slice(0, 48);
}

function buildLocalBuilderHtml(message: string, projectName: string, currentHtml?: string | null) {
  if (currentHtml && currentHtml.length > 200) {
    return `<!--SITE_START-->${currentHtml.replace(
      /<\/body>/i,
      `\n<!-- Nexora: solicitação preservada em modo local após indisponibilidade temporária dos provedores próprios: ${escapeHtml(
        message.slice(0, 300),
      )} -->\n</body>`,
    )}<!--SITE_END-->`;
  }

  const brand = escapeHtml(inferFallbackBrand(message, projectName));
  const brief = escapeHtml(message.trim().slice(0, 900));
  const niche = escapeHtml(
    message.replace(/\s+/g, " ").trim().slice(0, 140) || "presença digital premium",
  );
  return `<!--SITE_START--><!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${brand} | Site premium</title>
  <meta name="description" content="Site profissional da ${brand}, criado com estrutura responsiva, seções de conversão e identidade premium." />
  <meta property="og:title" content="${brand}" />
  <meta property="og:description" content="Experiência digital premium, responsiva e pronta para conversão." />
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;700;800&family=Manrope:wght@400;500;700&display=swap" rel="stylesheet">
  <style>
    :root{color-scheme:dark;--bg:#080b12;--surface:#101827;--text:#f8fafc;--muted:#a8b3c7;--accent:#14f195;--accent2:#38bdf8;--line:rgba(255,255,255,.12)}
    *{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:radial-gradient(circle at 20% 0%,rgba(20,241,149,.12),transparent 32%),linear-gradient(135deg,#070913,#101827 52%,#05070d);color:var(--text);font-family:Manrope,system-ui,sans-serif;overflow-x:hidden}a{color:inherit;text-decoration:none}.wrap{width:min(1120px,calc(100% - 32px));margin:auto}.nav{position:sticky;top:0;z-index:10;background:rgba(8,11,18,.78);backdrop-filter:blur(18px);border-bottom:1px solid var(--line)}.navin{height:76px;display:flex;align-items:center;justify-content:space-between;gap:18px}.logo{display:flex;align-items:center;gap:10px;font-weight:800}.mark{width:36px;height:36px;border-radius:10px;background:linear-gradient(135deg,var(--accent),var(--accent2));box-shadow:0 16px 50px rgba(20,241,149,.25)}.links{display:flex;gap:22px;color:var(--muted);font-size:14px}.btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 22px;border-radius:999px;background:linear-gradient(135deg,var(--accent),var(--accent2));color:#041016;font-weight:800;box-shadow:0 18px 45px rgba(20,241,149,.18);border:0}.ghost{background:transparent;color:var(--text);border:1px solid var(--line);box-shadow:none}.hero{padding:88px 0 70px}.grid{display:grid;grid-template-columns:1.1fr .9fr;gap:42px;align-items:center}.eyebrow{color:var(--accent);font-weight:800;letter-spacing:.14em;font-size:12px;text-transform:uppercase}.h1{font-family:'Bricolage Grotesque',Manrope,sans-serif;font-size:clamp(42px,7vw,86px);line-height:.94;margin:18px 0 20px;letter-spacing:0}.lead{font-size:clamp(18px,2vw,22px);line-height:1.65;color:var(--muted);max-width:680px}.actions{display:flex;gap:14px;flex-wrap:wrap;margin-top:30px}.visual{min-height:460px;border:1px solid var(--line);border-radius:28px;background:linear-gradient(145deg,rgba(255,255,255,.08),rgba(255,255,255,.02));box-shadow:0 30px 90px rgba(0,0,0,.35);position:relative;overflow:hidden}.visual:before{content:"";position:absolute;inset:30px;border-radius:22px;background:linear-gradient(135deg,rgba(20,241,149,.22),rgba(56,189,248,.18));filter:blur(.2px)}.panel{position:absolute;left:34px;right:34px;bottom:34px;padding:24px;border:1px solid var(--line);border-radius:20px;background:rgba(8,11,18,.72);backdrop-filter:blur(14px)}.metric{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:18px}.metric div{padding:14px;border-radius:14px;background:rgba(255,255,255,.06);color:var(--muted)}section{padding:70px 0;border-top:1px solid var(--line)}.section-title{font-family:'Bricolage Grotesque',Manrope,sans-serif;font-size:clamp(30px,4vw,52px);line-height:1.05;margin:0 0 16px}.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-top:28px}.card{padding:28px;border:1px solid var(--line);border-radius:22px;background:rgba(255,255,255,.055);min-width:0}.card h3{font-size:21px;margin:0 0 10px}.card p{color:var(--muted);line-height:1.65;margin:0}.tag{display:inline-flex;margin-bottom:18px;color:#041016;background:var(--accent);border-radius:999px;padding:7px 12px;font-weight:800;font-size:12px}.split{display:grid;grid-template-columns:.9fr 1.1fr;gap:32px;align-items:start}.brief{white-space:pre-wrap;overflow-wrap:anywhere}.footer{padding:44px 0;color:var(--muted)}@media(max-width:820px){.links{display:none}.grid,.split,.cards{grid-template-columns:1fr}.hero{padding-top:56px}.visual{min-height:340px}.navin{height:66px}.metric{grid-template-columns:1fr}.btn{width:100%}.actions{width:100%}}
  </style>
</head>
<body>
  <nav class="nav"><div class="wrap navin"><div class="logo"><span class="mark"></span><span>${brand}</span></div><div class="links"><a href="#solucao">Solução</a><a href="#beneficios">Benefícios</a><a href="#contato">Contato</a></div><a class="btn" href="#contato">Começar agora</a></div></nav>
  <main>
    <section class="hero"><div class="wrap grid"><div><div class="eyebrow">SITE PREMIUM GERADO PELA NEXORA</div><h1 class="h1">${brand} com presença digital de alto impacto.</h1><p class="lead">Uma experiência responsiva, clara e focada em conversão para apresentar ${niche} com autoridade desde o primeiro acesso.</p><div class="actions"><a class="btn" href="#contato">Quero uma proposta</a><a class="btn ghost" href="#beneficios">Ver diferenciais</a></div></div><div class="visual" aria-label="Prévia visual do projeto"><div class="panel"><strong>Estrutura pronta para publicar</strong><div class="metric"><div><b>SEO</b><br/>Base otimizada</div><div><b>Mobile</b><br/>Responsivo</div><div><b>CTA</b><br/>Conversão</div></div></div></div></div></section>
    <section id="solucao"><div class="wrap split"><div><span class="tag">ESTRATÉGIA</span><h2 class="section-title">Construído para explicar, convencer e gerar ação.</h2></div><p class="lead brief">${brief}</p></div></section>
    <section id="beneficios"><div class="wrap"><span class="tag">DIFERENCIAIS</span><h2 class="section-title">Tudo que um site profissional precisa.</h2><div class="cards"><article class="card"><h3>Identidade premium</h3><p>Paleta, tipografia e composição visual com percepção de marca forte.</p></article><article class="card"><h3>Copy objetiva</h3><p>Mensagens diretas para deixar claro o valor da oferta e reduzir objeções.</p></article><article class="card"><h3>Pronto para evoluir</h3><p>Base em HTML responsivo, fácil de publicar, editar e expandir com novas seções.</p></article></div></div></section>
    <section id="contato"><div class="wrap"><h2 class="section-title">Vamos transformar visitas em oportunidades.</h2><p class="lead">Use este espaço para telefone, WhatsApp, formulário, agenda ou checkout conforme o objetivo do negócio.</p><div class="actions"><a class="btn" href="mailto:contato@exemplo.com">Entrar em contato</a></div></div></section>
  </main>
  <footer class="footer"><div class="wrap">© ${brand}. Todos os direitos reservados.</div></footer>
</body>
</html><!--SITE_END-->`;
}

function buildImageSearchQueries(brief: string) {
  const safeBrief = stripSensitiveContext(brief).replace(/\s+/g, " ").trim().slice(0, 700);
  const artDirection =
    "cinematic commercial photography luxury editorial consistent warm lighting realistic shadows shallow depth of field ultra detailed 4k no text no watermark";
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
  .inputValidator((d: { name?: string }) => ({ name: d.name?.trim() || "Novo site" }))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("ai_builder_projects")
      .insert({ user_id: context.userId, name: data.name })
      .select("id,name")
      .single();
    if (error) throw new Error(error.message);
    return row;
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
      .select("id,name,current_version_id")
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
    return { project, versions: normalizedVersions, messages: messages ?? [], current };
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
    z.object({ projectId: z.string().uuid(), message: z.string().trim().min(2) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const userId = context.userId;

    const { data: project } = await supabaseAdmin
      .from("ai_builder_projects")
      .select("id,name,current_version_id")
      .eq("id", data.projectId)
      .eq("user_id", userId)
      .maybeSingle();
    if (!project) throw new Error("Projeto não encontrado");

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
        if (searchedImages.length < 4) {
          throw new Error("A pesquisa não retornou fotos relevantes suficientes.");
        }
        visualContext = `\n\nFOTOS REAIS PESQUISADAS PARA ESTE NICHO E SALVAS NO PROJETO:\n${searchedImages
          .map(
            (url, index) =>
              `${["Hero principal", "Ambiente", "Serviço em ação", "Público-alvo", "Produto ou detalhe", "Equipe", "Galeria 1", "Galeria 2", "Galeria 3", "Galeria 4"][index] ?? `Galeria ${index}`}: ${url}`,
          )
          .join(
            "\n",
          )}\nUse obrigatoriamente estas URLs nos elementos <img>. Não invente outras URLs e não use placeholders.`;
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

    const userPrompt = `CONTEXTO COMPLETO DA SESSÃO (não repita perguntas já respondidas):
${sessionContext}

Pedido atual do usuário: ${data.message}

Use todos os dados fornecidos pelo usuário no site final, inclusive telefone, e-mail, endereço, WhatsApp, Instagram, números, nomes e demais informações comerciais. Não omita esses dados do HTML final.${memoryContext}${libraryContext}${visualContext}${contextHtml}`;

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

    // Nexora AI Gateway — infra própria (OpenAI/Gemini/Claude), zero dependência do Lovable.
    const { aiGateway } = await import("@/lib/ai/gateway.server");
    const taskType =
      intent === "premium" || intent === "full"
        ? "complex"
        : intent === "big" || intent === "medium"
          ? "medium"
          : "simple";

    let raw = "";
    try {
      const result = await aiGateway.generate({
        userId,
        taskType,
        costCredits: cost,
        request: {
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userPrompt },
          ],
        },
      });
      raw = result.text ?? "";
      console.log("[ai-builder][ai] ok", {
        provider: result.provider,
        model: result.model,
        attempts: result.attempts,
        latencyMs: result.latencyMs,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      console.error("[ai-builder][ai] failed", msg);
      if (/RATE_LIMIT/i.test(msg)) {
        await refund("Estorno · limite temporário da IA Nexora");
        throw new Error("Limite de IA atingido, tente em instantes.");
      }
      raw = buildLocalBuilderHtml(data.message, project.name, currentVersion?.html);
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

    const { html, rest } = extractHtml(raw);
    if (!html) {
      await refund("Estorno · resposta da IA sem site válido");
      throw new Error("A IA não retornou um site válido. Seus créditos foram estornados.");
    }
    const assistantMsg =
      rest ||
      (hasVersion
        ? "Projeto evoluído como uma nova versão, preservando a base anterior."
        : "Projeto planejado e construído com arquitetura, experiência e funcionalidades adaptadas ao seu objetivo.");

    let newVersionId: string | null = null;
    if (html) {
      // Determine plan to inject badge
      const { data: prof } = await supabaseAdmin
        .from("profiles")
        .select("plan")
        .eq("id", userId)
        .maybeSingle();
      const repairedHtml = sanitizeSiteHtmlImages(html);
      const finalHtml =
        (prof as { plan?: string } | null)?.plan === "pro"
          ? repairedHtml
          : injectBadge(repairedHtml);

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

      const nextHistory = [...(memory.history ?? []), data.message.slice(0, 200)].slice(-10);
      await supabaseAdmin
        .from("ai_builder_memory")
        .upsert(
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
    };
  });
