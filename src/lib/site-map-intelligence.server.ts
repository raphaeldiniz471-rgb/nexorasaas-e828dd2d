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
    { slug: "home", title: "Home", purpose: "Acolhimento e especialidades principais", navigationPriority: 1, primaryCTA: "Nossas Áreas" },
    { slug: "especialidades", title: "Especialidades", purpose: "Detalhamento médico por área", navigationPriority: 2, primaryCTA: "Ver tratamentos" },
    { slug: "equipe", title: "Corpo Clínico", purpose: "Médicos e profissionais", navigationPriority: 3, primaryCTA: "Conhecer Doutores" },
    { slug: "convenios", title: "Convênios", purpose: "Planos aceitos", navigationPriority: 4, primaryCTA: "Consultar Plano" },
    { slug: "contato", title: "Agendar Consulta", purpose: "Conversão direta para pacientes", navigationPriority: 5, primaryCTA: "Agendar Agora" }
  ],
  agencia: [
    { slug: "home", title: "Home", purpose: "Posicionamento e autoridade", navigationPriority: 1, primaryCTA: "Ver Projetos" },
    { slug: "servicos", title: "Serviços", purpose: "Soluções de marketing/design", navigationPriority: 2, primaryCTA: "Ver soluções" },
    { slug: "cases", title: "Cases", purpose: "Resultados reais e portfolio", navigationPriority: 3, primaryCTA: "Ver resultados" },
    { slug: "processo", title: "Nosso Método", purpose: "Como trabalhamos", navigationPriority: 4, primaryCTA: "Entender processo" },
    { slug: "contato", title: "Falar com Consultor", purpose: "Conversão B2B", navigationPriority: 5, primaryCTA: "Solicitar Proposta" }
  ]
};

export function generateContextualSiteMap(input: {
  niche: string;
  sourcePrompt: string;
  businessName: string;
}): SiteMap {
  const lp = input.sourcePrompt.toLowerCase();
  
  // Detecção de páginas solicitadas explicitamente
  const explicitPages: SiteMapPage[] = [];
  if (lp.includes("página de preços") || lp.includes("preços")) {
    explicitPages.push({ slug: "precos", title: "Preços", purpose: "Tabela de valores e planos", navigationPriority: 10, primaryCTA: "Assinar agora" });
  }
  
  // Fallback Inteligente baseado no nicho
  let basePages = NICHE_TEMPLATES[input.niche] || [
    { slug: "home", title: "Home", purpose: "Visão geral", navigationPriority: 1, primaryCTA: "Começar" },
    { slug: "sobre", title: "Sobre", purpose: "Identidade", navigationPriority: 2, primaryCTA: "Saber mais" },
    { slug: "servicos", title: "Serviços", purpose: "Ofertas", navigationPriority: 3, primaryCTA: "Ver todos" },
    { slug: "contato", title: "Contato", purpose: "Conexão", navigationPriority: 4, primaryCTA: "Enviar mensagem" }
  ];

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
