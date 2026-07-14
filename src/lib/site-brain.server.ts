/**
 * Nexora Site Brain — pipeline obrigatório antes de gerar qualquer site.
 *
 *  Prompt → Análise → Biblioteca Nexora → Plano por nicho → Nome inteligente
 *
 * Garante que toda geração:
 *  - Compreende o nicho/contexto;
 *  - Usa OBRIGATORIAMENTE a Biblioteca Nexora (componentes/refs);
 *  - Gera estrutura única por nicho;
 *  - NUNCA usa o prompt como título.
 */
import { aiGateway } from "./ai/gateway.server";
import { runWithQualityGate, QualityGateFailure, evaluateReasoning, logQualityFallback } from "./quality-gate.server";

export type NicheKey =
  | "barbearia" | "salao" | "restaurante" | "pet" | "advogado"
  | "academia" | "clinica" | "ecommerce" | "mercado" | "app"
  | "saas" | "agencia" | "curso" | "imobiliaria" | "influencer"
  | "landing";

const NICHE_HINTS: Record<NicheKey, string[]> = {
  barbearia: ["barbearia", "barber", "barbeiro", "corte masculino"],
  salao: ["salão", "salao", "cabeleireiro", "estética", "estetica", "manicure", "beleza"],
  restaurante: ["restaurante", "bistrô", "bistro", "gastronom", "pizzaria", "hambúrguer", "hamburger", "delivery comida", "cafeteria", "café "],
  pet: ["pet", "petshop", "veterin", "banho e tosa", "cachorro", "gato"],
  advogado: ["advogad", "advocacia", "jurídic", "juridic", "escritório de direito"],
  academia: ["academia", "crossfit", "personal", "treino", "fitness", "musculação"],
  clinica: ["clínica", "clinica", "odontolog", "dentista", "médic", "medic", "fisioterap", "psicolog", "estética avançada"],
  ecommerce: ["ecommerce", "e-commerce", "loja online", "loja virtual", "marketplace", "produtos"],
  mercado: ["mercado", "hortifruti", "supermercado", "atacad"],
  app: ["app ", "aplicativo", "mobile app"],
  saas: ["saas", "plataforma", "software", "sistema", "dashboard"],
  agencia: ["agência", "agencia", "marketing digital", "tráfego", "trafego"],
  curso: ["curso", "infoprodut", "treinamento", "mentoria", "ebook"],
  imobiliaria: ["imobili", "imóv", "imov", "corretor", "aluguel"],
  influencer: ["influencer", "creator", "podcast", "youtuber", "personal brand"],
  landing: [],
};

const NICHE_SECTIONS: Record<NicheKey, string[]> = {
  barbearia:   ["hero", "diferenciais", "serviços com preços", "equipe", "galeria de cortes", "depoimentos", "agendamento", "localização", "contato whatsapp"],
  salao:       ["hero", "procedimentos", "equipe", "antes e depois", "depoimentos", "agendamento", "localização", "instagram"],
  restaurante: ["hero", "ambiente", "cardápio destaque", "menu completo", "fotos dos pratos", "reservas", "delivery", "localização", "contato"],
  pet:         ["hero", "serviços", "veterinário", "banho e tosa", "produtos", "depoimentos", "agendamento", "localização"],
  advogado:    ["hero", "áreas de atuação", "sobre o escritório", "diferenciais", "casos de sucesso", "perguntas frequentes", "consulta", "contato"],
  academia:    ["hero", "modalidades", "estrutura", "professores", "planos", "depoimentos", "aula experimental", "localização"],
  clinica:     ["hero", "especialidades", "equipe médica", "estrutura", "depoimentos", "agendamento", "convênios", "localização"],
  ecommerce:   ["hero", "produtos destaque", "categorias", "diferenciais", "depoimentos", "garantias", "cta compra"],
  mercado:     ["hero", "categorias", "ofertas da semana", "entrega", "lojas físicas", "app", "contato"],
  app:         ["hero", "funcionalidades", "demonstração", "como funciona", "depoimentos", "download", "faq"],
  saas:        ["hero", "problema", "solução", "funcionalidades", "integrações", "social proof", "preços", "faq", "cta"],
  agencia:     ["hero", "serviços", "metodologia", "cases", "resultados", "depoimentos", "proposta", "contato"],
  curso:       ["hero", "para quem é", "o que vai aprender", "módulos", "instrutor", "bônus", "depoimentos", "preço", "garantia", "faq", "cta"],
  imobiliaria: ["hero", "busca", "imóveis destaque", "regiões", "diferenciais", "depoimentos", "consultor", "contato"],
  influencer:  ["hero", "sobre", "trabalhos", "marcas", "mídia", "contato"],
  landing:     ["hero com título impactante e subtítulo", "cta principal acima da dobra", "imagem/mockup/vídeo", "benefícios principais", "como funciona", "diferenciais", "prova social", "depoimentos", "logos de clientes", "estatísticas", "garantias", "faq", "formulário de conversão", "cta final", "rodapé simples"],
};

const NICHE_MOOD: Record<NicheKey, { palette: string; vibe: string }> = {
  barbearia:   { palette: "preto, dourado/cobre, off-white", vibe: "masculino, premium, vintage moderno" },
  salao:       { palette: "rosé, nude, dourado claro, off-white", vibe: "feminino, sofisticado, luxo leve" },
  restaurante: { palette: "tons quentes, terroso, dourado", vibe: "gastronômico, apetitoso, acolhedor" },
  pet:         { palette: "tons pastel quentes + azul ou verde", vibe: "afetivo, alegre, cuidadoso" },
  advogado:    { palette: "azul marinho, off-white, dourado discreto", vibe: "autoridade, confiança, sobriedade" },
  academia:    { palette: "preto + amarelo/verde/laranja vibrante", vibe: "energia, performance, ação" },
  clinica:     { palette: "branco, azul claro, verde menta", vibe: "limpo, profissional, confiável" },
  ecommerce:   { palette: "neutro + 1 cor de marca forte", vibe: "produto em destaque, conversão" },
  mercado:     { palette: "branco, vermelho/verde/laranja", vibe: "fresco, familiar, prático" },
  app:         { palette: "gradiente moderno + dark", vibe: "tech, fluido, inovador" },
  saas:        { palette: "dark + accent vibrante (violeta/ciano)", vibe: "tech premium tipo Linear/Stripe" },
  agencia:     { palette: "dark + accent ousado", vibe: "criativo, ousado, autoridade" },
  curso:       { palette: "dark + accent contrastante", vibe: "transformação, autoridade, urgência" },
  imobiliaria: { palette: "off-white, areia, verde oliva, marinho", vibe: "sofisticado, aspiracional" },
  influencer:  { palette: "alinhada à persona", vibe: "autoral, magnético, pessoal" },
  landing:     { palette: "dark premium", vibe: "Stripe/Linear, conversão direta" },
};

export type ProjectType =
  | "saas" | "ecommerce" | "marketplace" | "landing" | "sales"
  | "institutional" | "restaurant" | "barbershop" | "clinic" | "gym"
  | "petshop" | "realestate" | "office" | "hotel" | "booking"
  | "courses" | "blog" | "portfolio" | "crm" | "erp" | "dashboard" | "system";

export interface PromptAnalysis {
  niche: NicheKey;
  subniche: string;
  audience: string;
  city: string;
  goal: string;
  offer: string;
  differentials: string[];
  tone: string;
  visualStyle: string;
  cta: string;
  businessType: string;
  brandHints: string[];
  isSalesPage?: boolean;
  projectType: ProjectType;
}

const SALES_PAGE_HINTS = [
  "página de venda", "pagina de venda", "página de vendas", "pagina de vendas",
  "página de captura", "pagina de captura",
  "página de lançamento", "pagina de lançamento", "squeeze page",
  "página de oferta", "pagina de oferta", "vsl", "carta de venda",
  "infoprodut", "lançamento", "lancamento", "checkout", "alta conversão",
];

const PROJECT_TYPE_HINTS: Array<[ProjectType, string[]]> = [
  ["ecommerce",     ["loja virtual", "loja online", "e-commerce", "ecommerce", "vender produtos", "catálogo de produtos", "catalogo de produtos", "shop online", "store online"]],
  ["marketplace",   ["marketplace", "multivendor", "multi-vendedor", "vários vendedores", "varios vendedores"]],
  ["saas",          ["saas", "software como serviço", "software as a service", "plataforma de gestão", "plataforma de gestao", "sistema online", "painel administrativo", "área administrativa", "area administrativa"]],
  ["crm",           ["crm", "gestão de clientes", "gestao de clientes", "pipeline de vendas"]],
  ["erp",           ["erp", "gestão empresarial", "gestao empresarial"]],
  ["dashboard",     ["dashboard", "painel de controle", "bi ", "business intelligence"]],
  ["booking",       ["sistema de agendamento", "plataforma de agendamento", "agenda online"]],
  ["courses",       ["plataforma de cursos", "área de membros", "area de membros", "ead ", "lms"]],
  ["restaurant",    ["restaurante", "pizzaria", "hamburgueria", "bistrô", "bistro", "cafeteria", "delivery comida"]],
  ["barbershop",    ["barbearia", "barbeiro", "barber"]],
  ["clinic",        ["clínica", "clinica", "consultório", "consultorio", "dentista", "odontolog", "psicolog", "fisioterap"]],
  ["gym",           ["academia", "crossfit", "estúdio fitness", "estudio fitness"]],
  ["petshop",       ["pet shop", "petshop", "veterinár", "veterinar"]],
  ["realestate",    ["imobiliária", "imobiliaria", "corretor de imóveis", "imóveis à venda", "imoveis a venda"]],
  ["office",        ["escritório de advocacia", "escritorio de advocacia", "escritório contábil", "escritorio contabil"]],
  ["hotel",         ["hotel", "pousada", "resort", "hostel"]],
  ["blog",          ["blog ", "blog de ", "revista digital", "portal de notícias", "portal de noticias"]],
  ["portfolio",     ["portfólio", "portfolio"]],
  ["institutional", ["site institucional", "página institucional", "pagina institucional"]],
  ["sales",         ["página de venda", "pagina de venda", "página de vendas", "pagina de vendas", "carta de venda", "vsl"]],
  ["landing",       ["landing page", "landing"]],
];

export function detectProjectType(prompt: string): ProjectType {
  if (detectSalesPage(prompt)) return "sales";
  const p = prompt.toLowerCase();
  for (const [type, hints] of PROJECT_TYPE_HINTS) {
    if (hints.some((h) => p.includes(h))) return type;
  }
  return "institutional";
}

export function detectSalesPage(prompt: string): boolean {
  const p = prompt.toLowerCase();
  return SALES_PAGE_HINTS.some((h) => p.includes(h));
}

function detectNiche(prompt: string): NicheKey {
  const p = prompt.toLowerCase();
  for (const [key, hints] of Object.entries(NICHE_HINTS) as [NicheKey, string[]][]) {
    if (hints.some((h) => p.includes(h))) return key;
  }
  return "landing";
}

const PROJECT_BLUEPRINTS: Record<ProjectType, { label: string; mustHave: string[]; forbid: string[] }> = {
  saas:          { label: "SaaS COMPLETO — software profissional, funcional e pronto para produção, NUNCA apenas dashboard genérico ou landing page. Deve entregar aplicação completa com landing pública, autenticação, dashboard, MÓDULO PRINCIPAL ESPECÍFICO DO NICHO (nunca genérico), gestão, configurações, financeiro/assinaturas, relatórios, notificações e central de ajuda. Interface premium, UI moderna, UX profissional, responsivo, tema claro/escuro, WCAG, multi-tenant, RBAC, auditoria, i18n. Cada nicho é único: CRM→clientes/funil/oportunidades; ERP→financeiro/estoque/compras; Veterinária→animais/consultas/vacinas/prontuários; Academia→alunos/planos/treinos; Restaurante→pedidos/mesas/cardápio; Pet Shop→banho e tosa/agendamentos/produtos. Banco de dados estruturado com tabelas específicas do nicho, relacionamentos, índices, RLS e auditoria.", mustHave: ["LANDING: hero + benefícios + funcionalidades + demonstração + depoimentos + planos + FAQ + CTA + rodapé", "AUTH: login, cadastro, recuperar senha, verificação de e-mail, sessão segura", "DASHBOARD: visão geral, estatísticas, cards, gráficos, atividades recentes, alertas, atalhos rápidos", "MÓDULO PRINCIPAL específico do nicho (CRM/ERP/Vet/Academia/Restaurante/PetShop/etc) — nunca reutilizar módulo genérico, com telas, fluxos e CRUDs próprios do domínio", "GESTÃO: clientes, usuários, equipes, permissões, papéis (RBAC)", "CONFIGURAÇÕES: perfil, empresa, preferências, notificações, segurança, idioma, tema claro/escuro", "FINANCEIRO: planos, assinaturas, histórico, pagamentos, faturas", "RELATÓRIOS: indicadores, exportação PDF/Excel/CSV, filtros, dashboards analíticos", "NOTIFICAÇÕES: push, e-mail, alertas internos", "CENTRAL DE AJUDA: FAQ, tutoriais, contato, suporte", "REQUISITOS: UI premium, UX profissional, responsividade completa, tema claro/escuro, performance elevada, SEO na landing, acessibilidade WCAG, componentização, multi-tenant, RBAC, auditoria de ações, pesquisa global, filtros avançados, paginação, upload de arquivos, exportação PDF/Excel/CSV, importação de dados, integração com APIs, logs, backup, histórico de alterações", "BANCO DE DADOS: tabelas específicas do nicho com relacionamentos, índices, RLS e auditoria"], forbid: ["dashboard genérico sem módulo do nicho", "reutilização de layout/módulo entre nichos diferentes", "apenas painel administrativo sem landing/auth/financeiro", "landing page isolada sem app funcional", "carta de venda/VSL", "checkout único de produto físico"] },
  ecommerce:     { label: "E-COMMERCE próprio da empresa — objetivo: vender produtos da própria marca/empresa. Não é marketplace (sem múltiplos vendedores). Deve entregar todas as áreas: home, catálogo, produto, carrinho, checkout, minha conta e painel administrativo, com funcionalidades de conversão, pagamentos diversos, frete, SEO e LGPD.", mustHave: ["HOME: navbar com busca, carrinho, lista de desejos, entrar e cadastrar", "HOME: banner principal promocional", "HOME: seção de promoções/ofertas", "HOME: barra/grid de categorias clicáveis", "HOME: produtos em destaque", "HOME: seção de lançamentos", "HOME: produtos mais vendidos", "HOME: vitrine de marcas/parceiros", "HOME: newsletter com captura de e-mail", "CATÁLOGO: visualização em grid e lista", "CATÁLOGO: busca inteligente com sugestões", "CATÁLOGO: filtros por categoria, preço, marca e avaliação", "CATÁLOGO: ordenação por relevância, preço, mais vendidos e novidades", "PRODUTO: galeria de fotos com zoom", "PRODUTO: vídeo do produto", "PRODUTO: descrição detalhada", "PRODUTO: especificações técnicas", "PRODUTO: indicação de estoque/disponibilidade", "PRODUTO: variações (tamanho, cor, modelo) com seleção", "PRODUTO: avaliações de clientes com nota e comentário", "PRODUTO: produtos relacionados", "CARRINHO: atualização de quantidade", "CARRINHO: campo de cupom de desconto", "CARRINHO: cálculo de frete por CEP", "CARRINHO: estimativa de entrega", "CHECKOUT: login do cliente", "CHECKOUT: cadastro de novo cliente", "CHECKOUT: cadastro/escolha de endereço", "CHECKOUT: cálculo de frete e prazo", "CHECKOUT: pagamento (PIX, cartão, boleto)", "CHECKOUT: confirmação do pedido com resumo", "MINHA CONTA: histórico de pedidos com status", "MINHA CONTA: edição de perfil", "MINHA CONTA: gestão de endereços", "MINHA CONTA: lista de favoritos", "PAINEL ADMINISTRATIVO: gestão de produtos", "PAINEL ADMINISTRATIVO: gestão de categorias", "PAINEL ADMINISTRATIVO: controle de estoque", "PAINEL ADMINISTRATIVO: gestão de pedidos", "PAINEL ADMINISTRATIVO: cadastro de clientes", "PAINEL ADMINISTRATIVO: criação de cupons", "PAINEL ADMINISTRATIVO: relatórios de vendas", "PAINEL ADMINISTRATIVO: financeiro", "PAINEL ADMINISTRATIVO: marketing", "FUNCIONALIDADES: carrinho persistente", "FUNCIONALIDADES: lista de desejos", "FUNCIONALIDADES: comparação de produtos", "FUNCIONALIDADES: busca inteligente", "FUNCIONALIDADES: filtros avançados", "FUNCIONALIDADES: pagamentos diversos (PIX, cartão, boleto)", "FUNCIONALIDADES: rastreamento de pedidos", "FUNCIONALIDADES: integração com transportadoras", "FUNCIONALIDADES: cupons de desconto", "FUNCIONALIDADES: frete automático", "FUNCIONALIDADES: sistema de avaliações", "FUNCIONALIDADES: SEO completo (title/description/H1/schema Product/Offer/Review)", "FUNCIONALIDADES: segurança e LGPD", "FUNCIONALIDADES: responsividade total", "FUNCIONALIDADES: alta performance e carregamento rápido", "rodapé completo (institucional, ajuda, pagamentos aceitos com bandeiras, redes sociais, selos de segurança, políticas e LGPD)"], forbid: ["marketplace/multi-vendedor", "carta de venda/VSL", "página única de produto único", "checkout via WhatsApp como única opção", "links externos que tirem do fluxo de compra"] },
  marketplace:   { label: "MARKETPLACE multi-vendedor completo — conecta VÁRIOS vendedores a compradores em uma única plataforma. Não é loja única. Deve entregar TODAS as áreas: home, produto, carrinho, checkout, conta do cliente, painel do vendedor e painel administrativo, com funcionalidades transversais (busca inteligente, filtros, favoritos, comparação, avaliações, chat, notificações, rastreamento, cashback, cupons, afiliados, comissão automática, segurança/LGPD, SEO).", mustHave: ["HOME: navbar com busca inteligente global + localização + login/cadastro + carrinho + favoritos", "HOME: banner principal rotativo", "HOME: barra/grid de categorias clicáveis", "HOME: produtos em destaque", "HOME: seção de ofertas com desconto", "HOME: produtos recomendados (personalização)", "HOME: bloco de avaliações reais de compradores", "HOME: vitrine de lojas parceiras/vendedores em destaque", "PRODUTO: galeria de fotos com zoom + vídeos", "PRODUTO: descrição completa + especificações técnicas", "PRODUTO: avaliações com nota + perguntas e respostas", "PRODUTO: produtos relacionados e do mesmo vendedor", "CARRINHO: cupom, cálculo de frete por CEP, controle de quantidade, total detalhado", "CHECKOUT: login/cadastro, endereço, forma de pagamento, resumo do pedido antes de confirmar", "CONTA DO CLIENTE: pedidos com status/rastreamento, favoritos, endereços salvos, meios de pagamento", "PAINEL DO VENDEDOR: cadastro de produtos, controle de estoque, gestão de pedidos, financeiro/repasses, relatórios, cupons próprios, avaliações recebidas", "PAINEL ADMINISTRATIVO: gestão e aprovação de vendedores, comissões, categorias, produtos, clientes, financeiro global, relatórios consolidados", "FUNCIONALIDADES: busca inteligente com sugestões, filtros avançados, favoritos, comparação de produtos, sistema de avaliações, chat comprador-vendedor, notificações, rastreamento de pedidos, cashback, cupons, programa de afiliados, comissão automática por venda", "SEGURANÇA e LGPD explícitas + selos de compra segura", "SEO on-page em produtos e categorias (title/description/schema Product+Offer+AggregateRating)", "rodapé com áreas separadas comprador / vendedor / institucional / legal (política, termos, LGPD)"], forbid: ["estrutura de loja única/single-seller", "página de produto único", "carta de venda/VSL", "landing page de conversão simples", "esconder área do vendedor ou área administrativa"] },
  landing:       { label: "LANDING PAGE — PÁGINA ÚNICA focada em UM único objetivo de conversão (capturar lead, agendar, baixar material, iniciar teste ou solicitar orçamento). Não é SaaS, não é site institucional, não é app. Fala EXCLUSIVAMENTE da oferta específica. Navegação mínima ou inexistente. CTAs repetidos estrategicamente. Copy persuasiva PT-BR, alto contraste do CTA, microanimações discretas, design premium, totalmente responsiva, SEO básico (title/description/H1/OG), carregamento rápido.", mustHave: ["hero com título impactante + subtítulo claro da oferta + CTA principal acima da dobra + imagem/mockup/vídeo", "benefícios principais (mínimo 4)", "como funciona (passos numerados)", "diferenciais", "prova social", "depoimentos reais com nome/foto/cargo (mínimo 3)", "logos de clientes/parceiros (quando fizer sentido)", "estatísticas/números de impacto", "garantias explícitas", "FAQ (mínimo 5)", "formulário de captura objetivo (mínimo de campos)", "CTA final reforçado", "rodapé simples (marca, contato, legal)"], forbid: ["menu de navegação completo tipo site institucional", "múltiplos objetivos concorrentes na mesma página", "múltiplas páginas/rotas — a landing é ÚNICA", "dashboard, painel, área do cliente, área administrativa", "login, cadastro, autenticação (a menos que seja o CTA único da oferta)", "abas internas de aplicativo (SaaS/app)", "catálogo, e-commerce, marketplace", "sobre nós, blog, serviços múltiplos (site institucional)", "links externos que tirem o visitante do fluxo", "seções decorativas sem função de conversão", "conteúdo genérico não relacionado à oferta específica"] },
  sales:         { label: "PÁGINA DE VENDAS (Sales Page) — PÁGINA ÚNICA sobre UM produto/serviço específico. NÃO É SaaS, NÃO É SITE, NÃO É APP. Se o produto for '30 receitas para pets', a página fala EXCLUSIVAMENTE dessas 30 receitas: o que são, para quem, benefícios, o que está incluso, bônus, garantia, preço e checkout. Objetivo único: convencer o visitante a COMPRAR. Copy extremamente persuasiva PT-BR, hierarquia visual perfeita, CTA sempre visível (sticky/repetido a cada bloco), layout otimizado para leitura longa com respiros, elementos de confiança em todo o fluxo, alta velocidade, SEO on-page (title/description/H1/OG/schema Product+Offer+FAQ), responsividade total, foco em CONVERSÃO MÁXIMA.", mustHave: ["hero extremamente persuasivo (headline impactante + subheadline clara + CTA principal + vídeo de vendas/VSL opcional ou imagem/mockup)", "demonstração do produto/serviço em uso", "bloco de problema (dor real do público)", "bloco de solução (como o produto resolve)", "benefícios (mínimo 6, orientados a resultado, não a features)", "funcionalidades detalhadas", "antes e depois (transformação visual ou numérica)", "o que está incluso (lista completa da entrega/pacote)", "bônus (mínimo 3, com valor percebido individual)", "garantia explícita (prazo + condições, selo visível)", "provas sociais (números, mídia, marcas)", "estudos de caso reais (mínimo 2 com resultado mensurável)", "depoimentos (mínimo 5, com nome/foto/cargo/resultado)", "FAQ (mínimo 8 perguntas)", "objeções respondidas (bloco dedicado quebrando as principais)", "escassez (vagas/estoque limitado quando aplicável)", "urgência (prazo/timer da oferta)", "comparação com concorrentes/alternativas (tabela)", "bloco de preço com ancoragem (de/por)", "parcelamento visível", "checkout integrado ou CTA direto para checkout", "CTA final reforçado após garantia", "rodapé enxuto (marca, contato, legal, política, termos)"], forbid: ["menu de navegação completo tipo site institucional", "múltiplas ofertas concorrentes na mesma página", "múltiplas páginas/rotas — a página de vendas é ÚNICA", "dashboard, painel, área do cliente, área administrativa", "login, cadastro, autenticação, recuperar senha", "abas internas de aplicativo (SaaS/app)", "catálogo de vários produtos, marketplace, e-commerce", "sobre nós, blog, serviços múltiplos, portfólio (site institucional)", "links externos que tirem o visitante do fluxo de compra", "seções decorativas sem função de conversão", "CTA genérico tipo 'saiba mais' no lugar do CTA de compra", "conteúdo genérico não relacionado ao produto específico anunciado"] },
  institutional: { label: "SITE INSTITUCIONAL", mustHave: ["hero", "sobre a empresa", "serviços", "diferenciais", "equipe", "depoimentos", "contato com localização"], forbid: ["preços agressivos", "timer de oferta", "carta de venda"] },
  restaurant:    { label: "SITE DE RESTAURANTE", mustHave: ["hero apetitoso", "destaques do cardápio", "menu completo categorizado (entradas, principais, sobremesas, bebidas) com preços", "galeria do ambiente", "reservas e delivery", "horário de funcionamento", "localização com mapa"], forbid: [] },
  barbershop:    { label: "SITE DE BARBEARIA", mustHave: ["hero", "serviços com preços e duração", "equipe de barbeiros", "galeria de cortes", "agendamento online", "horário", "localização"], forbid: [] },
  clinic:        { label: "SITE DE CLÍNICA", mustHave: ["hero", "especialidades médicas", "equipe médica com CRM", "estrutura", "convênios aceitos", "agendamento", "localização"], forbid: [] },
  gym:           { label: "SITE DE ACADEMIA", mustHave: ["hero", "modalidades", "estrutura", "professores", "planos com preços", "aula experimental grátis", "horário"], forbid: [] },
  petshop:       { label: "SITE DE PET SHOP", mustHave: ["hero", "serviços (banho, tosa, hospedagem)", "produtos", "veterinário", "agendamento", "localização"], forbid: [] },
  realestate:    { label: "SITE DE IMOBILIÁRIA", mustHave: ["hero com busca avançada (tipo, bairro, preço, quartos)", "imóveis em destaque (cards com foto, preço, área, quartos, banheiros)", "regiões e bairros atendidos", "consultores", "depoimentos", "contato"], forbid: [] },
  office:        { label: "SITE DE ESCRITÓRIO PROFISSIONAL", mustHave: ["hero", "áreas de atuação", "sobre o escritório", "equipe", "cases e resultados", "contato"], forbid: [] },
  hotel:         { label: "SITE DE HOTEL", mustHave: ["hero", "quartos e suítes com preços", "comodidades", "galeria", "reservas com calendário", "localização e atrações"], forbid: [] },
  booking:       { label: "PLATAFORMA DE AGENDAMENTO online", mustHave: ["navbar com login", "hero com demo da agenda", "como funciona (3 passos)", "agenda visual demonstrada", "serviços cadastráveis", "planos por profissional", "login e cadastro", "depoimentos"], forbid: [] },
  courses:       { label: "PLATAFORMA DE CURSOS (EAD / LMS)", mustHave: ["navbar com login do aluno", "hero com player demo", "catálogo de cursos (grid com cards)", "categorias de cursos", "instrutores", "depoimentos de alunos", "planos de assinatura", "área do aluno mencionada", "certificado"], forbid: [] },
  blog:          { label: "BLOG / REVISTA DIGITAL", mustHave: ["hero editorial", "categorias", "posts em destaque (cards com imagem)", "feed cronológico", "autor", "newsletter"], forbid: ["preços", "checkout", "carta de venda"] },
  portfolio:     { label: "PORTFÓLIO PROFISSIONAL", mustHave: ["hero pessoal", "sobre", "projetos em grid", "skills e serviços", "depoimentos", "contato"], forbid: [] },
  crm:           { label: "CRM completo (sistema, NUNCA landing)", mustHave: ["navbar app com login", "hero com pipeline kanban real visualizado", "kanban de leads e oportunidades", "dashboard de métricas (vendas, conversão, ticket)", "agenda de tarefas e follow-ups", "área de clientes e leads", "relatórios", "integrações (WhatsApp, e-mail, calendário)", "planos por usuário", "FAQ"], forbid: ["carta de venda", "infoproduto"] },
  erp:           { label: "ERP completo (sistema de gestão empresarial)", mustHave: ["navbar app com login", "hero com módulos visualizados (financeiro, estoque, compras, vendas, RH)", "dashboard executivo", "módulo financeiro (contas a pagar e receber)", "módulo de estoque", "módulo de vendas e compras", "módulo de funcionários", "integrações fiscais (NFe)", "planos por empresa", "FAQ"], forbid: ["carta de venda"] },
  dashboard:     { label: "DASHBOARD / BI", mustHave: ["navbar app", "hero com gráficos reais em SVG", "métricas em cards (KPIs)", "tabelas de dados", "filtros e período", "fontes de dados e integrações", "planos"], forbid: [] },
  system:        { label: "SISTEMA WEB / Plataforma Digital", mustHave: ["navbar app com login", "hero com preview real da interface", "funcionalidades organizadas", "fluxo de uso (passos)", "área administrativa mencionada", "planos", "FAQ"], forbid: ["carta de venda"] },

};

export function blueprintFor(type: ProjectType) {
  return PROJECT_BLUEPRINTS[type] ?? PROJECT_BLUEPRINTS.institutional;
}

/**
 * Auditoria automática: verifica se o conteúdo textual do site cobre as seções
 * obrigatórias do blueprint e não invade tópicos proibidos.
 * Retorna { ok, missing, violated, score (0-1) }.
 */
export function validateAgainstBlueprint(
  textBlob: string,
  type: ProjectType,
): { ok: boolean; missing: string[]; violated: string[]; score: number } {
  const bp = blueprintFor(type);
  const norm = textBlob.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const keywords = (phrase: string) =>
    phrase
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 4 && !["para","com","sem","mais","real","reais","completo","completa"].includes(w));
  const hits = (phrase: string) => {
    const kws = keywords(phrase);
    if (!kws.length) return true;
    const found = kws.filter((k) => norm.includes(k)).length;
    return found / kws.length >= 0.5;
  };
  const missing = bp.mustHave.filter((m) => !hits(m));
  const violated = bp.forbid.filter((f) => hits(f));
  const score = bp.mustHave.length
    ? 1 - missing.length / bp.mustHave.length - violated.length * 0.15
    : 1;
  const threshold = bp.mustHave.length >= 6 ? 0.55 : 0.7;
  return { ok: score >= threshold && violated.length === 0, missing, violated, score };
}


function detectCity(prompt: string): string {
  const m = prompt.match(/em\s+([A-ZÀ-Ý][a-zà-ÿ]+(?:\s+[A-ZÀ-Ý][a-zà-ÿ]+)*)/);
  return m?.[1] ?? "";
}

/** Heurística + LLM curto para enriquecer o briefing. Nunca falha. */
export async function analyzePrompt(prompt: string, userId: string): Promise<PromptAnalysis> {
  const niche = detectNiche(prompt);
  const city = detectCity(prompt);
  const projectType = detectProjectType(prompt);
  const explicitSales = detectSalesPage(prompt) || projectType === "sales" || projectType === "landing";
  const base: PromptAnalysis = {
    niche,
    subniche: "",
    audience: "",
    city,
    goal: projectType === "ecommerce" ? "compra" : projectType === "saas" ? "trial/lead" : "agendamento/contato",
    offer: "",
    differentials: [],
    tone: NICHE_MOOD[niche].vibe,
    visualStyle: NICHE_MOOD[niche].palette,
    cta: "Fale no WhatsApp",
    businessType: niche,
    brandHints: [],
    isSalesPage: explicitSales,
    projectType,
  };

  const startedAt = Date.now();
  try {
    const gate = await runWithQualityGate<PromptAnalysis>({
      flow: "site-brain",
      userId,
      minScore: 70,
      maxAttempts: 2,
      meta: { niche, projectType },
      generate: async (attempt, previous) => {
        const reinforcement = previous
          ? `\n\n⚠ QUALITY GATE — tentativa ${attempt}. Reprovado (score ${previous.report.score}). Corrigir: ${previous.report.issues.map((i) => i.message).slice(0, 6).join("; ")}.`
          : "";
        const { text } = await aiGateway.generate({
          userId,
          taskType: "simple",
          ruleCategory: "brain:projects",
          rateLimit: false,
          request: {
            temperature: 0.3,
            system:
              "Você é analista de briefings. Receba um prompt curto e devolva SOMENTE um JSON com: niche, subniche, audience, city, goal, offer, differentials (array), tone, visualStyle, cta, businessType, brandHints (3 a 6 sugestões curtas de nomes comerciais plausíveis em PT-BR, sem usar o prompt literal). Sem markdown. Sem comentários.",
            prompt: `Prompt: """${prompt}"""\nNicho detectado por heurística: ${niche}. Use isso como base.${reinforcement}`,
          },
        });
        const raw = text.match(/\{[\s\S]*\}/)?.[0];
        if (!raw) return base;
        try {
          const j = JSON.parse(raw.replace(/```json|```/g, "")) as Partial<PromptAnalysis>;
          return {
            ...base,
            ...j,
            niche: (j.niche && (j.niche as NicheKey) in NICHE_SECTIONS ? (j.niche as NicheKey) : niche),
            brandHints: Array.isArray(j.brandHints) ? j.brandHints.slice(0, 6) : [],
            differentials: Array.isArray(j.differentials) ? j.differentials.slice(0, 6) : [],
            isSalesPage: base.isSalesPage,
            projectType: base.projectType,
          };
        } catch {
          return base;
        }
      },
      evaluate: (r) => evaluateReasoning(r),
    });
    return gate.output;
  } catch (err) {
    if (err instanceof QualityGateFailure) {
      await logQualityFallback({
        flow: "site-brain",
        userId,
        reason: "quality-gate-failed",
        attempts: err.attempts,
        score: err.report.score,
        issues: err.report.issues,
        startedAt,
        meta: { niche },
      });
    } else {
      console.warn("[site-brain] analyzePrompt LLM falhou, usando heurística", err);
      await logQualityFallback({ flow: "site-brain", userId, reason: `error: ${String(err).slice(0, 160)}`, startedAt });
    }
    return base;
  }
}

export interface LibraryComponent {
  name: string;
  category: string;
  niche: string | null;
  description: string | null;
  tags: string[] | null;
  html: string;
  css: string | null;
  ranking_score: number | null;
}

export interface LibrarySkeleton {
  /** Para cada categoria-chave, o melhor componente disponível. */
  byCategory: Record<string, LibraryComponent | undefined>;
  /** Lista ordenada de categorias na ordem em que devem aparecer no site. */
  order: string[];
}

const SITE_CATEGORIES = [
  "navbar", "hero", "features", "social_proof", "testimonials",
  "pricing", "faq", "forms", "cta", "footer",
] as const;

/** Busca componentes da Biblioteca Nexora para o nicho — agora com HTML/CSS real. */
export async function fetchNicheLibrary(niche: NicheKey) {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("nexora_design_components")
      .select("name, category, niche, description, tags, html, css, ranking_score")
      .eq("status", "active")
      .or(`niche.eq.${niche},niche.eq.landing,niche.is.null`)
      .order("ranking_score", { ascending: false })
      .limit(120);
    const { data: refs } = await supabaseAdmin
      .from("nexora_design_references")
      .select("title, niche, category, notes")
      .or(`niche.eq.${niche},niche.is.null`)
      .order("quality_score", { ascending: false })
      .limit(8);
    return {
      components: (data ?? []) as LibraryComponent[],
      references: refs ?? [],
    };
  } catch (err) {
    console.warn("[site-brain] fetchNicheLibrary falhou", err);
    return { components: [] as LibraryComponent[], references: [] as Array<Record<string, unknown>> };
  }
}

/**
 * Monta o esqueleto do site escolhendo o melhor componente da biblioteca por categoria.
 * Prioriza componentes do nicho exato; cai para landing/genérico.
 */
export function buildLibrarySkeleton(
  components: LibraryComponent[],
  niche: NicheKey,
): LibrarySkeleton {
  const byCategory: Record<string, LibraryComponent | undefined> = {};
  for (const cat of SITE_CATEGORIES) {
    const candidates = components.filter((c) => c.category === cat);
    const exact = candidates.find((c) => c.niche === niche);
    const generic = candidates.find((c) => c.niche === "landing" || c.niche == null);
    byCategory[cat] = exact ?? generic ?? candidates[0];
  }
  return { byCategory, order: [...SITE_CATEGORIES] };
}

/** Estrutura obrigatória de seções por nicho. */
export function sectionPlan(niche: NicheKey): string[] {
  return NICHE_SECTIONS[niche] ?? NICHE_SECTIONS.landing;
}

function normForBrand(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

function brandTokenOverlap(brand: string, prompt: string): number {
  const tok = (s: string) =>
    new Set(normForBrand(s).split(/[^a-z0-9]+/).filter((t) => t.length >= 4));
  const b = tok(brand);
  const p = tok(prompt);
  if (b.size === 0) return 1;
  let overlap = 0;
  for (const t of b) if (p.has(t)) overlap++;
  return overlap / b.size;
}

/** Detecta se a marca proposta reusa o prompt. Retorna "" para o caller renomear. */
export function ensureBrand(candidate: string, prompt: string, hints: string[]): string {
  const c = normForBrand(candidate);
  const looksLikePrompt =
    !c ||
    c.length > 40 ||
    c.startsWith("crie ") ||
    c.startsWith("faça ") ||
    c.startsWith("preciso ") ||
    c.startsWith("quero ") ||
    /\b(site|landing|página|pagina|para uma?|de um|de uma|website|portfolio)\b/.test(c) ||
    brandTokenOverlap(candidate, prompt) >= 0.5;
  if (!looksLikePrompt) return candidate;
  const fromHints = (hints ?? []).find(
    (h) => h && h.length >= 3 && h.length <= 32 && brandTokenOverlap(h, prompt) < 0.5,
  );
  if (fromHints) return fromHints;
  return ""; // sinaliza para o caller renomear via brand-engine
}

/** Compacta o HTML de um componente para caber no contexto da IA sem perder estrutura. */
function compactHtml(html: string, max = 600): string {
  const cleaned = html.replace(/\s+/g, " ").trim();
  return cleaned.length > max ? cleaned.slice(0, max) + "…" : cleaned;
}

export function briefingForPrompt(
  a: PromptAnalysis,
  lib: Awaited<ReturnType<typeof fetchNicheLibrary>>,
  skeleton?: LibrarySkeleton,
): string {
  const refSummary = lib.references
    .slice(0, 6)
    .map((r) => {
      const rec = r as { title?: string; notes?: string };
      return `- ${rec.title ?? "ref"}${rec.notes ? ` — ${rec.notes}` : ""}`;
    })
    .join("\n");
  const sections = sectionPlan(a.niche).join(" → ");
  const bp = blueprintFor(a.projectType);

  const skeletonBlock = skeleton
    ? skeleton.order
        .map((cat) => {
          const comp = skeleton.byCategory[cat];
          if (!comp) return `- [${cat}] (sem componente — gerar seção padrão)`;
          return `- [${cat}] ${comp.name}${comp.description ? ` — ${comp.description}` : ""}\n    HTML-base: ${compactHtml(comp.html)}`;
        })
        .join("\n")
    : "(biblioteca indisponível)";

  const complexHeavy: ProjectType[] = ["saas","crm","erp","dashboard","marketplace","system","booking","courses","ecommerce"];
  const complexity = complexHeavy.includes(a.projectType) ? "ALTA (aplicação web complexa, múltiplos módulos, dashboards, CRUD, permissões)" : a.projectType === "landing" || a.projectType === "sales" ? "BAIXA (página única focada em conversão)" : "MÉDIA (site multipágina com áreas funcionais)";

  const engineeringMandate = complexHeavy.includes(a.projectType) ? `
MODO ENGENHEIRA DE SOFTWARE FULL STACK — OBRIGATÓRIO:
Você NÃO está criando uma landing page. Você está projetando uma APLICAÇÃO WEB COMPLETA com aparência de produto real (estilo Linear, Notion, Stripe Dashboard, Vercel).
Antes de gerar, planeje internamente: (1) páginas/rotas, (2) componentes reutilizáveis, (3) modelo de dados, (4) fluxos de navegação, (5) permissões/roles, (6) integrações.
Entregue na PRIMEIRA tela do produto:
- Navbar de app (logo + navegação principal + busca + perfil/avatar + notificações).
- Sidebar fixa com módulos reais do tipo de projeto (ex.: CRM → Leads, Pipeline, Clientes, Tarefas, Relatórios, Configurações).
- Conteúdo principal mostrando MOCKUP REAL do produto: dashboard com cards de KPI, gráficos SVG inline com dados plausíveis, tabela com 6-10 linhas de dados realistas, kanban/listas conforme o tipo.
- Estados de UI completos: hover, active, badges de status, avatares, tags coloridas.
- Tipografia, espaçamento e densidade de SaaS profissional (não copy de marketing inflada).
- Logo abaixo do mockup: seções de "Funcionalidades por módulo" (grid detalhado), "Integrações" (logos), "Planos" (free/pro/elite com features reais), "FAQ" e "CTA de teste grátis".
PROIBIDO: hero gigante com copy de carta de venda, timer de oferta, depoimentos genéricos no topo, bônus de infoproduto, "garantia de 7 dias", emojis em CTA.` : "";

  return `
═══════════════════ BRIEFING ESTRATÉGICO NEXORA ═══════════════════
TIPO DE PROJETO: ${bp.label}
COMPLEXIDADE: ${complexity}
NICHO: ${a.niche}${a.subniche ? ` / ${a.subniche}` : ""}
PÚBLICO: ${a.audience || "não especificado"}
CIDADE: ${a.city || "não especificada"}
OBJETIVO: ${a.goal}
OFERTA: ${a.offer || "principal serviço do nicho"}
DIFERENCIAIS: ${a.differentials.join(", ") || "definir de forma plausível para o nicho"}
TOM: ${a.tone}
ESTILO VISUAL: ${a.visualStyle}
CTA PRINCIPAL: ${a.cta}
${engineeringMandate}

ESTRUTURA OBRIGATÓRIA DO TIPO DE PROJETO (NÃO É LANDING/PÁGINA DE VENDAS a menos que indicado acima):
${bp.mustHave.map((s, i) => `${i + 1}. ${s}`).join("\n")}
${bp.forbid.length ? `\nPROIBIDO neste tipo de projeto: ${bp.forbid.join("; ")}.` : ""}

ESTRUTURA SECUNDÁRIA POR NICHO (use como complemento):
${sections}

ESQUELETO DA BIBLIOTECA NEXORA (cada categoria já tem um componente real escolhido — sua tarefa é APENAS preencher textos coerentes com a estrutura abaixo, NÃO inventar layout novo):
${skeletonBlock}

REFERÊNCIAS DE DESIGN:
${refSummary || "(usar referências mentais: Stripe, Linear, Apple, Framer, Vercel, Notion)"}

REGRAS DURAS:
- Entregue a ESTRUTURA OBRIGATÓRIA DO TIPO acima — não substitua por landing/sales page.
- Brand: nome comercial inventado, 1-3 palavras, SEM nenhuma palavra do pedido original.
- Não copie frases do briefing como copy do site.
- Copy específica do nicho ${a.niche}, vocabulário real.
- Paleta e tipografia coerentes com: ${a.visualStyle}.
- Sem placeholders, sem "lorem ipsum", sem "em breve", sem botões sem destino.

AUTOVALIDAÇÃO ANTES DE ENTREGAR (corrija internamente se qualquer item falhar):
1. O resultado corresponde EXATAMENTE ao tipo de projeto e complexidade acima?
2. Todas as seções da estrutura obrigatória estão presentes e com conteúdo real?
3. Para aplicações complexas: existe mockup funcional (sidebar + dashboard + dados realistas)?
4. Parece um produto desenvolvido por uma equipe profissional de software?
═══════════════════════════════════════════════════════════════════
`.trim();
}


