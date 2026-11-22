import { pickAccentHex } from "./app-blueprint";
/**
 * Gerador da Casca Livre via Lovable AI Gateway.
 * Fase 2: devolve CSS + HTML livre da tela inicial (com encaixes nativos). Falha → null (visual nativo).
 * Ligado apenas com NEXORA_SHELL_V1="1".
 */
import { createOpenAI } from "@ai-sdk/openai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { streamText, Output } from "ai";
import { z } from "zod";
import { parseSaasBlocks } from "./saas/blocks";
import { CARD_KINDS, CARD_TOKENS, SHELL_SELECTORS, SHELL_SLOTS, type ShellOutput } from "./shell";

export function isShellActive(): boolean {
  return process.env["NEXORA_SHELL_V1"] === "1";
}

const schema = z.object({ css: z.string(), layout: z.string(), cards: z.object(Object.fromEntries(CARD_KINDS.map((k) => [k, z.string()])) as Record<(typeof CARD_KINDS)[number], z.ZodString>) });

export async function requestShellCss(prompt: string, brand: string): Promise<ShellOutput | null> {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) return null;
  try {
    const openai = createOpenAI({ baseURL: "https://ai.gateway.lovable.dev/v1", apiKey: key, headers: { "Lovable-API-Key": key, "X-Lovable-AIG-SDK": "vercel-ai-sdk" } });
    const result = streamText({
      model: openai.responses("openai/gpt-6-astra"),
      maxRetries: 0,
      system: `Você é diretor de arte de apps mobile premium. Crie uma identidade visual e uma DISPOSIÇÃO DE TELA únicas para o app descrito. Responda dois campos:
1) "layout": HTML da tela inicial (sem <html>/<body>). Use só div, section, header, aside, article, h2, h3, p, span, strong, em, small, ul, li, figure, hr, br, com atributos class/aria-*/role. Posicione livremente estes encaixes nativos (cada um no máximo uma vez, sempre vazio): ${SHELL_SLOTS.map((s) => `<nx-slot name="${s}"></nx-slot>`).join(" ")}. O encaixe "list" é obrigatório. top=saudação, hero=capa, days=dias, prog=progresso, list=tarefas do dia, timer=cronômetro. Crie grids, colunas, faixas, cartões assimétricos, rótulos e títulos de seção próprios com classes iniciadas em "x-". Texto só derivado do pedido: nunca invente números, depoimentos, preços ou dados. Proibido script, eventos, links, imagens, formulários.
2) "css": CSS puro (sem comentários, @import, url externa ou fontes externas) usando seus seletores ".x-*" e estes do núcleo: ${SHELL_SELECTORS.join(", ")}. Variáveis em :root: --bg --fg --card --bd --mu --ac. Gradientes, sombras, raios, tipografia, microanimações. Nunca esconda ou mova .m-nav; toque ≥44px; contraste legível; largura máxima 520px mobile. Máx. 10000 caracteres; não escreva reset, box-sizing nem regras básicas de body (o núcleo já tem) — gaste tudo no acabamento visual. PADRÃO EMPRESARIAL obrigatório: profundidade em 3 camadas (fundo, superfície do cartão, cartão elevado — tons próximos e distintos); bordas finas translúcidas (1px, ~6–8% de opacidade) com sombra suave difusa; selos/pílulas translúcidos para duração, categoria e status; hierarquia tipográfica forte (título 800 com letter-spacing negativo, rótulos pequenos em caixa alta espaçada, legenda suave); espaçamento em múltiplos de 8px; estados :active com transform:scale(.98) e transições de 120–200ms; nenhum bloco cinza liso sem hierarquia.
3) "cards": desenhe a ANATOMIA de cada tipo de cartão (${CARD_KINDS.join(", ")}) como HTML livre e único (mesmas tags + button). Use os marcadores ${CARD_TOKENS.map((t) => `{{${t}}}`).join(" ")} (name=título, detail=descrição, status, value=valor atual, check=rótulo do botão confirmar, done=classe quando concluído, scale=régua 0–10 nativa, bar=barra de água, ring=anel de progresso). Botões só com data-act: "open" (abre subtela), "check" (marca feito), "water" (+250 ml). Obrigatório: {{name}} em todos; task/dose → <button data-act="check">{{check}}</button>; water → data-act="water"; scale → {{scale}}; session/journal/goal → data-act="open". Nunca botão dentro de botão. Varie formato (faixa, tile, cartão com número gigante, linha do tempo) e estilize .x-* no css.`,
      prompt: `App: ${brand}\n${colorLock(prompt)}Pedido do dono:\n${prompt.slice(0, 4000)}`,
      output: Output.object({ schema }),
      providerOptions: { openai: { forceReasoning: true, reasoningEffort: "low", store: false, include: ["reasoning.encrypted_content"] } },
    });
    return await result.output;
  } catch (e) {
    console.warn("[shell] IA indisponível, visual nativo", (e as Error).message);
    return null;
  }
}

/** Casca Universal: IA desenha a identidade visual (CSS) de qualquer app nativo usando suas classes reais. */
/** Blindagem de cores: hex e cores em português do pedido viram regra obrigatória para a IA. */
function colorLock(prompt: string): string {
  const hex = [...new Set(String(prompt).match(/#[0-9a-f]{6}\b/gi) ?? [])].slice(0, 8);
  const acc = pickAccentHex(prompt);
  return acc || hex.length ? `CORES OBRIGATÓRIAS (não troque por outras): destaque/botões ${acc ?? hex[0]}${hex.length ? `; paleta citada ${hex.join(", ")}` : ""}.\n` : "";
}

export async function requestThemeCss(prompt: string, brand: string, kind: string, selectors: string[]): Promise<string | null> {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) return null;
  try {
    const openai = createOpenAI({ baseURL: "https://ai.gateway.lovable.dev/v1", apiKey: key, headers: { "Lovable-API-Key": key, "X-Lovable-AIG-SDK": "vercel-ai-sdk" } });
    const result = streamText({
      model: openai.responses("openai/gpt-6-astra"),
      maxRetries: 0,
      system: `Você é diretor de arte de apps mobile premium. Crie a identidade visual completa e única (tipo de app: ${kind}) para o negócio descrito, escrevendo CSS puro que estiliza estes seletores reais do app: ${selectors.join(", ")} (e body, :root, button, input). Sem comentários, @import, url externa ou fontes externas. Nunca esconda/mova a barra de navegação (seletores com "nav"); toque ≥44px; contraste legível; mobile até 520px. Máx. 10000 caracteres; não escreva reset, box-sizing nem regras básicas de body (o núcleo já tem) — gaste tudo no acabamento visual. PADRÃO EMPRESARIAL: profundidade em 3 camadas, bordas 1px translúcidas (~6–8%), sombras suaves, selos/pílulas translúcidos, tipografia forte (títulos 800, letter-spacing negativo, rótulos pequenos em caixa alta), espaçamento em múltiplos de 8px, :active scale(.98), transições 120–200ms. Cor citada no pedido prevalece. Defina em :root --nx-accent, --nx-accent2 e --nx-on-accent com a cor da marca. Responda só o CSS no campo css.`,
      prompt: `App: ${brand}\n${colorLock(prompt)}Pedido do dono:\n${prompt.slice(0, 4000)}`,
      output: Output.object({ schema: z.object({ css: z.string() }) }),
      providerOptions: { openai: { forceReasoning: true, reasoningEffort: "low", store: false, include: ["reasoning.encrypted_content"] } },
    });
    return (await result.output).css;
  } catch (e) {
    console.warn("[shell] tema IA indisponível, visual nativo", (e as Error).message);
    return null;
  }
}

/** Agendamento: IA escreve CSS + HTML livre do topo e dos cartões (serviço/profissional) com marcadores; núcleo faz os cliques. */
export async function requestBookingShell(prompt: string, brand: string, selectors: string[]): Promise<{ css: string; hero: string; service: string; staff: string } | null> {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) return null;
  try {
    const openai = createOpenAI({ baseURL: "https://ai.gateway.lovable.dev/v1", apiKey: key, headers: { "Lovable-API-Key": key, "X-Lovable-AIG-SDK": "vercel-ai-sdk" } });
    const result = streamText({
      model: openai.responses("openai/gpt-6-astra"),
      maxRetries: 0,
      system: `Você é diretor de arte de apps mobile premium de agendamento. Crie identidade visual E estrutura HTML únicas para o negócio descrito. Campos:
1) "hero": HTML do topo da tela inicial (fica dentro de <section class="hero">). Marcadores: {{brand}} (obrigatório), {{tagline}}, {{hours}}. Obrigatório um <button data-act="book">texto</button> para agendar.
2) "service": HTML de UM cartão de serviço (repetido pelo núcleo). Marcadores: {{name}} e {{price}} obrigatórios, {{minutes}}, {{category}}. Botões só com data-act="book" (agendar) ou data-act="detail" (ver detalhes); pelo menos um.
3) "staff": HTML de UM cartão de profissional, sem botões. Marcadores: {{name}} obrigatório, {{role}}, {{initials}} (iniciais para avatar).
0) "frame": MOLDURA da página inteira — você decide o layout (menu lateral, barra no topo, abas embaixo, painel dividido, faixa de marca, rodapé…) do jeito que combinar com o nicho. Marcadores obrigatórios {{nav}} (o núcleo coloca o menu) e {{main}} (o núcleo coloca o conteúdo de cada tela), cada um UMA vez; {{brand}} opcional. Sem botões.
8b) "auth": tela de ENTRAR/CRIAR CONTA do SaaS (card central premium do nicho: marca forte, frase curta de valor, selo de segurança). Marcadores {{logo}} (imagem da marca, pode vir vazio), {{brand}}, {{title}} obrigatório, {{sub}}, {{form}} obrigatório (o núcleo insere o formulário funcional pronto), {{demo}} (botão de demonstração pronto). Sem botões próprios, sem formulário, sem inputs. Proibido inventar selos, certificações, criptografia, números ou promessas (ex.: "AES-256", "LGPD", "99,9%"): só os marcadores e no máximo rótulos curtos neutros.
Tags permitidas: div, section, header, aside, article, h2, h3, p, span, strong, em, small, b, i, ul, li, figure, hr, br, button; atributos só class (iniciadas em "x-"), aria-*, role, data-act. Nunca botão dentro de botão. Nunca escreva textos com números, preços, depoimentos ou dados que não sejam marcadores. Proibido script, eventos, links, imagens.
4) "css": CSS puro (sem comentários, @import, url externa) para suas classes .x-* e estas do núcleo: ${selectors.join(", ")}. Variáveis :root --bg --fg --card --card2 --bd --mu --ac. Cor citada no pedido prevalece. Nunca esconda/mova seletores com "nav"; toque ≥44px; contraste legível; mobile até 520px. Máx. 10000 caracteres, sem reset. Padrão empresarial: 3 camadas de profundidade, bordas 1px translúcidas, sombras suaves, pílulas, tipografia forte, espaçamento múltiplo de 8px, :active scale(.98).`,
      prompt: `App: ${brand}\n${colorLock(prompt)}Pedido do dono:\n${prompt.slice(0, 4000)}`,
      output: Output.object({ schema: z.object({ css: z.string(), hero: z.string(), service: z.string(), staff: z.string() }) }),
      providerOptions: { openai: { forceReasoning: true, reasoningEffort: "low", store: false, include: ["reasoning.encrypted_content"] } },
    });
    return await result.output;
  } catch (e) {
    console.warn("[shell] agenda IA indisponível, visual nativo", (e as Error).message);
    return null;
  }
}

/** Abas declaradas: IA escreve CSS + HTML do topo e dos cartões (item/informação) com marcadores; núcleo faz troca de aba e ações. */
export async function requestTabsShell(prompt: string, brand: string, selectors: string[]): Promise<{ css: string; head: string; item: string; info: string } | null> {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) return null;
  try {
    const openai = createOpenAI({ baseURL: "https://ai.gateway.lovable.dev/v1", apiKey: key, headers: { "Lovable-API-Key": key, "X-Lovable-AIG-SDK": "vercel-ai-sdk" } });
    const result = streamText({
      model: openai.responses("openai/gpt-6-astra"),
      maxRetries: 0,
      abortSignal: AbortSignal.timeout(12_000), // atrasou → acabamento nativo; nunca estoura os 30s da borda
      system: `Você é diretor de arte de apps mobile premium. O app tem as abas que o dono declarou (o núcleo já monta abas e barra inferior). Crie identidade visual E estrutura HTML únicas. Campos:
1) "head": HTML do topo (dentro de <header>). Marcador {{brand}} obrigatório. Sem botões. Proibido inventar slogans, frases de efeito ou textos que não estejam no pedido; só nome e rótulos curtos.
2) "item": HTML de UM cartão de item com preço (repetido pelo núcleo em todas as abas). Marcadores {{name}} e {{price}} obrigatórios, {{detail}}, {{label}} (texto da ação: Reservar/Adicionar/Assinar). Obrigatório exatamente um <button data-act="go">{{label}}</button>.
3) "info": HTML de UM cartão informativo (texto sem preço). Marcador {{text}} obrigatório. Sem botões.
0) "frame": MOLDURA da página inteira — você decide o layout (menu lateral, barra no topo, abas embaixo, painel dividido, faixa de marca, rodapé…) do jeito que combinar com o nicho. Marcadores obrigatórios {{nav}} (o núcleo coloca o menu) e {{main}} (o núcleo coloca o conteúdo de cada tela), cada um UMA vez; {{brand}} opcional. Sem botões.
8b) "auth": tela de ENTRAR/CRIAR CONTA do SaaS (card central premium do nicho: marca forte, frase curta de valor, selo de segurança). Marcadores {{logo}} (imagem da marca, pode vir vazio), {{brand}}, {{title}} obrigatório, {{sub}}, {{form}} obrigatório (o núcleo insere o formulário funcional pronto), {{demo}} (botão de demonstração pronto). Sem botões próprios, sem formulário, sem inputs.
Tags permitidas: div, section, header, aside, article, h2, h3, p, span, strong, em, small, b, i, ul, li, figure, hr, br, button; atributos só class (iniciadas em "x-"), aria-*, role, data-act. Nunca botão dentro de botão. Nunca escreva números, preços ou dados fora dos marcadores. Proibido script, eventos, links, imagens.
4) "css": CSS puro (sem comentários, @import, url externa) para .x-* e estes do núcleo: ${selectors.join(", ")}. Cor citada no pedido prevalece. Nunca esconda/mova .m-nav; toque ≥44px; contraste legível; mobile até 520px. Máx. 10000 caracteres, sem reset. Padrão empresarial: 3 camadas de profundidade, bordas 1px translúcidas, sombras suaves, pílulas, tipografia forte, espaçamento múltiplo de 8px, :active scale(.98).`,
      prompt: `App: ${brand}\n${colorLock(prompt)}Pedido do dono:\n${prompt.slice(0, 4000)}`,
      output: Output.object({ schema: z.object({ css: z.string(), head: z.string(), item: z.string(), info: z.string() }) }),
      providerOptions: { openai: { forceReasoning: true, reasoningEffort: "low", store: false, include: ["reasoning.encrypted_content"] } },
    });
    return await result.output;
  } catch (e) {
    console.warn("[shell] abas IA indisponível, visual nativo", (e as Error).message);
    return null;
  }
}

/** SaaS: IA desenha topo, cartões (indicador, Kanban, plano) e CSS de painel premium; núcleo injeta dados e ações. */
export async function requestSaasShell(prompt: string, brand: string, selectors: string[], views: string[] = [], viewIds: string[] = []): Promise<{ css: string; head: string; kpi: string; kcard: string; plan: string; nav: string; rec: string; auth: string; ehead: string; eform: string; empty: string; dash: string; frame: string; icons: Record<string, string> } | null> {
  const ad = await import("./saas/art-direction");
  const au = await import("./saas/authority");
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) return null;
  const openai = createOpenAI({ baseURL: "https://ai.gateway.lovable.dev/v1", apiKey: key, headers: { "Lovable-API-Key": key, "X-Lovable-AIG-SDK": "vercel-ai-sdk" } });
  // Claude no nível máximo (Opus) via gateway, com streaming contínuo.
  const claude = createAnthropic({ baseURL: "https://ai.gateway.lovable.dev/v1", apiKey: key, headers: { Authorization: `Bearer ${key}` } });
  const user = `SaaS: ${brand}\n${colorLock(prompt)}Pedido do dono:\n${prompt.slice(0, 4000)}`;
  // Uma única IA (Claude Sonnet) desenha HTML e CSS no mesmo contexto: o estilo conhece a estrutura que acabou de criar.
  // Reserva: só falha transitória (429/5xx/rede) troca de modelo; 402/403 (crédito/acesso) encerram — trocar não resolve.
  const run = async (model: Parameters<typeof streamText>[0]["model"]) => {
    const r = streamText({
      model, maxRetries: 0, maxOutputTokens: 32000,
      system: `Você é diretor de arte de SaaS premium (nível Linear, Stripe, Raycast). O núcleo cuida de dados, banco, formulários, busca e cliques; VOCÊ desenha a identidade visual e o HTML de TODAS as superfícies abaixo, sob medida para o nicho do pedido.
${ad.artDirection(prompt)}
${au.saasAuthority()}
Campos:
1) "nav": conteúdo de UM item do menu lateral (o núcleo envolve em <button> e marca o ativo com aria-current="true"). Marcadores {{icon}} (ícone SVG pronto) e {{label}} obrigatórios, {{badge}} (contador, pode vir vazio). Sem botões.
2) "head": barra superior do painel. Marcador {{view}} obrigatório (tela atual), {{brand}}, {{user}} (e-mail). Sem botões.
3) "kpi": cartão de indicador executivo. {{title}} e {{value}} obrigatórios, {{meta}}. Obrigatório <button data-act="open">…</button>.
4) "rec": ficha de UM registro da lista (paciente, cliente, fatura…). Marcadores {{initials}} (avatar), {{title}} obrigatório, {{subtitle}}, {{status}} (pílula pronta), {{meta}} (detalhes prontos). Obrigatórios <button data-act="edit">Editar</button> e <button data-act="del">Excluir</button>.
5) "kcard": cartão do Kanban. {{title}} obrigatório, {{meta}}. Botões <button data-act="prev">←</button>, <button data-act="next">→</button> e obrigatório <button data-act="edit">Editar</button>.
6) "plan": cartão de plano. {{name}} e {{price}} obrigatórios, {{features}}, {{action}}. Obrigatório <button data-act="plan">{{action}}</button>.
6b) "ehead": cabeçalho de cada tela interna de cadastro. {{title}} obrigatório, {{icon}} (SVG pronto), {{count}} (quantidade pronta). Botão <button data-act="new">+ Novo</button> (some sozinho com o formulário aberto).
6c) "eform": casca do formulário de cadastro/edição. {{fields}} obrigatório (o núcleo insere os campos reais), {{title}}, {{error}}. Obrigatório <button data-act="save">Salvar</button> e <button data-act="cancel">Cancelar</button>.
6d) "empty": estado vazio da lista, ilustrado só com tags/classes. {{text}} obrigatório.
6e) "dash": SALA DE COMANDO do painel inicial com LIBERDADE TOTAL: você cria toda a composição (bento, herói, faixas, colunas, cartões, títulos do nicho, ilustrações e SVG decorativos próprios com gradientes da marca, até ~12000 caracteres). Dados reais só pelos marcadores, cada um no máximo uma vez: {{kpis}} (indicadores prontos), {{chart_main}} (evolução), {{chart_split}} (distribuição), {{feed}} (atividade recente), {{quick_actions}} (atalhos). Nunca escreva números, preços, nomes de pessoas ou dados inventados fora dos marcadores (no SVG, só formas sem texto numérico).
7) "icons": lista de {"view": rótulo-da-tela, "icon": nome}, só destes nomes: ${Object.keys(ad.SAAS_ICONS).join(", ")}. Telas: ${views.join(", ") || "(deduza)"}.
0) "frame": MOLDURA da página inteira — você decide o layout (menu lateral, barra no topo, abas embaixo, painel dividido, faixa de marca, rodapé…) do jeito que combinar com o nicho. Marcadores obrigatórios {{nav}} (o núcleo coloca o menu) e {{main}} (o núcleo coloca o conteúdo de cada tela), cada um UMA vez; {{brand}} opcional. Sem botões.
8b) "auth": tela de ENTRAR/CRIAR CONTA do SaaS (card central premium do nicho: marca forte, frase curta de valor, selo de segurança). Marcadores {{logo}} (imagem da marca, pode vir vazio), {{brand}}, {{title}} obrigatório, {{sub}}, {{form}} obrigatório (o núcleo insere o formulário funcional pronto), {{demo}} (botão de demonstração pronto). Sem botões próprios, sem formulário, sem inputs.
Tags permitidas: div, section, header, aside, article, nav, main, footer, h1, h2, h3, h4, p, span, strong, em, small, b, i, ul, li, figure, table, thead, tbody, tr, th, td, time, hr, br, button; atributos só class (iniciadas em "x-"), aria-*, role, data-act, data-view. CONTRATO DE NAVEGAÇÃO: qualquer <button> seu pode levar a uma tela real com data-view="<id>" (ids válidos, use só estes: ${viewIds.join(", ") || "painel, planos, conta"}) ou abrir o formulário de novo registro com data-view="new:<slug>". Botão sem data-act/data-view vira texto. Nunca botão dentro de botão. Nunca escreva números, preços, nomes ou dados fora dos marcadores. Proibido script, eventos, links, imagens.
Vocabulário OBRIGATÓRIO de classes, comum ao HTML e ao CSS (use estas, nada além): x-shell, x-rail, x-stage, x-card, x-kpi, x-kpi-top, x-kpi-val, x-kpi-meta, x-badge, x-avatar, x-rec, x-rec-body, x-title, x-sub, x-meta, x-pill, x-actions, x-kcard, x-plan, x-plan-name, x-plan-price, x-feats, x-head, x-head-title, x-auth, x-auth-card, x-auth-brand, x-auth-sub, x-seal, x-empty, x-empty-art, x-form, x-ehead, x-nav-ic, x-nav-lbl, x-nav-badge, x-dash, x-main-chart, x-split-chart, x-chart-header, x-chart-title, x-chart-meta, x-side-panel. A marca já aparece no menu do núcleo: não repita {{brand}} na moldura.
Você TAMBÉM escreve o campo "css" na MESMA resposta, desenhado para o HTML exato que você criou acima (mesmas classes e hierarquia; você define grades, colunas e larguras do dashboard e da moldura). Regras do CSS: Classes extras permitidas (: .x-link, .x-lbl, .x-info, .x-meta, .x-actions, .x-left, .x-right, .x-feats, .x-top e a moldura .nx-framed com classes .x-* próprias). Tema e paleta definidos pelo pedido (não force escuro nem azul), hierarquia clara de superfícies, brilho sutil no item ativo (.nx-nv[aria-current=true]), tipografia com tracking negativo nos títulos e números tabulares, estados hover/focus.
8) "css": CSS puro (sem comentários, @import, url externa) para suas classes .x-* e estes seletores reais: ${selectors.join(", ")}, .nx-nv, .nx-ic, .nx-recs, .nx-kb, .nx-kc, .nx-kcard, .nx-dg, .nx-dw, .nx-br, .nx-st, .nx-eh, .x-top, .x-kpiw, .x-recw, .x-plan, .x-authw, .x-eheadw, .x-formw, .x-emptyw, .nx-auth, .nx-af, .nx-kc, .nx-kc header, .nx-tag, .nx-fn, .nx-hic, .x-dashw, .nx-chart, .nx-area, .nx-area path, .nx-donut, .nx-dleg, .nx-qa, .bar, .bar input, .bar select, .ef, .ef label, textarea, .empty, .muted, h1, h2, .grid, .nx-kg, main, body, :root, button, button.ghost, input, select. O CSS do núcleo é escuro e genérico: SOBRESCREVA TODOS esses seletores (fundo, superfícies, bordas, texto, barras, colunas do Kanban, pílulas .nx-st-ok/.nx-st-bad/.nx-st-warn/.nx-st-info, busca/filtros) para nada ficar com cara de formulário cru. Botões: primário na cor da marca com leve gradiente e brilho, secundário (.ghost) discreto; campos com anel de foco na cor da marca. Cor citada no pedido prevalece. Nunca esconda o menu (.side) ; você define layout, largura e posição do menu; toque ≥44px; contraste legível; funciona em celular e computador. Vocabulário OBRIGATÓRIO de classes, comum ao HTML e ao CSS (use estas, nada além): x-shell, x-rail, x-stage, x-card, x-kpi, x-kpi-top, x-kpi-val, x-kpi-meta, x-badge, x-avatar, x-rec, x-rec-body, x-title, x-sub, x-meta, x-pill, x-actions, x-kcard, x-plan, x-plan-name, x-plan-price, x-feats, x-head, x-head-title, x-auth, x-auth-card, x-auth-brand, x-auth-sub, x-seal, x-empty, x-empty-art, x-form, x-ehead, x-nav-ic, x-nav-lbl, x-nav-badge, x-dash, x-main-chart, x-split-chart, x-chart-header, x-chart-title, x-chart-meta, x-side-panel. A marca já aparece no menu do núcleo: não repita {{brand}} na moldura. Estilize TODAS essas classes com densidade de painel premium: avatar circular colorido, pílulas de status, números grandes tabulares, cartões com borda 1px e sombra suave, espaçamento 8/16/24px. Identidade de produto de alto nível, NUNCA fundo branco chapado: fundo com profundidade (gradiente/malha suave na cor da marca ou escuro refinado), superfícies em camadas com elevação, cabeçalho da tela com faixa/destaque da marca, colunas do Kanban como trilhos tingidos com contador, cartões com acento colorido lateral ou topo, barras do gráfico em gradiente da marca. Máx. 14000 caracteres, sem reset.\nFORMATO DA RESPOSTA (sem JSON, sem markdown): cada campo em bloco próprio, abrindo com <<<NOME>>> e fechando com <<<END_NOME>>>, nesta ordem: CSS, FRAME, DASH, NAV, HEAD, KPI, REC, KCARD, PLAN, EHEAD, EFORM, EMPTY, AUTH, ICONS. ICONS: uma linha por tela no formato "rótulo: ícone". `,
      prompt: user,
    });
    return parseSaasBlocks(await r.text);
  };
  const terminal = (e: unknown) => /\b(402|403)\b|credit|permission/i.test(String((e as { statusCode?: number })?.statusCode ?? "") + " " + String((e as Error)?.message ?? ""));
  const o = await run(claude("anthropic/claude-sonnet-5")).catch(async (e) => {
    console.warn("[shell] Claude indisponível", (e as Error)?.message);
    if (terminal(e)) return null;
    return run(openai.chat("google/gemini-3.1-pro-preview")).catch((e2) => { console.warn("[shell] reserva indisponível", (e2 as Error)?.message); return null; });
  });
  const c = o?.css ? o.css.replace(/```(?:css)?/gi, "").trim() : "";
  if (!o) return null;
  console.log("[shell] SaaS IA única", { css: c.length });
  return { css: c, head: o?.head ?? "", nav: o?.nav ?? "", kpi: o?.kpi ?? "", rec: o?.rec ?? "", kcard: o?.kcard ?? "", plan: o?.plan ?? "", auth: o?.auth ?? "", ehead: o?.ehead ?? "", eform: o?.eform ?? "", empty: o?.empty ?? "", dash: o?.dash ?? "", frame: o?.frame ?? "", icons: ad.sanitizeIcons(o?.icons ?? {}) };
}
