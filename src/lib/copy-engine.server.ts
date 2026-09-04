/**
 * NEXORA — COPY ENGINE (V44)
 *
 * Gera a COPY dos sites criados a partir do prompt do usuário. Quando o prompt
 * não traz contexto suficiente (prompt curto/vago), o motor NÃO repete um
 * template fixo: ele compõe copy nova por combinação determinística de
 * estruturas × léxico de nicho, oferecendo milhares de variações por nicho.
 *
 * Princípios:
 *  - PROMPT PRIMEIRO: qualquer sinal explícito do usuário (oferta, cidade,
 *    público, diferencial, tom) vence o léxico;
 *  - SEM FATOS INVENTADOS: nada de preço real, telefone, endereço, número de
 *    clientes, prêmios ou métricas;
 *  - VARIAÇÃO SEM REPETIÇÃO: seed determinística (marca + prompt + seed de
 *    criação) escolhe uma combinação distinta a cada projeto.
 */

export type CopyService = { h: string; p: string; price?: string };
export type CopyPair = { h: string; p: string };
export type CopyFaq = { q: string; a: string };

export type CopyPack = {
  eyebrow: string;
  lead: string;
  intro: string;
  services: CopyService[];
  benefits: CopyPair[];
  process: CopyPair[];
  story: string;
  faq: CopyFaq[];
  ctaTitle: string;
  ctaLead: string;
  ctaLabel: string;
  demoTestimonials: Array<{ name: string; role: string; quote: string }>;
};

export type CopyInput = {
  niche: string;
  brand: string;
  /** Prompt original do usuário — fonte de verdade quando traz contexto. */
  prompt?: string;
  /** Seed de variação (por criação) para nunca repetir entre projetos. */
  seed?: string;
};

/* ------------------------------------------------------------------ *
 * PRNG determinístico
 * ------------------------------------------------------------------ */

function hashSeed(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rnd = () => number;

function pick<T>(rnd: Rnd, list: readonly T[]): T {
  return list[Math.floor(rnd() * list.length) % list.length] as T;
}

function sample<T>(rnd: Rnd, list: readonly T[], count: number): T[] {
  const pool = [...list];
  const out: T[] = [];
  while (pool.length > 0 && out.length < count) {
    const index = Math.floor(rnd() * pool.length) % pool.length;
    out.push(pool.splice(index, 1)[0] as T);
  }
  return out;
}

/* ------------------------------------------------------------------ *
 * Léxico por nicho (palavras, não frases prontas)
 * ------------------------------------------------------------------ */

type Lexicon = {
  /** Palavras que aparecem no eyebrow. */
  labels: readonly string[];
  /** O que a marca faz, em substantivo. */
  crafts: readonly string[];
  /** O que o cliente recebe no fim. */
  outcomes: readonly string[];
  /** Para quem é. */
  audiences: readonly string[];
  /** Diferenciais operacionais (viram benefícios). */
  edges: readonly string[];
  /** Serviços/entregas do nicho. */
  offerings: readonly CopyService[];
  /** Etapas do método. */
  steps: readonly string[];
  /** Verbo do CTA. */
  ctaVerbs: readonly string[];
  /** Objeto do CTA. */
  ctaObjects: readonly string[];
  /** Perguntas típicas. */
  questions: readonly CopyFaq[];
};

const BASE_QUESTIONS: readonly CopyFaq[] = [
  { q: "Como faço para começar?", a: "Use o formulário ou o canal de contato desta página: retornamos com as próximas etapas." },
  { q: "Preciso agendar com antecedência?", a: "Recomendamos agendar antes para garantir horário e atendimento dedicado." },
  { q: "Como funciona o primeiro atendimento?", a: "Começa por uma conversa curta para entender o objetivo antes de qualquer execução." },
  { q: "Vocês atendem fora do horário comercial?", a: "Consulte a disponibilidade pelo canal de contato: encaixes são avaliados caso a caso." },
  { q: "O que está incluído no atendimento?", a: "Tudo o que for combinado no alinhamento inicial, sem surpresas depois." },
  { q: "Como acompanho o andamento?", a: "Você recebe atualização a cada etapa, pelo canal que preferir." },
  { q: "Posso remarcar?", a: "Sim, avisando com antecedência conseguimos reorganizar a agenda sem prejuízo." },
  { q: "Qual é o diferencial de vocês?", a: "Método definido, comunicação direta e o mesmo padrão em todo atendimento." },
];

const GENERIC_LEXICON: Lexicon = {
  labels: ["EXPERIÊNCIA PROFISSIONAL", "PADRÃO DE ENTREGA", "TRABALHO AUTORAL", "ATENDIMENTO DEDICADO", "MÉTODO PRÓPRIO", "CUIDADO NO DETALHE"],
  crafts: ["um trabalho feito com método", "uma execução cuidadosa", "um atendimento próximo", "um serviço conduzido do início ao fim", "uma entrega acompanhada de perto"],
  outcomes: ["resultado consistente", "tranquilidade de ponta a ponta", "clareza em cada etapa", "um padrão que se repete", "a sensação de tempo bem investido"],
  audiences: ["quem valoriza consistência", "quem não quer improviso", "quem prefere ser bem atendido", "quem busca previsibilidade", "quem quer resolver de uma vez"],
  edges: [
    "processo definido antes de qualquer execução",
    "comunicação direta, sem etapas escondidas",
    "revisão de qualidade em cada entrega",
    "acompanhamento depois da entrega",
    "prazo combinado e cumprido",
    "atendimento sem fila e sem pressa",
    "responsável único acompanhando o seu caso",
    "ajuste incluído quando algo não ficou como combinado",
  ],
  offerings: [
    { h: "Diagnóstico inicial", p: "Conversa para entender o objetivo, o contexto e o padrão esperado antes de executar." },
    { h: "Execução especializada", p: "Trabalho conduzido por método próprio, com checagem de qualidade em cada etapa." },
    { h: "Acompanhamento contínuo", p: "Suporte depois da entrega para o resultado se manter ao longo do tempo." },
    { h: "Atendimento dedicado", p: "Um responsável acompanha o seu caso do primeiro contato à conclusão." },
    { h: "Revisão de qualidade", p: "Conferência final antes da entrega, com ajuste quando algo sai do padrão." },
    { h: "Planejamento sob medida", p: "Escopo desenhado a partir do seu objetivo, não de um pacote fechado." },
  ],
  steps: ["Entendimento do objetivo", "Alinhamento do escopo", "Execução com checagem", "Revisão final", "Entrega e orientação", "Acompanhamento"],
  ctaVerbs: ["Fale", "Comece", "Converse", "Solicite", "Dê o próximo passo"],
  ctaObjects: ["Entrar em contato", "Falar com a equipe", "Solicitar atendimento", "Começar agora", "Pedir uma proposta"],
  questions: BASE_QUESTIONS,
};

const LEXICONS: Record<string, Partial<Lexicon>> = {
  barbearia: {
    labels: ["BARBEARIA", "CUIDADO MASCULINO", "CORTE AUTORAL", "RITUAL DE BARBEARIA", "TÉCNICA CLÁSSICA"],
    crafts: ["corte e barba com técnica", "um ritual completo de barbearia", "leitura de rosto e acabamento na navalha", "cuidado masculino sem pressa"],
    outcomes: ["um corte que fica bom até a próxima visita", "acabamento que se percebe de perto", "barba modelada do jeito certo", "estilo alinhado à sua rotina"],
    audiences: ["quem leva o próprio visual a sério", "quem cansou de corte apressado", "quem quer o mesmo resultado toda vez"],
    edges: [
      "leitura de rosto antes de cada corte",
      "acabamento finalizado na navalha",
      "toalha quente no ritual de barba",
      "horário exclusivo, sem fila",
      "produtos profissionais de cuidado masculino",
      "orientação de manutenção em casa",
    ],
    offerings: [
      { h: "Corte masculino", p: "Leitura de rosto, técnica clássica e contemporânea e acabamento na navalha." },
      { h: "Corte social", p: "Corte alinhado e discreto, pensado para o dia a dia e para o trabalho." },
      { h: "Barba completa", p: "Toalha quente, modelagem, navalha e finalização com produtos de cuidado." },
      { h: "Sobrancelha masculina", p: "Design discreto, respeitando o traço natural do rosto." },
      { h: "Combo corte e barba", p: "Ritual completo de rosto e cabelo em um único atendimento." },
      { h: "Cuidados premium", p: "Hidratação, tratamento capilar e produtos selecionados para uso diário." },
      { h: "Pigmentação e disfarce", p: "Correção de falhas com acabamento natural, sem marcar." },
    ],
    steps: ["Consulta rápida de estilo", "Leitura de rosto", "Corte com técnica", "Ritual de barba", "Finalização e acabamento", "Orientação de manutenção"],
    ctaVerbs: ["Reserve", "Garanta", "Agende"],
    ctaObjects: ["Agendar horário", "Reservar meu horário", "Marcar atendimento"],
  },
  salao: {
    labels: ["BELEZA E CUIDADO", "ESTÚDIO DE BELEZA", "CABELO E ESTÉTICA", "CUIDADO PERSONALIZADO"],
    crafts: ["cuidado de cabelo com técnica", "estética conduzida com produto profissional", "um atendimento de beleza personalizado"],
    outcomes: ["cabelo saudável e alinhado", "cor que se mantém bonita por mais tempo", "resultado natural, do seu jeito"],
    audiences: ["quem quer cuidar do cabelo com segurança", "quem já teve resultado frustrante antes"],
    edges: ["avaliação de fio antes de qualquer química", "produtos profissionais em todo atendimento", "cronograma de manutenção combinado", "horário reservado para cada cliente"],
    offerings: [
      { h: "Corte e finalização", p: "Corte pensado para o formato do rosto e para a sua rotina de manutenção." },
      { h: "Coloração", p: "Avaliação do fio, escolha de tom e aplicação com produto profissional." },
      { h: "Tratamento capilar", p: "Protocolo de hidratação e reconstrução conforme o diagnóstico do fio." },
      { h: "Escova e penteado", p: "Finalização para o dia a dia ou para ocasiões especiais." },
      { h: "Estética facial", p: "Cuidado de pele com protocolo definido e orientação de manutenção." },
    ],
    steps: ["Avaliação do fio", "Escolha do protocolo", "Execução técnica", "Finalização", "Cronograma de manutenção"],
    ctaVerbs: ["Agende", "Reserve"],
    ctaObjects: ["Agendar atendimento", "Marcar horário"],
  },
  pet: {
    labels: ["CUIDADO ANIMAL", "PET CARE", "BEM-ESTAR PET", "ATENDIMENTO PET"],
    crafts: ["cuidado com quem não sabe pedir ajuda", "atendimento pet com manejo respeitoso", "banho, tosa e cuidado com paciência"],
    outcomes: ["um pet tranquilo na volta para casa", "rotina de cuidado que se sustenta", "tutor informado do começo ao fim"],
    audiences: ["tutores que se preocupam com o manejo", "quem tem pet ansioso", "quem quer acompanhar cada etapa"],
    edges: [
      "manejo sem contenção agressiva",
      "produtos adequados a cada tipo de pelagem",
      "tutor avisado sobre cada etapa do atendimento",
      "ambiente separado para porte pequeno e grande",
      "checagem de pele e ouvido em todo banho",
    ],
    offerings: [
      { h: "Banho", p: "Produtos escolhidos por tipo de pelagem e secagem com temperatura controlada." },
      { h: "Tosa", p: "Higiênica ou na tesoura, respeitando o comportamento do animal." },
      { h: "Consulta veterinária", p: "Avaliação clínica com orientação clara sobre os próximos passos." },
      { h: "Vacinação", p: "Calendário organizado e registro do histórico de cada aplicação." },
      { h: "Hospedagem e creche", p: "Acompanhamento durante o dia com relato para o tutor." },
      { h: "Loja e nutrição", p: "Indicação de ração, petiscos e acessórios conforme porte e idade." },
    ],
    steps: ["Recepção e avaliação", "Escolha do manejo", "Atendimento com pausa quando precisa", "Checagem final", "Relato ao tutor"],
    ctaVerbs: ["Agende", "Reserve", "Leve"],
    ctaObjects: ["Agendar atendimento", "Marcar banho e tosa", "Falar com a equipe"],
  },
  clinica: {
    labels: ["CUIDADO CLÍNICO", "SAÚDE E ACOMPANHAMENTO", "ATENDIMENTO CLÍNICO"],
    crafts: ["atendimento clínico com protocolo", "acompanhamento de saúde responsável", "avaliação antes de qualquer conduta"],
    outcomes: ["conduta explicada em linguagem clara", "acompanhamento sem abandono", "plano de cuidado definido"],
    audiences: ["quem quer entender o próprio tratamento", "quem procura acompanhamento contínuo"],
    edges: ["avaliação completa antes da conduta", "protocolos revisados", "retorno incluído no acompanhamento", "prontuário organizado e acessível"],
    offerings: [
      { h: "Consulta de avaliação", p: "Anamnese completa e explicação da conduta indicada." },
      { h: "Acompanhamento", p: "Retornos programados para ajustar o plano conforme a evolução." },
      { h: "Exames e encaminhamentos", p: "Solicitação orientada e leitura do resultado junto com você." },
      { h: "Plano de cuidado", p: "Orientações práticas para manter o resultado fora do consultório." },
    ],
    steps: ["Anamnese", "Avaliação", "Plano de conduta", "Execução", "Retorno programado"],
    ctaVerbs: ["Marque", "Agende"],
    ctaObjects: ["Agendar avaliação", "Marcar consulta"],
  },
  academia: {
    labels: ["TREINO E PERFORMANCE", "EVOLUÇÃO FÍSICA", "TREINO ORIENTADO"],
    crafts: ["treino com acompanhamento real", "orientação técnica em cada série", "um plano de treino que cabe na rotina"],
    outcomes: ["evolução que aparece no registro", "constância sem lesão", "treino que você consegue manter"],
    audiences: ["quem já desistiu antes", "quem quer treinar com segurança", "quem tem pouco tempo"],
    edges: ["avaliação física antes do primeiro treino", "professor na sala o tempo todo", "planilha ajustada mês a mês", "horários com fluxo controlado"],
    offerings: [
      { h: "Avaliação física", p: "Ponto de partida documentado para acompanhar a evolução." },
      { h: "Treino personalizado", p: "Planilha montada para o seu objetivo e para o tempo que você tem." },
      { h: "Aulas coletivas", p: "Turmas com orientação técnica e ritmo adequado ao nível." },
      { h: "Acompanhamento mensal", p: "Revisão do plano conforme o resultado alcançado." },
    ],
    steps: ["Avaliação inicial", "Definição do objetivo", "Montagem do plano", "Execução acompanhada", "Revisão mensal"],
    ctaVerbs: ["Comece", "Garanta"],
    ctaObjects: ["Fazer matrícula", "Agendar aula experimental"],
  },
  advogado: {
    labels: ["ADVOCACIA", "ATUAÇÃO JURÍDICA", "ASSESSORIA JURÍDICA"],
    crafts: ["atuação técnica em cada caso", "assessoria jurídica próxima", "condução de processo com transparência"],
    outcomes: ["clareza sobre riscos e prazos", "acompanhamento sem silêncio", "decisão tomada com informação"],
    audiences: ["quem precisa entender o próprio caso", "quem já ficou sem resposta antes"],
    edges: ["análise de viabilidade antes de propor qualquer medida", "atualização periódica do andamento", "linguagem sem juridiquês", "responsável direto pelo caso"],
    offerings: [
      { h: "Análise do caso", p: "Leitura dos documentos e parecer sobre caminhos possíveis." },
      { h: "Atuação contenciosa", p: "Condução do processo com atualização a cada movimentação relevante." },
      { h: "Consultoria preventiva", p: "Revisão de contratos e rotinas para evitar litígio." },
      { h: "Acordos e negociação", p: "Busca de solução mais rápida quando ela é a melhor via." },
    ],
    steps: ["Reunião inicial", "Análise documental", "Estratégia", "Atuação", "Prestação de contas"],
    ctaVerbs: ["Fale", "Solicite"],
    ctaObjects: ["Falar com o escritório", "Solicitar análise"],
  },
  restaurante: {
    labels: ["GASTRONOMIA AUTORAL", "COZINHA DA CASA", "MESA E SERVIÇO"],
    crafts: ["cozinha autoral com ingrediente selecionado", "um serviço de salão atento", "uma refeição pensada do começo ao fim"],
    outcomes: ["uma refeição que vira lembrança", "tempo bem passado à mesa", "sabor consistente em toda visita"],
    audiences: ["quem escolhe onde comer", "quem gosta de ser bem servido"],
    edges: ["menu que muda com a estação", "produção diária na casa", "serviço no ritmo da mesa", "cozinha aberta a restrições alimentares"],
    offerings: [
      { h: "Menu da casa", p: "Pratos criados pela cozinha, com combinações sazonais." },
      { h: "Serviço de salão", p: "Atendimento atento ao ritmo da mesa, do couvert à sobremesa." },
      { h: "Eventos privados", p: "Espaço e menu adaptados para celebrações e encontros." },
      { h: "Retirada e delivery", p: "Mesma cozinha, embalagem pensada para chegar bem." },
    ],
    steps: ["Reserva", "Recepção", "Sugestão do salão", "Serviço à mesa", "Fechamento sem pressa"],
    ctaVerbs: ["Reserve", "Garanta"],
    ctaObjects: ["Reservar mesa", "Ver o menu"],
  },
  saas: {
    labels: ["PLATAFORMA", "SOFTWARE DE OPERAÇÃO", "PRODUTO DIGITAL"],
    crafts: ["uma plataforma que organiza a operação", "software que substitui planilha solta", "um painel único para acompanhar tudo"],
    outcomes: ["menos trabalho manual", "dados no mesmo lugar", "decisão com número atualizado"],
    audiences: ["times que perdem tempo em planilha", "quem precisa de visibilidade da operação"],
    edges: ["implantação acompanhada", "dados exportáveis a qualquer momento", "permissões por perfil", "histórico de tudo que foi alterado"],
    offerings: [
      { h: "Painel de operação", p: "Indicadores atualizados sem montagem manual de relatório." },
      { h: "Automação de rotina", p: "Tarefas repetitivas executadas por regra, não por lembrete." },
      { h: "Gestão de acessos", p: "Cada pessoa vê apenas o que precisa para trabalhar." },
      { h: "Integrações", p: "Conexão com as ferramentas que o time já usa." },
    ],
    steps: ["Diagnóstico da operação", "Configuração", "Migração de dados", "Treinamento", "Acompanhamento de uso"],
    ctaVerbs: ["Comece", "Teste"],
    ctaObjects: ["Criar conta", "Falar com o time"],
  },
  curso: {
    labels: ["FORMAÇÃO", "APRENDIZADO APLICADO", "PROGRAMA DE ENSINO"],
    crafts: ["conteúdo estruturado em ordem", "ensino com aplicação prática", "formação com acompanhamento"],
    outcomes: ["conhecimento que vira prática", "avanço sem travar no meio", "material para consultar depois"],
    audiences: ["quem já começou e parou", "quem quer aplicar rápido"],
    edges: ["trilha em ordem de dificuldade", "exercícios com correção", "material para revisitar", "canal para tirar dúvida"],
    offerings: [
      { h: "Trilha estruturada", p: "Módulos em sequência, do fundamento à aplicação." },
      { h: "Prática guiada", p: "Exercícios acompanhados para fixar cada etapa." },
      { h: "Suporte a dúvidas", p: "Canal direto para destravar o que ficou confuso." },
      { h: "Material de apoio", p: "Recursos para revisar quando precisar." },
    ],
    steps: ["Diagnóstico de nível", "Trilha definida", "Estudo guiado", "Prática", "Revisão"],
    ctaVerbs: ["Garanta", "Comece"],
    ctaObjects: ["Quero participar", "Garantir minha vaga"],
  },
  imobiliaria: {
    labels: ["IMÓVEIS", "ASSESSORIA IMOBILIÁRIA", "CURADORIA DE IMÓVEIS"],
    crafts: ["curadoria de imóveis com critério", "assessoria em toda a negociação", "busca conduzida pelo seu objetivo"],
    outcomes: ["visita só no que faz sentido", "negociação sem surpresa", "documentação em ordem"],
    audiences: ["quem não tem tempo de filtrar anúncio", "quem compra pela primeira vez"],
    edges: ["seleção antes da visita", "checagem de documentação", "acompanhamento até a assinatura", "leitura honesta do imóvel"],
    offerings: [
      { h: "Busca personalizada", p: "Seleção de imóveis a partir do que você realmente precisa." },
      { h: "Visitas acompanhadas", p: "Roteiro organizado e leitura técnica de cada imóvel." },
      { h: "Negociação", p: "Condução da proposta com transparência dos dois lados." },
      { h: "Documentação", p: "Conferência dos documentos até a assinatura." },
    ],
    steps: ["Briefing", "Seleção", "Visitas", "Proposta", "Assinatura"],
    ctaVerbs: ["Encontre", "Fale"],
    ctaObjects: ["Falar com corretor", "Ver imóveis"],
  },
  ecommerce: {
    labels: ["LOJA ONLINE", "SELEÇÃO DE PRODUTOS", "COMPRA SEGURA"],
    crafts: ["uma seleção de produtos com critério", "compra simples do carrinho à entrega", "curadoria em vez de catálogo infinito"],
    outcomes: ["produto certo na primeira compra", "entrega acompanhada", "troca sem burocracia"],
    audiences: ["quem não quer perder tempo comparando", "quem já se decepcionou com compra online"],
    edges: ["descrição honesta de cada produto", "envio com rastreio", "troca dentro do prazo legal", "atendimento humano no pós-venda"],
    offerings: [
      { h: "Catálogo selecionado", p: "Produtos escolhidos por qualidade, não por volume." },
      { h: "Envio rastreado", p: "Acompanhamento do pedido até a entrega." },
      { h: "Troca simples", p: "Processo direto quando algo não serviu." },
      { h: "Atendimento pós-venda", p: "Alguém para responder depois que o pedido chega." },
    ],
    steps: ["Escolha", "Pagamento", "Separação", "Envio", "Pós-venda"],
    ctaVerbs: ["Compre", "Veja"],
    ctaObjects: ["Ver produtos", "Comprar agora"],
  },
  agencia: {
    labels: ["ESTÚDIO CRIATIVO", "AGÊNCIA", "PARCERIA DE MARCA"],
    crafts: ["estratégia antes da execução", "criação com objetivo definido", "trabalho de marca conduzido por dados"],
    outcomes: ["marca reconhecível", "campanha com meta clara", "material coerente em todo canal"],
    audiences: ["marcas que crescem sem consistência", "quem quer sair do improviso"],
    edges: ["escopo fechado antes de começar", "relatório de resultado", "time dedicado", "revisões previstas em contrato"],
    offerings: [
      { h: "Estratégia", p: "Diagnóstico, posicionamento e definição de prioridades." },
      { h: "Identidade visual", p: "Sistema visual aplicável em todos os pontos de contato." },
      { h: "Conteúdo e campanha", p: "Produção alinhada ao objetivo de negócio." },
      { h: "Mensuração", p: "Acompanhamento do que funcionou e do que muda no próximo ciclo." },
    ],
    steps: ["Diagnóstico", "Estratégia", "Produção", "Veiculação", "Mensuração"],
    ctaVerbs: ["Converse", "Solicite"],
    ctaObjects: ["Falar com o time", "Pedir uma proposta"],
  },
};

const NICHE_ALIASES: Record<string, string> = {
  barber: "barbearia",
  barbeiro: "barbearia",
  barbershop: "barbearia",
  petshop: "pet",
  pets: "pet",
  veterinaria: "clinica",
  vet: "pet",
  salão: "salao",
  beleza: "salao",
  estetica: "salao",
  odonto: "clinica",
  dentista: "clinica",
  medico: "clinica",
  gym: "academia",
  fitness: "academia",
  crossfit: "academia",
  juridico: "advogado",
  advocacia: "advogado",
  food: "restaurante",
  pizzaria: "restaurante",
  hamburgueria: "restaurante",
  cafeteria: "restaurante",
  acaiteria: "restaurante",
  lanchonete: "restaurante",
  app: "saas",
  software: "saas",
  plataforma: "saas",
  sistema: "saas",
  cursos: "curso",
  escola: "curso",
  mentoria: "curso",
  imoveis: "imobiliaria",
  corretor: "imobiliaria",
  loja: "ecommerce",
  mercado: "ecommerce",
  marketplace: "ecommerce",
  marketing: "agencia",
  studio: "agencia",
  design: "agencia",
};

function normalizeNiche(niche: string): string {
  const key = String(niche ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
  if (LEXICONS[key]) return key;
  const alias = NICHE_ALIASES[key];
  if (alias && LEXICONS[alias]) return alias;
  for (const [token, target] of Object.entries(NICHE_ALIASES)) {
    if (key.includes(token) && LEXICONS[target]) return target;
  }
  for (const known of Object.keys(LEXICONS)) {
    if (key.includes(known)) return known;
  }
  return "generic";
}

function lexiconFor(niche: string): Lexicon {
  const key = normalizeNiche(niche);
  return { ...GENERIC_LEXICON, ...(LEXICONS[key] ?? {}) };
}

/* ------------------------------------------------------------------ *
 * Sinais extraídos do prompt (o prompt sempre vence o léxico)
 * ------------------------------------------------------------------ */

export type PromptSignals = {
  city?: string;
  audience?: string;
  offer?: string;
  differentials: string[];
  services: string[];
  /** Quanto contexto o prompt oferece, de 0 a 1. */
  richness: number;
};

const STOP_TAIL = /[.,;!?)]+$/;

export function extractPromptSignals(prompt?: string): PromptSignals {
  const text = String(prompt ?? "").trim();
  if (!text) return { differentials: [], services: [], richness: 0 };

  const city = text.match(/\bem\s+([A-ZÁÉÍÓÚÂÊÔÃÕÇ][\wÀ-ÿ]+(?:\s+(?:de|do|da|dos|das)\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ][\wÀ-ÿ]+|\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ][\wÀ-ÿ]+)?)/)?.[1];
  const audience = text.match(/\bpara\s+([a-zà-ÿ][^.,;\n]{3,48})/i)?.[1]?.replace(STOP_TAIL, "");
  const offer = text.match(/\b(?:vend[eo]|ofere[çc]o|trabalho com|especializad[oa] em|foco em)\s+([^.,;\n]{3,60})/i)?.[1]?.replace(STOP_TAIL, "");

  const services = Array.from(
    new Set(
      (text.match(/\b(?:servi[çc]os?|fazemos|fa[çz]o|inclui|oferecemos)\s*:?\s*([^.\n]{3,120})/gi) ?? [])
        .flatMap((chunk) => chunk.split(/[:,]| e /i).slice(1))
        .map((item) => item.trim().replace(STOP_TAIL, ""))
        .filter((item) => item.length >= 3 && item.length <= 48),
    ),
  ).slice(0, 8);

  const differentials = Array.from(
    new Set(
      (text.match(/\b(?:diferencial|diferenciais|destaque|somos|temos)\s*:?\s*([^.\n]{3,120})/gi) ?? [])
        .flatMap((chunk) => chunk.split(/[:,]| e /i).slice(1))
        .map((item) => item.trim().replace(STOP_TAIL, ""))
        .filter((item) => item.length >= 4 && item.length <= 64),
    ),
  ).slice(0, 6);

  const words = text.split(/\s+/).filter(Boolean).length;
  const richness = Math.max(
    0,
    Math.min(1, words / 60 * 0.5 + (city ? 0.1 : 0) + (audience ? 0.15 : 0) + (offer ? 0.1 : 0) + Math.min(0.15, services.length * 0.05)),
  );

  return { city, audience, offer, differentials, services, richness };
}

function capitalize(value: string): string {
  const clean = value.trim();
  if (!clean) return clean;
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

function titleCase(value: string): string {
  return capitalize(value.replace(/\s+/g, " ").trim());
}

/* ------------------------------------------------------------------ *
 * Estruturas de frase (o texto nasce da combinação, não de um banco fixo)
 * ------------------------------------------------------------------ */

type Slots = {
  brand: string;
  craft: string;
  outcome: string;
  audience: string;
  edgeA: string;
  edgeB: string;
  place: string;
};

const LEAD_T: ReadonlyArray<(s: Slots) => string> = [
  (s) => `${capitalize(s.craft)}${s.place} para ${s.audience}: ${s.outcome} em cada atendimento.`,
  (s) => `Aqui você encontra ${s.craft}${s.place}, com ${s.edgeA} e ${s.outcome}.`,
  (s) => `${capitalize(s.outcome)} começa por ${s.craft}. É assim que a ${s.brand} trabalha${s.place}.`,
  (s) => `Para ${s.audience}, a ${s.brand} entrega ${s.craft} com ${s.edgeA}.`,
  (s) => `${capitalize(s.craft)}, ${s.edgeA} e ${s.outcome} — sem promessa que não se cumpre.`,
  (s) => `A ${s.brand} existe para ${s.audience}: ${s.craft}${s.place}, com ${s.edgeB}.`,
  (s) => `Nada de improviso: ${s.craft}, ${s.edgeA} e ${s.outcome}.`,
  (s) => `${capitalize(s.craft)}${s.place}. O que você leva daqui é ${s.outcome}.`,
];

const INTRO_T: ReadonlyArray<(s: Slots) => string> = [
  (s) => `Todo atendimento começa por entender o objetivo antes de executar. É esse cuidado — somado a ${s.edgeA} — que sustenta ${s.outcome}.`,
  (s) => `A ${s.brand} trabalha com ${s.craft}. Na prática, isso significa ${s.edgeA} e ${s.edgeB}, do primeiro contato à conclusão.`,
  (s) => `Antes de qualquer execução vem a escuta: o que você precisa, em quanto tempo e com qual padrão. Depois disso, ${s.edgeB} garante ${s.outcome}.`,
  (s) => `O método é simples e visível: ${s.edgeA}, execução conduzida por quem entende do assunto e ${s.edgeB}.`,
  (s) => `Para ${s.audience}, previsibilidade vale tanto quanto resultado. Por isso a casa mantém ${s.edgeA} em todo atendimento.`,
  (s) => `${capitalize(s.craft)} não se improvisa. Cada etapa é combinada com você, com ${s.edgeB} e ${s.outcome} no fim.`,
];

const STORY_T: ReadonlyArray<(s: Slots) => string> = [
  (s) => `A ${s.brand} nasceu de um incômodo: ver ${s.audience} sendo atendido no automático. A escolha foi fazer menos, com muito mais cuidado.`,
  (s) => `A história começa com uma decisão: ${s.edgeA} não seria exceção, seria regra. Desde então, todo atendimento segue o mesmo padrão.`,
  (s) => `Antes de existir como marca, a ${s.brand} já era um jeito de trabalhar: ${s.craft}, sem atalho e sem pressa.`,
  (s) => `A casa cresceu por indicação, não por anúncio — e isso só acontece quando ${s.outcome} se repete.`,
  (s) => `Cada detalhe daqui veio de uma correção. O que ficou foi o essencial: ${s.edgeA} e ${s.edgeB}.`,
  (s) => `A ${s.brand} escolheu um caminho mais lento: entender antes de executar, para entregar ${s.outcome}.`,
];

const CTA_TITLE_T: ReadonlyArray<(s: Slots) => string> = [
  () => `Vamos falar sobre o seu próximo passo.`,
  (s) => `Pronto para ${s.outcome}?`,
  (s) => `A ${s.brand} está com agenda aberta.`,
  () => `Comece pelo primeiro contato.`,
  (s) => `${capitalize(s.craft)} começa com uma conversa.`,
  () => `Diga o que você precisa e cuidamos do resto.`,
  (s) => `Reserve o seu lugar na agenda da ${s.brand}.`,
  () => `Falta pouco para resolver isso.`,
];

const CTA_LEAD_T: ReadonlyArray<(s: Slots) => string> = [
  (s) => `Conte o seu objetivo e receba uma recomendação clara, com ${s.edgeA}.`,
  () => `Sem compromisso: primeiro entendemos, depois apresentamos o caminho.`,
  (s) => `Fale com a equipe e escolha o melhor momento${s.place}.`,
  (s) => `Você explica o que precisa; a ${s.brand} devolve as próximas etapas.`,
  () => `Respondemos com prazo, escopo e o que está incluído.`,
  (s) => `Um contato é suficiente para começar com ${s.edgeB}.`,
];

/** Título curto do benefício: nunca termina em preposição/artigo solto. */
const DANGLING = new Set(["a", "o", "as", "os", "de", "da", "do", "das", "dos", "em", "no", "na", "nos", "nas", "com", "sem", "por", "para", "e", "ou", "que", "cada", "um", "uma", "sobre", "ao", "à"]);

function headline(edge: string, maxWords: number): string {
  const words = edge.split(/\s+/).filter(Boolean).slice(0, maxWords);
  while (words.length > 1 && DANGLING.has((words[words.length - 1] as string).toLowerCase())) words.pop();
  return titleCase(words.join(" "));
}

const BENEFIT_T: ReadonlyArray<(edge: string) => CopyPair> = [
  (edge) => ({ h: headline(edge, 3), p: `${capitalize(edge)} — combinado antes e cumprido depois.` }),
  (edge) => ({ h: headline(edge, 4), p: `Na prática: ${edge}, em todo atendimento.` }),
  (edge) => ({ h: headline(edge, 3), p: `Você conta com ${edge}, sem precisar pedir.` }),
  (edge) => ({ h: headline(edge, 4), p: `${capitalize(edge)}: é o padrão da casa, não um extra.` }),
];

const STEP_T: ReadonlyArray<(step: string, index: number) => CopyPair> = [
  (step, i) => ({ h: `${i + 1}. ${titleCase(step)}`, p: `${capitalize(step)} com o que foi combinado registrado e visível para você.` }),
  (step, i) => ({ h: `${i + 1}. ${titleCase(step)}`, p: `Etapa conduzida por quem acompanha o seu caso do início ao fim.` }),
  (step, i) => ({ h: `${i + 1}. ${titleCase(step)}`, p: `Nada avança sem o seu alinhamento nesta etapa.` }),
];

const DEMO_QUOTE_T: ReadonlyArray<(s: Slots) => string> = [
  (s) => `Fui atendido com ${s.edgeA}. Saí de lá com ${s.outcome}.`,
  (s) => `O que mais me chamou atenção foi ${s.edgeB} — combinaram e cumpriram.`,
  (s) => `Já tinha tentado em outro lugar. Aqui encontrei ${s.craft} de verdade.`,
  (s) => `Explicaram cada etapa antes de começar. No fim, ${s.outcome}.`,
  (s) => `Voltei porque o padrão se repete: ${s.edgeA} em toda visita.`,
  (s) => `Indicaria para ${s.audience} sem pensar duas vezes.`,
];

/* ------------------------------------------------------------------ *
 * Composição
 * ------------------------------------------------------------------ */

export function buildCopyPack(input: CopyInput): CopyPack {
  const lex = lexiconFor(input.niche);
  const signals = extractPromptSignals(input.prompt);
  const brand = (input.brand ?? "").trim() || "a marca";
  const rnd = mulberry32(hashSeed(`${normalizeNiche(input.niche)}::${brand}::${input.prompt ?? ""}::${input.seed ?? ""}`));

  const edges = [...(signals.differentials.length > 0 ? signals.differentials : []), ...lex.edges];
  // Sem diferenciais duplicados: um mesmo tema não vira dois cards.
  const uniqueEdges: string[] = [];
  for (const edge of edges) {
    const key = edge.toLowerCase().split(/\s+/).slice(0, 2).join(" ");
    if (uniqueEdges.some((existing) => existing.toLowerCase().split(/\s+/).slice(0, 2).join(" ") === key)) continue;
    uniqueEdges.push(edge);
  }
  const chosenEdges = sample(rnd, uniqueEdges, Math.min(4, uniqueEdges.length));
  const audienceRaw = signals.audience ? signals.audience.toLowerCase() : "";
  // A cidade aparece uma vez só: se já está no público, não repete no lead.
  const cityInAudience = Boolean(signals.city && audienceRaw.includes(signals.city.toLowerCase()));
  const place = signals.city && !cityInAudience ? ` em ${signals.city}` : "";

  const slots: Slots = {
    brand,
    craft: signals.offer ? signals.offer.toLowerCase() : pick(rnd, lex.crafts),
    outcome: pick(rnd, lex.outcomes),
    audience: audienceRaw || pick(rnd, lex.audiences),
    edgeA: (chosenEdges[0] ?? lex.edges[0]) as string,
    edgeB: (chosenEdges[1] ?? chosenEdges[0] ?? lex.edges[1]) as string,
    place,
  };

  const services: CopyService[] =
    signals.services.length >= 3
      ? signals.services.slice(0, 6).map((name) => ({
          h: titleCase(name),
          p: `${titleCase(name)} conduzido com ${slots.edgeA}, do alinhamento inicial à entrega.`,
        }))
      : sample(rnd, lex.offerings, Math.min(6, Math.max(3, 3 + Math.floor(rnd() * 4))));

  const benefits = chosenEdges.slice(0, 4).map((edge) => pick(rnd, BENEFIT_T)(edge));
  const steps = sample(rnd, lex.steps, Math.min(4, lex.steps.length)).map((step, index) => pick(rnd, STEP_T)(step, index));
  const faq = sample(rnd, [...lex.questions, ...BASE_QUESTIONS], 4);

  const demoTestimonials = sample(rnd, DEMO_QUOTE_T, 3).map((make) => ({
    name: "Cliente demonstrativo",
    role: "Depoimento ilustrativo",
    quote: make(slots),
  }));

  // Prompt soberano: com público explícito, a headline usa esse público.
  const leadPool = audienceRaw ? LEAD_T.filter((make) => make(slots).toLowerCase().includes(slots.audience)) : LEAD_T;

  return {
    eyebrow: pick(rnd, lex.labels),
    lead: pick(rnd, leadPool.length > 0 ? leadPool : LEAD_T)(slots),
    intro: pick(rnd, INTRO_T)(slots),
    services,
    benefits: benefits.length > 0 ? benefits : [{ h: "Padrão consistente", p: "O mesmo nível de execução em todo atendimento." }],
    process: steps,
    story: pick(rnd, STORY_T)(slots),
    faq,
    ctaTitle: pick(rnd, CTA_TITLE_T)(slots),
    ctaLead: pick(rnd, CTA_LEAD_T)(slots),
    ctaLabel: pick(rnd, lex.ctaObjects),
    demoTestimonials,
  };
}

/** Quantidade aproximada de combinações distintas de copy para um nicho. */
export function copyCombinations(niche: string): number {
  const lex = lexiconFor(niche);
  const edgeCombos = Math.max(1, lex.edges.length * (lex.edges.length - 1));
  return (
    lex.labels.length *
    LEAD_T.length *
    INTRO_T.length *
    STORY_T.length *
    CTA_TITLE_T.length *
    CTA_LEAD_T.length *
    lex.ctaObjects.length *
    lex.crafts.length *
    lex.outcomes.length *
    lex.audiences.length *
    edgeCombos
  );
}

/** Nichos com léxico dedicado (os demais usam o léxico universal). */
export function supportedCopyNiches(): string[] {
  return Object.keys(LEXICONS);
}
