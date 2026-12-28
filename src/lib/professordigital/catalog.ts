export type Level = "iniciante" | "intermediario" | "avancado";
export const LEVELS: [Level, string][] = [["iniciante", "🌱 Iniciante"], ["intermediario", "📚 Intermediário"], ["avancado", "🚀 Avançado"]];
export const GOALS = ["Fazer minha primeira venda", "Criar meu negócio", "Aumentar minhas vendas", "Aprender uma habilidade", "Trabalhar com marketing digital", "Criar uma renda online"];

export const CATEGORIES: { name: string; icon: string; items: string[] }[] = [
  { name: "Vendas", icon: "🚀", items: ["Vendas no X1", "WhatsApp", "Copywriting", "Oferta", "Negociação"] },
  { name: "Tráfego", icon: "📈", items: ["Meta Ads", "Google Ads", "TikTok Ads", "Remarketing"] },
  { name: "E-commerce", icon: "🛒", items: ["Dropshipping", "Loja virtual", "Produtos", "Marketplace"] },
  { name: "Conteúdo", icon: "📱", items: ["Instagram", "TikTok", "Reels", "Criativos", "Conteúdo viral"] },
  { name: "Inteligência Artificial", icon: "🤖", items: ["IA para marketing", "Automação", "Criação de conteúdo", "Atendimento"] },
  { name: "Negócios", icon: "💰", items: ["Afiliados", "Produtos digitais", "Infoprodutos", "Funil de vendas", "Escala"] },
];

export const TOPICS: { name: string; cat: string; icon: string; desc: string; level: string; min: number }[] = [
  { name: "Dropshipping", cat: "E-commerce", icon: "🛒", desc: "Aprenda como funciona, como encontrar produtos, criar uma operação e realizar suas primeiras vendas.", level: "Iniciante", min: 25 },
  { name: "Vendas no X1 pelo WhatsApp", cat: "Vendas", icon: "💬", desc: "Abordagem, qualificação, construção de valor e fechamento em conversas individuais.", level: "Iniciante", min: 25 },
  { name: "Meta Ads", cat: "Tráfego", icon: "📈", desc: "Estrutura de campanhas, públicos, criativos e leitura das métricas principais.", level: "Intermediário", min: 30 },
  { name: "Google Ads", cat: "Tráfego", icon: "🔎", desc: "Rede de pesquisa, palavras-chave, anúncios e controle de orçamento.", level: "Intermediário", min: 30 },
  { name: "TikTok Ads", cat: "Tráfego", icon: "🎯", desc: "Como anunciar com vídeos curtos nativos e testar criativos.", level: "Intermediário", min: 25 },
  { name: "Copywriting", cat: "Vendas", icon: "✍️", desc: "Escrever textos que explicam valor com clareza e levam à ação.", level: "Iniciante", min: 20 },
  { name: "Como criar uma oferta", cat: "Vendas", icon: "🎁", desc: "Promessa, entrega, bônus, garantia e preço — montados de forma coerente.", level: "Iniciante", min: 20 },
  { name: "Funil de vendas", cat: "Negócios", icon: "🧭", desc: "As etapas do contato até a compra e como medir cada uma.", level: "Iniciante", min: 25 },
  { name: "Afiliados", cat: "Negócios", icon: "🤝", desc: "Como funciona a venda de produtos de terceiros por comissão.", level: "Iniciante", min: 20 },
  { name: "Infoprodutos", cat: "Negócios", icon: "🎓", desc: "Do conhecimento ao produto digital: formato, entrega e venda.", level: "Iniciante", min: 25 },
  { name: "Instagram", cat: "Conteúdo", icon: "📸", desc: "Perfil, conteúdo, frequência e conversão de seguidores em clientes.", level: "Iniciante", min: 20 },
  { name: "Criativos", cat: "Conteúdo", icon: "🎨", desc: "Como criar imagens e vídeos de anúncio que chamam atenção e explicam.", level: "Intermediário", min: 20 },
  { name: "IA para marketing", cat: "Inteligência Artificial", icon: "🤖", desc: "Usar IA para ideias, textos, atendimento e análise com responsabilidade.", level: "Iniciante", min: 20 },
  { name: "Email marketing", cat: "Negócios", icon: "✉️", desc: "Lista, sequências, segmentação e métricas de e-mail.", level: "Intermediário", min: 20 },
  { name: "SEO", cat: "Conteúdo", icon: "🌐", desc: "Como aparecer no Google de forma orgânica com conteúdo útil.", level: "Intermediário", min: 30 },
  { name: "Precificação", cat: "Negócios", icon: "🏷️", desc: "Custos, margem, percepção de valor e testes de preço.", level: "Intermediário", min: 20 },
];

export const TRACKS: { id: string; name: string; icon: string; lessons: string[] }[] = [
  { id: "comecando", name: "Começando no Marketing Digital", icon: "🌱", lessons: ["O que é marketing digital", "Como escolher um nicho", "Como encontrar uma oferta", "Como criar conteúdo", "Como conseguir clientes", "Primeira venda"] },
  { id: "dropshipping", name: "Dropshipping", icon: "🛒", lessons: ["O que é dropshipping", "Como funciona o dropshipping", "Escolha de produtos no dropshipping", "Fornecedores no dropshipping", "Loja de dropshipping", "Oferta no dropshipping", "Tráfego para dropshipping", "Primeiras vendas no dropshipping", "Escala no dropshipping"] },
  { id: "trafego", name: "Tráfego Pago", icon: "📈", lessons: ["Fundamentos do tráfego pago", "Meta Ads", "Estrutura de campanha", "Públicos no tráfego pago", "Criativos para anúncios", "Métricas de tráfego pago", "Otimização de campanhas", "Escala de campanhas"] },
  { id: "x1", name: "Vendas no X1", icon: "💬", lessons: ["Fundamentos das vendas no X1", "Abordagem no X1", "Qualificação de clientes", "Construção de valor", "Quebra de objeções", "Oferta no X1", "Fechamento de vendas", "Pós-venda"] },
];

export const SECTIONS: [string, string][] = [
  ["intro", "Introdução"], ["concepts", "Conceitos"], ["how_it_works", "Como funciona"], ["strategies", "Estratégia"],
  ["steps", "Passo a passo"], ["examples", "Exemplos"], ["mistakes", "Erros comuns"], ["exercise", "Exercício"],
  ["videos", "Vídeos complementares"], ["quiz", "Quiz"],
];

export type Concept = { name: string; what: string; why: string; how: string; use: string; example: string; mistake: string };
export type Lesson = {
  title: string; intro: string; concepts: Concept[]; how_it_works: string; purpose: string; how_to_use: string;
  steps: string[]; examples: string[]; mistakes: string[]; strategies: string[]; checklist: string[]; exercise: string;
  quiz: { q: string; options: string[]; answer: number; explain: string }[]; related: string[]; video_queries: string[];
};
