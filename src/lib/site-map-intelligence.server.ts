/**
 * NEXORA V37_FINAL — SITE MAP INTELLIGENCE ENGINE.
 * Determina autonomamente a arquitetura multi-página baseada no DNA do negócio.
 */

export interface SiteMapPage {
  slug: string;
  title: string;
  purpose: string;
  navigationPriority: number;
  primaryCTA: string;
}

export interface SiteMap {
  pages: SiteMapPage[];
  globalNavigation: boolean;
  globalFooter: boolean;
}

const NICHE_TEMPLATES: Record<string, SiteMapPage[]> = {
  barbearia: [
    { slug: "home", title: "Home", purpose: "Entrada premium e visão da barbearia", navigationPriority: 1, primaryCTA: "Ver cortes" },
    { slug: "servicos", title: "Serviços", purpose: "Menu detalhado de cortes e tratamentos", navigationPriority: 2, primaryCTA: "Escolher serviço" },
    { slug: "galeria", title: "Galeria", purpose: "Portfolio de cortes e ambiente", navigationPriority: 3, primaryCTA: "Ver fotos" },
    { slug: "sobre", title: "Sobre", purpose: "História da barbearia e equipe", navigationPriority: 4, primaryCTA: "Conhecer equipe" },
    { slug: "agendamento", title: "Agendamento", purpose: "Fluxo de reserva de horário", navigationPriority: 5, primaryCTA: "Reservar agora" },
    { slug: "contato", title: "Contato", purpose: "Localização e links diretos", navigationPriority: 6, primaryCTA: "WhatsApp" }
  ],
  restaurante: [
    { slug: "home", title: "Home", purpose: "Experiência gastronômica inicial", navigationPriority: 1, primaryCTA: "Ver Menu" },
    { slug: "cardapio", title: "Cardápio", purpose: "Lista completa de pratos e bebidas", navigationPriority: 2, primaryCTA: "Fazer Pedido" },
    { slug: "experiencia", title: "Experiência", purpose: "Ambiente, fotos e vibe do local", navigationPriority: 3, primaryCTA: "Ver galeria" },
    { slug: "reservas", title: "Reservas", purpose: "Agendamento de mesas", navigationPriority: 4, primaryCTA: "Reservar Mesa" },
    { slug: "localizacao", title: "Localização", purpose: "Como chegar e horários", navigationPriority: 5, primaryCTA: "Abrir Mapas" }
  ],
  clinica: [
    { slug: "home", title: "Home", purpose: "Acolhimento e especialidades principais da clínica", navigationPriority: 1, primaryCTA: "Nossas Áreas" },
    { slug: "especialidades", title: "Especialidades", purpose: "Detalhamento médico por área de atuação", navigationPriority: 2, primaryCTA: "Ver tratamentos" },
    { slug: "equipe", title: "Corpo Clínico", purpose: "Médicos e profissionais qualificados", navigationPriority: 3, primaryCTA: "Conhecer Doutores" },
    { slug: "convenios", title: "Convênios", purpose: "Planos de saúde aceitos pela clínica", navigationPriority: 4, primaryCTA: "Consultar Plano" },
    { slug: "contato", title: "Agendar Consulta", purpose: "Conversão direta para agendamento de pacientes", navigationPriority: 5, primaryCTA: "Agendar Agora" }
  ],
  agencia: [
    { slug: "home", title: "Home", purpose: "Posicionamento estratégico e autoridade", navigationPriority: 1, primaryCTA: "Ver Projetos" },
    { slug: "servicos", title: "Serviços", purpose: "Soluções completas de marketing e design", navigationPriority: 2, primaryCTA: "Ver soluções" },
    { slug: "cases", title: "Cases", purpose: "Resultados reais e portfolio de sucesso", navigationPriority: 3, primaryCTA: "Ver resultados" },
    { slug: "processo", title: "Nosso Método", purpose: "Como trabalhamos para gerar valor", navigationPriority: 4, primaryCTA: "Entender processo" },
    { slug: "contato", title: "Falar com Consultor", purpose: "Canal de conversão B2B direta", navigationPriority: 5, primaryCTA: "Solicitar Proposta" }
  ],
  academia: [
    { slug: "home", title: "Home", purpose: "Impacto visual e energia do espaço", navigationPriority: 1, primaryCTA: "Ver Planos" },
    { slug: "modalidades", title: "Modalidades", purpose: "Aulas, treinos e atividades disponíveis", navigationPriority: 2, primaryCTA: "Experimentar Aula" },
    { slug: "planos", title: "Planos e Matrícula", purpose: "Opções de adesão e fidelidade", navigationPriority: 3, primaryCTA: "Matricular agora" },
    { slug: "estrutura", title: "Estrutura", purpose: "Tour pelas máquinas e ambientes", navigationPriority: 4, primaryCTA: "Ver fotos" },
    { slug: "unidades", title: "Unidades", purpose: "Localização das sedes da academia", navigationPriority: 5, primaryCTA: "Ver mapa" }
  ],
  pet: [
    { slug: "home", title: "Home", purpose: "Amor pelos animais e serviços pet", navigationPriority: 1, primaryCTA: "Ver Serviços" },
    { slug: "banho-e-tosa", title: "Estética Pet", purpose: "Serviços de banho, tosa e higiene", navigationPriority: 2, primaryCTA: "Agendar Banho" },
    { slug: "veterinaria", title: "Clínica Vet", purpose: "Atendimento médico veterinário", navigationPriority: 3, primaryCTA: "Falar com Vet" },
    { slug: "hotel", title: "Hospedagem", purpose: "Hotelzinho e creche para pets", navigationPriority: 4, primaryCTA: "Ver Vagas" },
    { slug: "loja", title: "Shop", purpose: "Rações, acessórios e brinquedos", navigationPriority: 5, primaryCTA: "Comprar agora" }
  ],
  ecommerce: [
    { slug: "home", title: "Home", purpose: "Destaques, promoções e categorias principais", navigationPriority: 1, primaryCTA: "Comprar agora" },
    { slug: "catalogo", title: "Produtos", purpose: "Lista completa de itens com filtros avançados", navigationPriority: 2, primaryCTA: "Ver catálogo" },
    { slug: "promocoes", title: "Ofertas", purpose: "Descontos exclusivos e queima de estoque", navigationPriority: 3, primaryCTA: "Aproveitar oferta" },
    { slug: "carrinho", title: "Meu Carrinho", purpose: "Resumo de compras e checkout inicial", navigationPriority: 4, primaryCTA: "Finalizar pedido" },
    { slug: "ajuda", title: "Suporte e FAQ", purpose: "Dúvidas, trocas e rastreio de pedidos", navigationPriority: 5, primaryCTA: "Rastreio e Ajuda" }
  ],
  generic: [
    { slug: "home", title: "Home", purpose: "Ponto de entrada e visão geral do ecossistema", navigationPriority: 1, primaryCTA: "Explorar serviços" },
    { slug: "sobre", title: "Sobre", purpose: "História, valores e autoridade da marca", navigationPriority: 2, primaryCTA: "Conhecer nossa história" },
    { slug: "servicos", title: "Serviços", purpose: "Detalhamento profundo das ofertas e soluções", navigationPriority: 3, primaryCTA: "Ver detalhes" },
    { slug: "contato", title: "Contato", purpose: "Canal direto para conversão e suporte", navigationPriority: 4, primaryCTA: "Enviar mensagem" }
  ]
};

export function generateContextualSiteMap(input: {
  niche: string;
  sourcePrompt: string;
  businessName: string;
  positioning?: string;
}): SiteMap {
  const lp = input.sourcePrompt.toLowerCase();
  
  // Detecção de páginas solicitadas explicitamente
  const explicitPages: SiteMapPage[] = [];
  if (lp.includes("preços") || lp.includes("planos") || lp.includes("pricing")) {
    explicitPages.push({ slug: "precos", title: "Preços", purpose: "Tabela de valores e planos de assinatura", navigationPriority: 10, primaryCTA: "Assinar agora" });
  }
  
  if (lp.includes("equipe") || lp.includes("time") || lp.includes("especialistas")) {
    explicitPages.push({ slug: "equipe", title: "Equipe", purpose: "Nossos especialistas e profissionais qualificados", navigationPriority: 11, primaryCTA: "Falar com time" });
  }

  // Fallback Inteligente baseado no nicho
  let basePages = [...(NICHE_TEMPLATES[input.niche] || NICHE_TEMPLATES.generic)];

  // DIVERSIDADE CONTEXTUAL POR POSICIONAMENTO
  if (input.positioning === "luxury" || input.positioning === "premium") {
    // Adicionar página de experiência/conceito para marcas premium
    if (!basePages.find(p => p.slug === "experiencia" || p.slug === "conceito")) {
      basePages.push({ slug: "conceito", title: "O Conceito", purpose: "Manifesto da marca e experiência premium exclusiva", navigationPriority: 1.5, primaryCTA: "Descobrir mais" });
    }
  }

  if (lp.includes("carreira") || lp.includes("trabalhe conosco") || lp.includes("vagas")) {
    basePages.push({ slug: "carreiras", title: "Carreiras", purpose: "Oportunidades de trabalho e cultura organizacional", navigationPriority: 12, primaryCTA: "Ver vagas" });
  }

  // Mesclar páginas explícitas se houver
  const pages = [...basePages];
  explicitPages.forEach(ep => {
    if (!pages.find(p => p.slug === ep.slug)) pages.push(ep);
  });

  return {
    pages: pages.sort((a, b) => a.navigationPriority - b.navigationPriority),
    globalNavigation: true,
    globalFooter: true
  };
}
