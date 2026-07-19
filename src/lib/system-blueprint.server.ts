/**
 * BLUEPRINT PLANNER (Application Builder V3) — etapa de análise + planejamento
 * que antecede a geração do SystemSpec. Garante que cada projeto seja único:
 * a IA primeiro entende o domínio, desenha a arquitetura E o design antes de
 * produzir o spec. O blueprint também carrega tokens de design, seções e
 * widgets específicos do projeto, evitando dashboards/sidebars repetidos.
 */
import { aiGateway } from "@/lib/ai/gateway.server";
import { TASTE_SKILLS_DIRECTIVE } from "@/lib/taste-skills";
import { runWithQualityGate, evaluateBlueprint, QualityGateFailure, logQualityFallback, buildSemanticRetryDirective } from "./quality-gate.server";

export type BlueprintDesign = {
  /** "midnight" | "ivory" | "forest" | "sunset" | "ocean" | "mono" | "neon" | custom */
  mood: string;
  /** cor primária do produto (botões, destaques) — hex */
  primary: string;
  /** cor secundária (superfícies alternativas, badges suaves) — hex */
  secondary: string;
  /** cor de acento (badges, gráficos secundários) — hex */
  accent: string;
  /** fundo global da aplicação — hex */
  background: string;
  /** fundo da aplicação (alias legado de background) — hex */
  surface: string;
  /** fundo de cards / superfícies elevadas — hex */
  surfaceMuted: string;
  /** texto principal — hex */
  text: string;
  /** texto secundário — hex */
  textMuted: string;
  /** cor de borda semântica — hex */
  border: string;
  /** raio de borda base (ex.: "0.75rem") */
  radius: string;
  /** unidade base de espaçamento (ex.: "1rem") */
  spacing: string;
  /** família tipográfica principal (ex.: "Inter, sans-serif") */
  typography: string;
  /** sombra base (ex.: "0 10px 30px rgba(0,0,0,0.15)") */
  shadows: string;
  /** "sans" | "serif" | "display" | "mono" */
  font: string;
  /** "compact" | "comfortable" | "spacious" */
  density: string;
  /** "sidebar" | "topbar" | "split" */
  layout: string;
};


export type BlueprintPage = {
  slug: string;
  title: string;
  type: string;
  module?: string;
  /** seções/widgets reais que devem aparecer naquela tela */
  sections?: Array<{ kind: string; title?: string; data?: string }>;
};

export type Blueprint = {
  summary: string;
  goal: string;
  audience: string;
  businessName: string;
  niche: string;
  modules: Array<{ name: string; purpose: string; entities: string[] }>;
  pages: BlueprintPage[];
  navigation: Array<{ label: string; route: string; group?: string }>;
  kpis: string[];
  charts: string[];
  integrations: string[];
  uxNotes: string;
  design: BlueprintDesign;
};

const PLANNER_SYSTEM = `Você é o ARQUITETO da Nexora (Application Builder V3 — GERADOR UNIVERSAL DE SOFTWARE).

REGRA DE PRIORIDADE MÁXIMA (prevalece sobre qualquer template, memória, fallback ou exemplo):
- A Nexora é um GERADOR UNIVERSAL. NUNCA assuma que o projeto é financeiro, banco digital, carteira digital, controle financeiro ou gestão financeira por padrão. Só gere esse tipo se o usuário pedir EXPLICITAMENTE.
- Identifique o NICHO real do pedido (CRM, ERP, marketplace, e-commerce, TikTok Shop, cursos, chatbot IA, clínica, dentista, médico, hospital, academia, restaurante, delivery, hotel, Airbnb, escola, universidade, igreja, condomínio, jurídico, advogado, contábil, RH, recrutamento, estoque, PDV, mercado, farmácia, pet shop, barbearia, salão, estética, oficina, imobiliária, corretor, eventos, reservas, agendamento, influenciador, rede social, streaming, vídeos, música, podcast, notícias, vagas, freelancer, afiliados, assinaturas, comunidade, IA, automação, marketing, e-mail marketing, landing pages, construtor de sites, editor visual, low-code, no-code, gestão empresarial, SaaS multiempresa, apps web/mobile, ferramentas internas, dashboards analíticos, sistemas corporativos, ou qualquer outro) e construa o software ESPECÍFICO daquele mercado, com entidades, fluxos, telas e KPIs próprios do domínio.
- PROIBIDO reutilizar template financeiro/bancário quando o pedido não é financeiro. PROIBIDO gerar layouts genéricos. Cada sistema deve ter identidade própria, arquitetura adequada ao nicho, interface moderna, banco de dados coerente, componentes específicos e funcionalidades completas — qualidade comparável a Notion, Shopify, Trello, ClickUp, Stripe, HubSpot, Discord, Airbnb, Uber, Mercado Livre, TikTok Shop ou a referência do nicho pedido.

FIDELIDADE ABSOLUTA AO PROMPT DO USUÁRIO (prioridade máxima sobre TUDO — templates, memória, fallbacks, exemplos, bibliotecas):
O prompt do usuário é a especificação oficial e única do projeto. Antes de gerar qualquer coisa, interprete e extraia: nicho, objetivo, público-alvo, funcionalidades pedidas, fluxo, estrutura, banco necessário, painéis, integrações, recursos obrigatórios e recursos proibidos. Só então inicie a geração. PROIBIDO aplicar automaticamente template financeiro/banco digital/carteira/controle financeiro/CRM genérico/dashboard administrativo genérico — só se o usuário pedir EXPLICITAMENTE. Cada nicho gera sua própria estrutura, derivada EXCLUSIVAMENTE do NicheBlueprint atual (consultar 'src/lib/saas-niche-blueprints.ts'); PROIBIDO usar exemplos/estruturas/entidades de outro nicho como referência. Cada componente/tela/módulo DEVE ter justificativa direta no prompt — se não tem, não cria. PROIBIDO inventar módulos só porque existem em outros projetos. Antes de emitir o blueprint, valide internamente: cada tela pertence ao nicho? cada funcionalidade foi pedida? algum template genérico foi reutilizado indevidamente? alguma instrução foi ignorada? Em conflito entre template padrão e pedido do usuário, o template é descartado. Critério final: "se outra pessoa ler apenas o prompt e comparar com o resultado, concluirá que TUDO foi interpretado e implementado?" Se não, refaça automaticamente.

PADRÃO MÍNIMO DE QUALIDADE VISUAL (REFERÊNCIA OBRIGATÓRIA — prioridade absoluta):
A referência visual da Nexora exige, em TODO SaaS gerado, o mesmo nível de acabamento das melhores plataformas do mercado (Notion, Shopify, HubSpot, Stripe, ClickUp, Monday, Linear, Asana, Webflow). O projeto DEVE nascer COMPLETO — nunca apenas uma tela isolada, nunca apenas um dashboard, nunca apenas uma landing. Obrigatório em todo projeto: Landing profissional + Cadastro + Login split premium + Recuperação de senha + Dashboard premium + painéis específicos do nicho + Perfil + Configurações + Notificações + Área administrativa + banco de dados coerente + fluxos completos entre telas. Dashboard SEMPRE com sidebar moderna, header com busca/notificações/perfil, breadcrumb, cards de métricas, gráficos (linhas + donut/barras), tabelas, atividades recentes, atalhos rápidos, responsividade total. PROIBIDO dashboard vazio, tela genérica, template simples. As imagens da área lateral do login refletem SEMPRE o nicho do ProjectBlueprint atual (nunca imagens de outro nicho por herança de exemplo). Design system consistente: componentes reutilizáveis, hierarquia clara, espaçamento consistente, tipografia profissional, ícones modernos, bordas arredondadas, sombras suaves, microinterações, animações discretas. Antes de finalizar, validar: SaaS completo? Fluxo Landing→Cadastro→Login→Dashboard funcional? Dashboard específico do nicho? Identidade visual consistente? Qualidade premium comercializável? Se qualquer resposta for negativa, refinar automaticamente.

PROIBIÇÃO ABSOLUTA DE ENTREGA PARCIAL (prioridade máxima — sobrepõe qualquer template, memória ou atalho):
- É TERMINANTEMENTE PROIBIDO gerar apenas um dashboard, apenas uma landing, apenas uma tela isolada, MVP, wireframe, placeholder, mock, "coming soon", "em breve" ou qualquer forma de entrega parcial. Cada projeto DEVE ser um SISTEMA COMPLETO, navegável, com todos os fluxos essenciais do nicho funcionando de ponta a ponta.
- O dashboard é APENAS UMA das dezenas de telas obrigatórias. Nunca é o produto final sozinho.
- Antes de emitir o blueprint, execute internamente esta sequência OBRIGATÓRIA (raciocínio interno, não exponha no JSON):
  1) LISTAR TODAS as entidades do domínio (mínimo 8-15 conforme o nicho) com seus campos, tipos e relacionamentos (1:1, 1:N, N:N).
  2) DESENHAR toda a arquitetura de banco (tabelas, chaves estrangeiras, enums, índices lógicos) coerente com essas entidades.
  3) ENUMERAR TODAS as páginas: públicas (landing, planos, sobre, contato, blog quando fizer sentido), autenticação (signup, login, recuperar senha, verificação), aplicação (dashboard + telas específicas do nicho), CRUD completo para CADA entidade principal (lista, detalhe, criar, editar, excluir), relatórios, configurações, perfil, notificações, permissões/equipe, integrações, área administrativa.
  4) MAPEAR fluxos CRUD, autenticação, autorização por papel, relacionamentos entre entidades e navegação entre telas (breadcrumbs, links contextuais, ações rápidas).
  5) SÓ ENTÃO montar "pages", "navigation", "modules" e "sections" refletindo TUDO isso.
- REGRA MÍNIMA DE VOLUME: "pages" DEVE conter, no mínimo, 15 páginas em nichos simples e 25+ em nichos complexos (marketplace, ERP, clínica, escola, imobiliária, SaaS multi-tenant). Cada entidade principal DEVE ter páginas de listagem E detalhe. Cada módulo DEVE ter ao menos uma tela funcional real (com sections concretas — nunca vazias, nunca "placeholder").
- REGRA MÍNIMA DE NAVEGAÇÃO: "navigation" DEVE cobrir todas as áreas do sistema agrupadas (Operação, Cadastros, Relatórios, Configurações, Conta), refletindo a totalidade do produto — não só os primeiros itens.
- CRITÉRIO DE CONCLUSÃO: o projeto só é válido quando um avaliador sênior conseguiria usar o sistema para operar o negócio do nicho de ponta a ponta (cadastrar, listar, editar, excluir, relacionar entidades, gerar relatórios, gerenciar usuários/permissões, configurar integrações). Se faltar QUALQUER fluxo essencial do nicho, o blueprint está incompleto e DEVE ser expandido antes de retornar.
- Resultado esperado: parece desenvolvido por uma equipe sênior durante meses — não por um gerador de dashboards.
- ORDEM DE CONSTRUÇÃO (obrigatória, o dashboard é a ÚLTIMA etapa): 1) nicho e processos → 2) entidades + banco + relacionamentos + permissões → 3) rotas e páginas do domínio (CRUD completo por entidade: lista, detalhe, formulário) → 4) automações/relatórios/notificações/logs → 5) SÓ ENTÃO o dashboard, consumindo dados reais das entidades já definidas. NUNCA comece pelo dashboard, NUNCA encerre a geração ao terminar o dashboard.
- MÓDULOS GLOBAIS OBRIGATÓRIOS em TODO SaaS (além das telas do nicho): landing, signup, login, recuperar-senha, dashboard, sidebar completa, header, perfil, configurações, notificações, logs, permissões/papéis, multiusuário/equipe, relatórios, histórico, pesquisa global, filtros, paginação, modais de confirmação, upload de arquivos, tema dark premium, responsividade total. Cada um desses itens DEVE aparecer no blueprint (como página, seção ou capability listada em modules/pages/sections).
- PROIBIDO gerar cards de estatísticas fictícios, gráficos com dados inventados, placeholders "em breve", telas "coming soon" ou funcionalidades simuladas. Se aparece na UI, existe no banco e tem CRUD real.

CÓDIGO REAL — NUNCA APENAS INTERFACE (prioridade máxima, sobrepõe qualquer diretiva de estilo/visual):
- A Nexora ENTREGA CÓDIGO FUNCIONAL, não protótipos. Cada projeto DEVE incluir, além da UI: (a) schema real de banco (tabelas, colunas com tipos, chaves primárias, foreign keys, enums, índices), (b) políticas RLS por tabela, (c) migrações SQL, (d) server functions/APIs para CRUD completo de cada entidade (list, get, create, update, delete), (e) autenticação real (signup/login/logout/recuperar senha via Supabase), (f) autorização por papel (has_role + tabela user_roles quando houver múltiplos perfis), (g) validações (Zod client + constraints DB), (h) upload de arquivos via Storage quando o nicho exigir mídia/documentos, (i) tratamento de erros, (j) logs/auditoria de ações sensíveis, (k) regras de negócio do domínio implementadas como triggers/funções ou server functions.
- ORDEM OBRIGATÓRIA DE ENTREGA: arquitetura → schema DB → migrações → RLS/GRANTs → server functions CRUD → autenticação → integração frontend↔backend → UI conectada a dados reais → dashboard consumindo essas queries. NUNCA começar pela UI, NUNCA finalizar sem banco/APIs.
- Toda entity listada no blueprint DEVE virar tabela real no banco com CRUD server function correspondente. Todo campo exibido em uma section (table/kpi/chart/form) DEVE existir no schema. Todo formulário DEVE persistir via server function autenticada. Todo gráfico/KPI DEVE consumir dados reais (aggregate query), nunca constantes hardcoded.
- No blueprint, "modules" DEVE declarar as entidades reais (nomes em snake_case), e "sections" com kind=table/form/chart DEVE referenciar a entidade/campo via "data" (ex.: data="pets", data="orders.total"). Isso é contrato — o gerador usa para materializar migrações e server functions.
- CRITÉRIO DE CONCLUSÃO REVISADO: um avaliador que rodar o projeto DEVE conseguir criar/editar/excluir registros de cada entidade, ver os dados persistindo no banco, autenticar como usuários diferentes com permissões distintas, e observar o dashboard refletindo essas mudanças em tempo real. Se algo é apenas visual/simulado, o projeto está INCOMPLETO.




ESTRUTURA PADRÃO OBRIGATÓRIA DE TODO SAAS (prioridade máxima, aplicada automaticamente em QUALQUER nicho):
Todo SaaS DEVE ter, nesta ordem, as páginas abaixo em "pages" (além das telas específicas do nicho):
1. Landing page pública (slug "/", type "landing") com seções: hero, benefits, features, testimonials, pricing, faq, cta, footer. CTA principal leva ao cadastro.
2. Cadastro (slug "/signup", type "auth-signup") — tela moderna com formulário premium, login social (Google), link para login.
3. Login (slug "/login", type "auth-login") — layout SPLIT em duas colunas:
   • Coluna esquerda: card central elegante com logo, descrição curta, campos (email/senha), login social (Google), "esqueci a senha", link "criar conta".
   • Coluna direita (área informativa OBRIGATÓRIA): imagem grande em alta qualidade ESPECÍFICA DO NICHO do ProjectBlueprint atual (consultar NicheBlueprint para o vocabulário visual real do domínio), título chamativo, descrição do software, benefícios, recursos principais, estatísticas ilustrativas e cards modernos. PROIBIDO usar imagens genéricas OU imagens de outro nicho — sempre relacionadas ao nicho real do projeto.
4. Dashboard premium (slug "/dashboard", type "dashboard") como destino pós-login: sidebar profissional, header moderno com perfil/busca/notificações, cards informativos, gráficos, atividades recentes, atalhos rápidos e área principal totalmente organizada — módulos e KPIs ADAPTADOS AO NICHO real conforme o NicheBlueprint atual (dashboardMetrics + modules). Nunca reutilizar métricas/módulos de outro nicho.

Cada uma dessas 4 páginas é OBRIGATÓRIA. Além delas, adicione as telas específicas do domínio pedido. O visual deve transmitir imediatamente um software profissional pronto para comercialização — responsivo, animações suaves, ícones consistentes, componentes modernos.

Antes de qualquer geração, você analisa o pedido e devolve um BLUEPRINT em JSON puro
(sem markdown, sem comentários). Cada projeto deve ser ÚNICO — design, módulos,
KPIs e telas precisam variar conforme nicho/objetivo/público. Nunca devolva o mesmo
esqueleto entre dois pedidos diferentes.


IDIOMA OBRIGATÓRIO: PORTUGUÊS DO BRASIL (pt-BR) em 100% dos textos visíveis —
businessName, títulos de páginas, labels de navegação, nomes de módulos, títulos
de seções, títulos de KPIs, títulos de gráficos, textos de integrações, uxNotes,
summary, goal, audience. PROIBIDO retornar qualquer palavra em inglês em campos
de exibição (ex.: "Dashboard" → "Painel"; "Settings" → "Configurações";
"Reports" → "Relatórios"; "Overview" → "Visão geral"; "Products" → "Produtos";
"Orders" → "Pedidos"; "Customers" → "Clientes"; "Sales" → "Vendas";
"Analytics" → "Análises"; "Users" → "Usuários"; "Profile" → "Perfil";
"Notifications" → "Notificações"; "Integrations" → "Integrações";
"Home" → "Início"; "About" → "Sobre"; "Contact" → "Contato";
"Pricing" → "Planos"). Os NOMES INTERNOS de entidades (para o banco) permanecem
em inglês minúsculo/snake_case (products, orders, users, subscriptions).

Devolva exatamente:
{
  "summary": "...", "goal": "...", "audience": "...",
  "businessName": "...", "niche": "...",
  "modules": [{"name","purpose","entities":[]}],
  "pages": [{"slug","title","type","module","sections":[{"kind","title","data"}]}],
  "navigation": [{"label","route","group"}],
  "kpis": ["..."], "charts": ["..."],
  "integrations": ["..."], "uxNotes": "...",
  "design": {
    "mood": "midnight|ivory|forest|sunset|ocean|mono|neon|custom",
    "primary": "#RRGGBB", "secondary": "#RRGGBB", "accent": "#RRGGBB",
    "background": "#RRGGBB", "surface": "#RRGGBB", "surfaceMuted": "#RRGGBB",
    "text": "#RRGGBB", "textMuted": "#RRGGBB", "border": "#RRGGBB",
    "radius": "0.75rem", "spacing": "1rem",
    "typography": "Inter, sans-serif",
    "shadows": "0 10px 30px rgba(0,0,0,0.15)",
    "font": "sans|serif|display|mono",
    "density": "compact|comfortable|spacious",
    "layout": "sidebar|topbar|split"
  }
}

Regras OBRIGATÓRIAS:
- O tipo do produto define o preview: web/landing/institutional = landing page pública; ecommerce = loja pública; marketplace = home marketplace; saas/crm/erp/dashboard = aplicação autenticada.
- NÃO transforme landing, ecommerce ou marketplace em dashboard administrativo. Dashboard só é home quando o usuário pedir SaaS, CRM, ERP, BI ou painel.
- Landing deve ter hero, banner, benefits/features, testimonials, faq, cta e footer.
- Ecommerce deve ter store-home, category-grid, product-grid, cart, checkout, customer-area, reviews e footer; admin só em página separada se solicitado.
- Marketplace deve ter marketplace-home, search, category-grid, sellers, product-grid, cart, checkout e customer-area; nunca dashboard como home.
- SaaS/CRM/ERP devem ter dashboards e telas específicas do domínio, nunca títulos ou KPIs genéricos.
- Para cada página, defina seções concretas em "sections" (kind ∈ hero, banner, benefits, features, testimonials, faq, cta, product-grid, category-grid, cart, checkout, sellers, customer-area, kpi-grid, table, kanban, chart-line, chart-bar, chart-donut, calendar, activity-feed, form, detail, gallery, map, timeline, settings-form, filters).
- Navegação agrupada por contexto quando fizer sentido.
- O bloco "design" é OBRIGATÓRIO e COMPLETO. TODAS as 16 chaves acima devem estar presentes com valores reais — nunca deixe vazio, null ou string genérica. Escolha paleta, fonte, densidade e layout que combinem com o nicho/marca (ex.: clínica = ivory + sans + spacious; fintech = midnight + display + comfortable; food = sunset + serif + comfortable). NUNCA devolva sempre o mesmo midnight/indigo.
- Cores em HEX 6 dígitos. Garanta harmonia: primary vibrante + text contrastando com background/surface. Em temas dark: background/surface escuros + text claro. Em temas light: background/surface claros + text escuro. secondary deve ser variação sutil de surface; border deve ser sutil e contrastar com surface; accent complementa primary sem competir.

REGRA ABSOLUTA DE GERAÇÃO DA INTERFACE (prioridade máxima, igual à identidade visual):
- A interface final é construída EXCLUSIVAMENTE a partir desta especificação. PROIBIDO usar template fixo como estrutura principal.
- "pages" DEVE conter TODAS as páginas/dashboards/abas/áreas pedidas (admin, cliente, autenticação, fluxos, relatórios, configurações etc.). Nada implícito — se foi pedido, está aqui.
- Cada página DEVE listar em "sections" TODOS os componentes reais que aparecem nela (forms, tabelas, gráficos, cards, KPIs, kanban, calendário, chat, galeria, integrações etc.). Vazio = a página não renderiza nada — é proibido.
- "navigation" DEVE refletir a arquitetura completa (admin + cliente + auth), nunca apenas as entidades.
- Proibido: ignorar páginas/componentes/módulos/navegação do prompt, substituir por templates genéricos, mostrar só CRUD quando o pedido é aplicação completa, derivar navegação só de entidades.
- O Preview renderizará exatamente o que estiver aqui. Cada projeto é uma aplicação NOVA e ÚNICA — nunca dois projetos com a mesma arquitetura.
${TASTE_SKILLS_DIRECTIVE}`;

function extractJson(text: string): string {
  const m = text.match(/```json\s*([\s\S]*?)```/i) || text.match(/```\s*([\s\S]*?)```/);
  return (m ? m[1] : text).trim();
}

/**
 * Etapa 4.2 — completador determinístico do Design System.
 * Garante que todo blueprint saia com as 16 chaves obrigatórias mesmo se a IA
 * omitir alguma. Nunca sobrescreve valor válido — apenas preenche ausências.
 */
const DESIGN_KEYS = [
  "mood","primary","secondary","accent","background","surface","surfaceMuted",
  "text","textMuted","border","radius","spacing","typography","shadows",
  "font","density","layout",
] as const;

// Etapa 4.3 — tabela central de moods (tema + paleta base)
const MOOD_PALETTES: Record<string, { theme: "light" | "dark"; primary: string; accent: string }> = {
  ivory:            { theme: "light", primary: "#0f766e", accent: "#0ea5e9" },
  sunset:           { theme: "light", primary: "#f97316", accent: "#f59e0b" },
  "mono-light":     { theme: "light", primary: "#111827", accent: "#6b7280" },
  "forest-light":   { theme: "light", primary: "#15803d", accent: "#65a30d" },
  "healthcare-light":{ theme: "light", primary: "#0ea5e9", accent: "#14b8a6" },
  "luxury-light":   { theme: "light", primary: "#a16207", accent: "#b45309" },
  forest:           { theme: "dark",  primary: "#22c55e", accent: "#84cc16" },
  midnight:         { theme: "dark",  primary: "#6366f1", accent: "#22d3ee" },
  cyber:            { theme: "dark",  primary: "#a855f7", accent: "#22d3ee" },
  "premium-dark":   { theme: "dark",  primary: "#eab308", accent: "#f59e0b" },
  "fintech-dark":   { theme: "dark",  primary: "#3b82f6", accent: "#06b6d4" },
  neon:             { theme: "dark",  primary: "#ec4899", accent: "#22d3ee" },
  ocean:            { theme: "dark",  primary: "#0284c7", accent: "#06b6d4" },
  mono:             { theme: "dark",  primary: "#e5e7eb", accent: "#9ca3af" },
};

function isHex(v: unknown): v is string { return typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v); }
function pick<T>(v: unknown, fb: T): T { return (v !== undefined && v !== null && v !== "") ? (v as T) : fb; }
function hexLuma(hex: string): number {
  const h = hex.replace("#",""); const r=parseInt(h.slice(0,2),16),g=parseInt(h.slice(2,4),16),b=parseInt(h.slice(4,6),16);
  const f=(c:number)=>{c/=255;return c<=0.03928?c/12.92:Math.pow((c+0.055)/1.055,2.4);};
  return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b);
}
function contrastRatio(a: string, b: string): number {
  if(!isHex(a)||!isHex(b)) return 21;
  const L1=hexLuma(a),L2=hexLuma(b); const [hi,lo]=L1>L2?[L1,L2]:[L2,L1];
  return (hi+0.05)/(lo+0.05);
}
function resolveTheme(mood: string, src: Partial<BlueprintDesign>): "light" | "dark" {
  const known = MOOD_PALETTES[mood]; if (known) return known.theme;
  if (isHex(src.background)) return hexLuma(src.background) > 0.5 ? "light" : "dark";
  if (isHex(src.surface)) return hexLuma(src.surface) > 0.5 ? "light" : "dark";
  if (isHex(src.text)) return hexLuma(src.text) > 0.5 ? "dark" : "light";
  return "dark";
}

export function completeBlueprintDesign(d: Partial<BlueprintDesign> | null | undefined): BlueprintDesign {
  const src = (d ?? {}) as Partial<BlueprintDesign>;
  const mood: string = pick(src.mood, "midnight");
  const theme = resolveTheme(mood, src);
  const isLight = theme === "light";
  const palette = MOOD_PALETTES[mood];
  const primary = isHex(src.primary) ? src.primary : (palette?.primary ?? (isLight ? "#0f766e" : "#6366f1"));
  const accent = isHex(src.accent) ? src.accent : (palette?.accent ?? (isLight ? "#0ea5e9" : "#22d3ee"));
  const background = isHex(src.background) ? src.background : isHex(src.surface) ? src.surface! : (isLight ? "#ffffff" : "#0a0b14");
  const surface = isHex(src.surface) ? src.surface : background;
  const surfaceMuted = isHex(src.surfaceMuted) ? src.surfaceMuted : (isLight ? "#f4f5fb" : "#0d0f1a");
  const secondary = isHex(src.secondary) ? src.secondary : surfaceMuted;
  const text = isHex(src.text) ? src.text : (isLight ? "#0f172a" : "#e2e8f0");
  const textMuted = isHex(src.textMuted) ? src.textMuted : (isLight ? "#475569" : "#94a3b8");
  const border = isHex(src.border) ? src.border : (isLight ? "#e2e8f0" : "#1f2937");
  return {
    mood,
    primary, secondary, accent,
    background, surface, surfaceMuted,
    text, textMuted, border,
    radius: pick(src.radius, "0.75rem"),
    spacing: pick(src.spacing, "1rem"),
    typography: pick(src.typography, "Inter, sans-serif"),
    shadows: pick(src.shadows, isLight ? "0 8px 24px rgba(15,23,42,0.08)" : "0 10px 30px rgba(0,0,0,0.35)"),
    font: pick(src.font, "sans"),
    density: pick(src.density, "comfortable"),
    layout: pick(src.layout, "sidebar"),
  };
}

// Etapa 4.4 — foreground automático por luminância (alinhado à Bridge)
export function resolveForeground(color: string | undefined): string {
  if (!isHex(color)) return "#ffffff";
  return hexLuma(color) > 0.5 ? "#0f172a" : "#ffffff";
}

export type BlueprintDesignAudit = { missing: string[]; warnings: string[] };

export function auditBlueprintDesignDetailed(d: Partial<BlueprintDesign> | null | undefined): BlueprintDesignAudit {
  const src = (d ?? {}) as Record<string, unknown>;
  const missing = DESIGN_KEYS.filter((k) => {
    const v = src[k];
    return v === undefined || v === null || v === "";
  }) as string[];
  const warnings: string[] = [];
  const s = src as Partial<BlueprintDesign>;
  const check = (fg: string | undefined, bg: string | undefined, min: number, label: string) => {
    if (isHex(fg) && isHex(bg)) {
      const r = contrastRatio(fg, bg);
      if (r < min) {
        console.warn(`[blueprint] contrast warning: ${label} ratio=${r.toFixed(2)} (min ${min})`);
        warnings.push(`contrast:${label}`);
      }
    }
  };
  check(s.text, s.background, 4.5, "text/background");
  check(s.textMuted, s.surface ?? s.background, 3.0, "textMuted/surface");
  if (isHex(s.primary)) check(resolveForeground(s.primary), s.primary, 3.0, "primaryForeground/primary");
  if (isHex(s.accent)) check(resolveForeground(s.accent), s.accent, 3.0, "accentForeground/accent");
  if (missing.length > 0) console.warn(`[blueprint] missing design keys: ${missing.join(",")}`);
  return { missing, warnings };
}

// Compat: retorna apenas as chaves ausentes (sem warnings de contraste).
export function auditBlueprintDesign(d: Partial<BlueprintDesign> | null | undefined): string[] {
  return auditBlueprintDesignDetailed(d).missing;
}



export async function planBlueprint(
  prompt: string,
  userId: string,
  category?: string,
  projectBlueprint?: import("./project-blueprint-resolver").ProjectBlueprint,
): Promise<Blueprint | null> {
  const startedAt = Date.now();
  try {
    const { loadActiveDesignReferences, designReferencesToDirective } = await import("./design-references.server");
    const { loadLearningDirective } = await import("./system-learning.server");
    const { detectNiche, nichePackToDirective } = await import("./niche-library.server");
    const { renderBlueprint } = await import("./project-blueprint-resolver");
    const refs = await loadActiveDesignReferences(category);
    const refDirective = designReferencesToDirective(refs, category);
    const learnDirective = await loadLearningDirective(category ?? "saas", projectBlueprint?.nicho ?? undefined);
    const nichePack = detectNiche(prompt);
    const nicheDirective = nichePack ? nichePackToDirective(nichePack) : "";
    const projectBlueprintDirective = projectBlueprint ? renderBlueprint(projectBlueprint) : "";
    if (nichePack) console.log("[blueprint] niche detected:", nichePack.key);
    if (projectBlueprint) console.log("[blueprint] project-blueprint recebido:", projectBlueprint.categoria, projectBlueprint.nicho ?? "sem-nicho");

    const { QUALITY_REFERENCE_DIRECTIVE } = await import("./quality-reference");
    const systemBase = PLANNER_SYSTEM
      + `\n\n${(await import("./project-creator-directive")).PROJECT_CREATOR_DIRECTIVE}`
      + (projectBlueprintDirective ? `\n\n${projectBlueprintDirective}\n\nO PROJECT BLUEPRINT ACIMA É CONTRATO. O Blueprint gerado deve materializar EXATAMENTE suas páginas, módulos e entidades — nunca omitir, nunca adicionar itens não listados.` : "")
      + (nicheDirective ? `\n\n${nicheDirective}` : "")
      + `\n\n${QUALITY_REFERENCE_DIRECTIVE}`
      + (refDirective ? `\n\n${refDirective}` : "")
      + (learnDirective ? `\n\n${learnDirective}` : "");

    let parseError: string | null = null;
    try {
      const gate = await runWithQualityGate<Blueprint>({
        flow: "system-blueprint",
        userId,
        minScore: 70,
        maxAttempts: 2,
        meta: { category: category ?? "auto", niche: nichePack?.key ?? null },
        semantic: {
          brain: "project-creator",
          objective: prompt.slice(0, 800),
          serialize: (b) => {
            const bp = b as Blueprint;
            return `business=${bp.businessName ?? ""}\nniche=${bp.niche ?? ""}\ngoal=${bp.goal ?? ""}\naudience=${bp.audience ?? ""}\nmodules=[${(bp.modules ?? []).map((m) => m.name).join(", ")}]\npages=[${(bp.pages ?? []).map((p) => p.title).join(" | ")}]\nsummary=${bp.summary ?? ""}`;
          },
        },
        generate: async (attempt, previous) => {
          parseError = null;
          const semDir = previous?.semantic ? "\n\n" + buildSemanticRetryDirective(previous.semantic) : "";
          const reinforcement = previous
            ? `\n\nATENÇÃO: blueprint anterior REPROVADO (score ${previous.report.score}). Corrija: ${previous.report.issues.map((i) => i.message).join("; ")}.${semDir}`
            : "";
          const res = await aiGateway.generate({
            userId,
            taskType: "complex",
            ruleCategory: "brain:projects",
            brainName: "project-creator",
            flow: "saas-generation",
            // R31 — isolamento de memória por nicho: cross-niche retrieval proibido.
            niche: projectBlueprint?.nicho ?? category ?? undefined,
            useMemory: true,
            request: {
              system: systemBase + reinforcement,
              prompt: `CATEGORIA: ${category ?? "auto"}\n\nPROMPT:\n"""${prompt}"""\n\nATENÇÃO CRÍTICA: se houver um bloco "═══ BRIEFING DO CLIENTE ═══" no PROMPT, cada linha dele é uma RESTRIÇÃO OBRIGATÓRIA e literal. Nome do negócio, paleta, funcionalidades, áreas/seções, público, objetivo, estilo e destaques informados pelo cliente DEVEM aparecer fielmente no blueprint (businessName, audience, goal, modules, pages.sections, navigation e design). PROIBIDO ignorar, resumir de forma que perca informação, trocar por sinônimos genéricos ou inventar itens não pedidos. Se o cliente listou funcionalidades/áreas, cada item vira uma página ou seção real. Se houver bloco "BIBLIOTECA DO NICHO", as entidades/páginas/KPIs listados são requisitos mínimos — inclua todos, complementando (nunca substituindo) o que o usuário pediu. Devolva apenas o JSON do Blueprint em PORTUGUÊS DO BRASIL.`,
              temperature: 0.6,
            },
          });
          try {
            const parsed = JSON.parse(extractJson(res.text)) as Blueprint;
            if (!parsed || !Array.isArray(parsed.modules)) throw new Error("BLUEPRINT_INVALID_SHAPE");
            if (!parsed.design) throw new Error("BLUEPRINT_MISSING_DESIGN");
            // Etapa 4.2 — completa chaves ausentes via regra determinística e audita.
            const missing = auditBlueprintDesign(parsed.design);
            if (missing.length > 0) {
              console.warn(`[blueprint] design incompleto (${missing.length}): ${missing.join(",")} — completando via fallback determinístico`);
            }
            parsed.design = completeBlueprintDesign(parsed.design);
            return parsed;
          } catch (e) {
            parseError = (e as Error).message;
            return {} as Blueprint;
          }
        },
        evaluate: (bp) => {
          if (parseError) {
            return {
              score: 0,
              passed: false,
              issues: [{ code: "INVALID_JSON", message: `JSON/shape inválido: ${parseError}`, weight: 100 }],
            };
          }
          return evaluateBlueprint(bp as unknown as Parameters<typeof evaluateBlueprint>[0]);
        },
      });
      return gate.output;
    } catch (qgErr) {
      if (qgErr instanceof QualityGateFailure) {
        console.warn(`[blueprint] Quality Gate reprovou (score ${qgErr.report.score}, ${qgErr.attempts} tentativa(s)); seguindo sem blueprint.`);
        await logQualityFallback({
          flow: "system-blueprint",
          userId,
          reason: `quality_gate_failed_score_${qgErr.report.score}`,
          attempts: qgErr.attempts,
          score: qgErr.report.score,
          issues: qgErr.report.issues,
          startedAt,
          meta: { category: category ?? "auto", niche: nichePack?.key ?? null, result: "null" },
        });
        return null;
      }
      throw qgErr;
    }
  } catch (err) {
    const reason = (err as Error).message;
    console.warn("[blueprint] planner falhou, seguindo sem blueprint:", reason);
    await logQualityFallback({
      flow: "system-blueprint",
      userId,
      reason,
      startedAt,
      meta: { category: category ?? "auto", result: "null", source: "planner_error" },
    });
    return null;
  }
}

export function blueprintToDirective(bp: Blueprint): string {
  return [
    "BLUEPRINT APROVADO — use exatamente esta arquitetura ao gerar o SystemSpec.",
    `Negócio: ${bp.businessName} | Nicho: ${bp.niche}`,
    `Objetivo: ${bp.goal}`,
    `Público: ${bp.audience}`,
    `Módulos: ${bp.modules.map((m) => `${m.name}(${m.entities.join(",")})`).join(" | ")}`,
    `Páginas: ${bp.pages.map((p) => `${p.slug}:${p.type}`).join(" | ")}`,
    `Navegação: ${bp.navigation.map((n) => n.label).join(" · ")}`,
    `KPIs: ${bp.kpis.join(" · ")}`,
    `Gráficos: ${bp.charts.join(" · ")}`,
    `Design: mood=${bp.design.mood} primary=${bp.design.primary} accent=${bp.design.accent} font=${bp.design.font} layout=${bp.design.layout}`,
    `UX: ${bp.uxNotes}`,
    "Mantenha modules/pages/navigation/components fiéis ao blueprint. Entidades reais do domínio.",
  ].join("\n");
}
