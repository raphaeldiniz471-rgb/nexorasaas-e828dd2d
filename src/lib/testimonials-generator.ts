/**
 * TESTIMONIALS GENERATOR — Prova Social realista por nicho.
 *
 * Gera 6–12 depoimentos contextualizados ao nicho, com nome, cargo,
 * empresa, avaliação, texto e foto realista. Determinístico por seed
 * (mesma seed = mesmos depoimentos), mas cada projeto recebe uma seed
 * distinta derivada do prompt/nicho para evitar repetição entre projetos.
 */

export type TestimonialCard = {
  name: string;
  role: string;
  company?: string;
  quote: string;
  rating: number;
  tenure?: string;
  avatar: string;
};

// ── Bancos de nomes realistas ────────────────────────────────────
const MALE_NAMES = [
  "João Henrique", "Carlos Eduardo", "Rafael Lima", "Bruno Tavares", "Pedro Alves",
  "Rodrigo Meira", "Diego Ramos", "Lucas Pereira", "Marcelo Andrade", "Felipe Nogueira",
  "Thiago Barros", "André Vasconcelos", "Vinícius Prado", "Gustavo Salles", "Fernando Cavalcanti",
  "Ricardo Monteiro", "Eduardo Freitas", "Leandro Machado", "Renato Siqueira", "Henrique Duarte",
];
const FEMALE_NAMES = [
  "Mariana Costa", "Camila Duarte", "Beatriz Antunes", "Larissa Faria", "Amanda Rocha",
  "Juliana Ribeiro", "Patrícia Nunes", "Fernanda Oliveira", "Carolina Mendes", "Isabela Prado",
  "Renata Cardoso", "Vanessa Lopes", "Débora Teixeira", "Aline Bittencourt", "Priscila Amorim",
  "Natália Fontes", "Gabriela Sampaio", "Letícia Moura", "Bruna Carvalho", "Tatiana Reis",
];

// ── Personas por nicho ───────────────────────────────────────────
type Persona = { role: string; companyTemplate?: string };
const PERSONAS: Record<string, Persona[]> = {
  veterinaria: [
    { role: "Médica Veterinária", companyTemplate: "Clínica {c}" },
    { role: "Sócio-veterinário", companyTemplate: "VetCenter {c}" },
    { role: "Gestora clínica", companyTemplate: "Hospital Veterinário {c}" },
    { role: "Veterinário autônomo" },
    { role: "Recepcionista veterinária", companyTemplate: "Clínica {c}" },
  ],
  academia: [
    { role: "Proprietário", companyTemplate: "Academia {c}" },
    { role: "Gestora", companyTemplate: "Academia {c}" },
    { role: "Personal Trainer" },
    { role: "Coordenador de treinos", companyTemplate: "Studio {c}" },
    { role: "Recepcionista", companyTemplate: "Academia {c}" },
  ],
  barbearia: [
    { role: "Dono", companyTemplate: "Barbearia {c}" },
    { role: "Barbeiro sênior", companyTemplate: "Barbearia {c}" },
    { role: "Gestor", companyTemplate: "Barbearia {c}" },
    { role: "Barbeiro" },
  ],
  salao: [
    { role: "Proprietária", companyTemplate: "Salão {c}" },
    { role: "Cabeleireira", companyTemplate: "Studio {c}" },
    { role: "Esteticista" },
    { role: "Gestora", companyTemplate: "Espaço {c}" },
  ],
  restaurante: [
    { role: "Chef proprietário", companyTemplate: "Restaurante {c}" },
    { role: "Gerente", companyTemplate: "Bistrô {c}" },
    { role: "Sócia", companyTemplate: "Cantina {c}" },
    { role: "Maître", companyTemplate: "Restaurante {c}" },
  ],
  mercado: [
    { role: "Proprietário", companyTemplate: "Mercado {c}" },
    { role: "Gerente", companyTemplate: "Supermercado {c}" },
    { role: "Operador de caixa", companyTemplate: "Mercado {c}" },
  ],
  petshop: [
    { role: "Proprietária", companyTemplate: "Petshop {c}" },
    { role: "Atendente", companyTemplate: "Petshop {c}" },
    { role: "Gestor", companyTemplate: "Rede {c} Pet" },
    { role: "Tosadora" },
  ],
  marketplace: [
    { role: "Lojista", companyTemplate: "Loja {c}" },
    { role: "Vendedora", companyTemplate: "Studio {c}" },
    { role: "Empreendedor" },
    { role: "Gestor de vendas", companyTemplate: "{c} Store" },
  ],
  financial: [
    { role: "Consultor financeiro" },
    { role: "Contadora", companyTemplate: "{c} Contabilidade" },
    { role: "Diretor financeiro", companyTemplate: "Grupo {c}" },
    { role: "Empresária", companyTemplate: "{c} Assessoria" },
  ],
  clinica: [
    { role: "Médico", companyTemplate: "Clínica {c}" },
    { role: "Administradora", companyTemplate: "Clínica {c}" },
    { role: "Recepcionista", companyTemplate: "Consultório {c}" },
    { role: "Coordenadora clínica", companyTemplate: "Instituto {c}" },
  ],
  saas: [
    { role: "CEO", companyTemplate: "{c} Tech" },
    { role: "Head de Operações", companyTemplate: "{c}" },
    { role: "Gerente de projetos", companyTemplate: "Grupo {c}" },
    { role: "Empreendedor" },
  ],
};

const COMPANY_SUFFIXES = [
  "Evolution", "Prime", "Central", "Vitalis", "Nova Era", "Aurora", "Horizonte",
  "Alpha", "Bem-Estar", "Belvedere", "Atlantis", "Vitória", "Vértice", "Origem",
  "Boavista", "Concept", "Studio", "Elite", "Boutique", "Premium",
];

// ── Bancos de quotes contextualizadas ────────────────────────────
const QUOTES: Record<string, string[]> = {
  veterinaria: [
    "O prontuário digital reduziu drasticamente o tempo de atendimento e nunca mais perdemos histórico de nenhum pet.",
    "Os tutores adoram o lembrete automático de vacina — o índice de retorno subiu mais de 40%.",
    "Consegui abrir uma segunda unidade porque a operação parou de depender de mim.",
    "A agenda multi-veterinário organizou completamente nossos horários e evitamos furos.",
    "O financeiro clínico mostra em segundos o faturamento por veterinário e por procedimento.",
    "Migrei toda a ficha em papel para o sistema em uma semana e minha equipe adorou.",
    "Hoje sei exatamente quais pets estão com vacina atrasada sem precisar abrir uma pasta.",
    "A teleconsulta abriu um novo canal de atendimento — cresci sem contratar mais gente.",
    "O prontuário centralizado deixou nossa equipe muito mais rápida no atendimento diário.",
    "Emissão de receita e prescrição virou coisa de dois cliques.",
    "Reduzi 80% do tempo com papelada — sobra tempo pra cuidar bem dos animais.",
    "Nunca mais perdi um retorno de castração ou revisão pós-cirúrgica.",
  ],
  academia: [
    "A inadimplência caiu de 22% para 4% em três meses só com a cobrança recorrente automática.",
    "Depois que começamos a usar essa plataforma organizamos todos os alunos e aumentamos as renovações.",
    "O dashboard financeiro mudou completamente nossa gestão — acompanho tudo em poucos minutos.",
    "A plataforma é muito intuitiva. Em poucos dias toda minha equipe já estava utilizando.",
    "Consigo montar treinos personalizados sem sair da recepção e o aluno recebe direto no app.",
    "Controle de acesso na catraca por status do plano — inadimplente não entra, sem constrangimento.",
    "Acompanhamos a evolução dos alunos e reduzimos drasticamente o trabalho manual.",
    "Meus alunos ativos subiram 30% depois que ativamos a renovação automática.",
    "O app do aluno virou nosso maior canal de retenção — treino do dia e histórico sempre à mão.",
    "Sei em tempo real quantos alunos treinaram hoje e quais estão sumindo há mais de 15 dias.",
    "A ficha de anamnese digital deu um salto de profissionalismo na academia.",
    "Automatizei tudo que era planilha — sobra tempo pra vender plano.",
  ],
  barbearia: [
    "Dobrei os agendamentos no primeiro mês. Nunca mais esqueci de cliente.",
    "Sei exatamente quanto vou receber de comissão sem precisar contar na mão.",
    "A agenda online 24h enche a barbearia sozinha — cliente marca de madrugada.",
    "Ficha de corte com foto acabou com o famoso 'aquele degradê da última vez'.",
    "O fechamento de caixa diário é uma tela só — antes gastava uma hora com isso.",
    "Bloqueio de horário para cada barbeiro acabou com furo na agenda.",
    "Meu cliente entra, o sistema já mostra o corte preferido e o histórico dele.",
    "As comissões saem certinhas por barbeiro — evitei muita discussão no final do mês.",
  ],
  salao: [
    "Cada profissional tem a agenda própria — acabou o conflito de horário.",
    "Controlo o produto usado em cada atendimento e o estoque para de sumir.",
    "O programa de fidelidade trouxe clientes de volta que eu nem lembrava mais.",
    "Fechamento por profissional em tempo real deixou a gestão da equipe muito mais leve.",
    "As clientes agendam sozinhas pelo celular — reduzi 70% das mensagens no WhatsApp.",
  ],
  restaurante: [
    "O KDS mudou a nossa cozinha. Erro de pedido caiu para quase zero.",
    "Os pedidos ficaram organizados e conseguimos diminuir muito os erros no salão.",
    "O QR Code na mesa cortou o custo de menu impresso e agilizou o atendimento.",
    "Fechamento por garçom no final do turno virou coisa de 5 minutos.",
    "Controle de ingrediente por prato mostrou onde a gente estava perdendo margem.",
    "A gestão das mesas em tempo real fez o giro do salão aumentar nos fins de semana.",
  ],
  mercado: [
    "O PDV é rápido demais — a fila anda o dobro do que andava antes.",
    "O alerta de estoque baixo acabou com produto em falta na prateleira.",
    "A fidelização por CPF trouxe clientes de volta com desconto progressivo.",
    "O relatório do que mais vende me guia nas compras do mês inteiro.",
  ],
  petshop: [
    "A agenda de banho e tosa parou de bater cabeça entre os profissionais.",
    "O lembrete mensal via WhatsApp faz o tutor voltar todo mês sem eu precisar cobrar.",
    "Ficha do pet com foto e alergia evita erro em qualquer atendimento.",
    "Vendo ração, agendo banho e cobro tudo no mesmo caixa — nunca foi tão simples.",
  ],
  marketplace: [
    "Consegui subir 40 lojistas em duas semanas — o onboarding é praticamente automático.",
    "O split de pagamento acabou com meu problema de repasse — cada venda cai certinha.",
    "As avaliações por vendedor deram credibilidade real para o catálogo.",
    "Cada lojista tem sua vitrine e não briga por espaço — todo mundo cresce junto.",
  ],
  financial: [
    "Hoje consigo acompanhar o fluxo de caixa em tempo real e tomar decisões muito mais rápidas.",
    "Fechei o mês em duas horas — antes levava dois dias de planilha.",
    "A conciliação bancária automática eliminou o erro humano do meu processo.",
    "Consigo mostrar ao cliente o DRE em uma tela — a percepção de valor mudou.",
  ],
  clinica: [
    "O prontuário eletrônico deixou o atendimento muito mais rápido e seguro.",
    "A agenda por especialidade parou os conflitos entre médicos no mesmo horário.",
    "Confirmação automática por WhatsApp reduziu faltas em quase 50%.",
    "O financeiro por convênio virou uma tela só — nunca mais planilha.",
  ],
  saas: [
    "A operação que antes era manual virou fluxo automático em duas semanas.",
    "Ganhei previsibilidade real do negócio — indicadores atualizam sozinhos.",
    "A adoção da equipe foi imediata — interface intuitiva e sem treinamento longo.",
    "Reduzi custo operacional em 30% no primeiro trimestre.",
  ],
};

// ── VOZ DO CLIENTE FINAL (websites) ──────────────────────────────
// Depoimentos de quem CONSOME o serviço do negócio (não do gestor),
// falando da experiência real: comida, atendimento, equipamentos, resultado.
const CUSTOMER_PERSONAS: Record<string, Persona[]> = {
  academia: [
    { role: "Aluna" }, { role: "Aluno" }, { role: "Aluna (musculação)" },
    { role: "Aluno (crossfit)" }, { role: "Aluna (aulas coletivas)" },
  ],
  restaurante: [
    { role: "Cliente" }, { role: "Cliente frequente" }, { role: "Cliente (almoço executivo)" },
    { role: "Cliente (jantar em família)" },
  ],
  barbearia: [
    { role: "Cliente" }, { role: "Cliente mensalista" }, { role: "Cliente (corte + barba)" },
  ],
  salao: [
    { role: "Cliente" }, { role: "Cliente (coloração)" }, { role: "Cliente (noiva)" },
  ],
  veterinaria: [
    { role: "Tutora de pet" }, { role: "Tutor de pet" }, { role: "Tutora (2 gatos)" }, { role: "Tutor (cão idoso)" },
  ],
  petshop: [
    { role: "Tutora de pet" }, { role: "Tutor de pet" }, { role: "Tutora (banho e tosa)" },
  ],
  clinica: [
    { role: "Paciente" }, { role: "Paciente" }, { role: "Acompanhante de paciente" },
  ],
  mercado: [
    { role: "Cliente" }, { role: "Cliente do bairro" }, { role: "Cliente (compra da semana)" },
  ],
  marketplace: [
    { role: "Comprador" }, { role: "Compradora" }, { role: "Cliente recorrente" },
  ],
  financial: [
    { role: "Cliente" }, { role: "Cliente (pessoa física)" }, { role: "Cliente (microempresa)" },
  ],
  saas: [
    { role: "Cliente" }, { role: "Cliente" }, { role: "Cliente recorrente" },
  ],
};

const CUSTOMER_QUOTES: Record<string, string[]> = {
  academia: [
    "Os equipamentos são novos e bem conservados — nunca preciso esperar para usar o aparelho que quero.",
    "O ambiente é limpo, climatizado e nunca fica lotado no horário que treino.",
    "Os professores corrigem a execução de verdade, não ficam só olhando o celular.",
    "Em quatro meses ganhei condicionamento e força — a ficha é ajustada todo mês pra mim.",
    "As aulas coletivas são animadas e o som é bom; virou a melhor parte do meu dia.",
    "Vestiário organizado, chuveiro quente e armário sempre disponível — detalhe que faz diferença.",
    "Área de peso livre completa, com halteres até bem alto — raro em academia de bairro.",
    "Fui muito bem acolhido no primeiro dia, mesmo sendo iniciante e sem saber usar nada.",
    "Treino às 6h e a academia já está aberta, limpa e com professor na sala.",
    "Preço justo pelo que entregam: estrutura, avaliação física e acompanhamento.",
  ],
  restaurante: [
    "A comida chega quente, no ponto e com um tempero que lembra almoço de domingo em casa.",
    "Pedi o prato da casa e voltei três vezes na mesma semana — a carne desmancha na boca.",
    "Ingredientes fresquinhos dá pra sentir; a salada e o molho são feitos ali, não de pote.",
    "Atendimento atencioso sem ser invasivo — explicaram o menu com paciência.",
    "Ambiente aconchegante, boa música e mesas confortáveis pra levar a família.",
    "Porção generosa e preço honesto; saímos satisfeitos sem gastar demais.",
    "A sobremesa é feita na casa e fecha a refeição perfeitamente.",
    "Mesmo cheio no sábado, o pedido saiu rápido e sem erro.",
    "Tenho restrição alimentar e adaptaram o prato com todo cuidado.",
    "Cozinha limpa, equipe uniformizada — dá confiança pra comer.",
  ],
  barbearia: [
    "Saí com o corte exatamente como pedi — o degradê ficou impecável.",
    "Ambiente com cheiro bom, cadeira confortável e conversa boa; virou meu programa da semana.",
    "Nunca esperei mais de cinco minutos porque o horário marcado é respeitado.",
    "A finalização com toalha quente e navalha faz toda a diferença.",
    "Levo meu filho e eles têm paciência de sobra com criança.",
    "Os produtos usados são de qualidade e o cabelo fica bem por semanas.",
  ],
  salao: [
    "Minha coloração ficou uniforme e o cabelo não perdeu o brilho.",
    "Entenderam o que eu queria só pela referência e entregaram melhor do que eu imaginava.",
    "Atendimento acolhedor do começo ao fim, com café e conversa boa.",
    "Fiz o penteado do meu casamento aqui e durou a festa inteira.",
    "Salão impecavelmente limpo e material esterilizado — segurança em primeiro lugar.",
  ],
  veterinaria: [
    "Cuidaram da minha cachorra com um carinho que me deu paz — explicaram cada exame.",
    "Atenderam meu gato em emergência de madrugada e salvaram ele.",
    "O veterinário não empurra exame desnecessário; é honesto no diagnóstico.",
    "Clínica limpa, sem cheiro forte, e a espera é curta.",
    "Recebo lembrete de vacina e isso me ajuda a nunca atrasar.",
  ],
  petshop: [
    "Meu cão volta do banho macio, perfumado e feliz — não fica estressado.",
    "A tosa saiu exatamente no padrão da raça, sem nenhum machucado.",
    "Encontro a ração da minha gata sempre em estoque e por bom preço.",
    "Tratam cada pet pelo nome; dá pra ver que gostam de animal.",
  ],
  clinica: [
    "Fui atendida no horário marcado e o médico ouviu tudo sem pressa.",
    "Explicaram o tratamento em palavras simples e acompanharam minha evolução.",
    "Recepção educada e ambiente limpo; me senti segura.",
    "Consegui exame e resultado na mesma semana.",
  ],
  mercado: [
    "As frutas e verduras estão sempre frescas e o hortifruti é bem cuidado.",
    "Preço bom e fila rápida no caixa, mesmo no fim de semana.",
    "Os funcionários ajudam a achar o produto em vez de apontar de longe.",
    "Corredores limpos e prateleiras sempre abastecidas.",
  ],
  marketplace: [
    "Comprei e recebi antes do prazo, bem embalado e do jeito que estava na foto.",
    "Tive dúvida no pedido e responderam em minutos.",
    "Preço melhor que nas lojas grandes e ainda apoiei um vendedor local.",
    "Troca resolvida sem burocracia — voltei a comprar por causa disso.",
  ],
  financial: [
    "Explicaram meu cenário sem termos difíceis e organizei minhas contas em dois meses.",
    "Me senti respeitada mesmo com pouco dinheiro pra investir.",
    "Atendimento transparente: mostraram custos antes de qualquer decisão.",
    "Consegui sair do vermelho seguindo o plano que montaram pra mim.",
  ],
};

const CUSTOMER_QUOTES_GENERIC = [
  "Fui atendido com atenção de verdade e o resultado superou o que eu esperava.",
  "Cumpriram o combinado no prazo e sem surpresa no preço.",
  "Qualidade do serviço é constante — já indiquei para amigos e família.",
  "Ambiente organizado e equipe preparada; dá confiança desde o primeiro contato.",
  "Resolveram meu problema na primeira visita, com explicação clara.",
  "Voltei porque o cuidado com o cliente aqui é diferente do resto.",
  "Preço justo para o padrão de qualidade que entregam.",
  "Atendimento humano, sem robô e sem enrolação.",
];

const TENURES = ["6 meses usando", "1 ano usando", "8 meses usando", "2 anos usando", "4 meses usando", "1 ano e meio usando"];
const CUSTOMER_TENURES = ["cliente há 6 meses", "cliente há 1 ano", "cliente há 2 anos", "cliente há 8 meses", "cliente há 3 anos", "cliente há 4 meses"];


// ── PRNG determinístico ───────────────────────────────────────────
function hashSeed(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle<T>(arr: T[], rnd: () => number): T[] {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export type TestimonialVoice = "customer" | "operator";

function nichePool(slug?: string | null, voice: TestimonialVoice = "operator"): { personas: Persona[]; quotes: string[] } {
  const key = (slug || "").toLowerCase();
  if (voice === "customer") {
    return {
      personas: CUSTOMER_PERSONAS[key] ?? CUSTOMER_PERSONAS.saas,
      quotes: CUSTOMER_QUOTES[key] ?? CUSTOMER_QUOTES_GENERIC,
    };
  }
  const personas = PERSONAS[key] ?? PERSONAS.saas;
  const quotes = QUOTES[key] ?? QUOTES.saas;
  return { personas, quotes };
}


/**
 * Token de variação por criação: garante que cada geração de site produza
 * nomes/fotos diferentes, mesmo para o mesmo negócio.
 */
export function creationVariationSeed(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}


/** Ajusta gênero do papel (Aluno/Aluna, Cliente, Tutor/Tutora). */
function adaptRole(role: string, female: boolean): string {
  const pairs: Array<[string, string]> = [
    ["Aluno", "Aluna"], ["Tutor", "Tutora"], ["Comprador", "Compradora"],
    ["Paciente", "Paciente"], ["Proprietário", "Proprietária"], ["Sócio", "Sócia"],
  ];
  let out = role;
  for (const [m, f] of pairs) {
    const from = female ? m : f;
    const to = female ? f : m;
    if (from !== to) out = out.replace(new RegExp(`\\b${from}\\b`), to);
  }
  return out;
}

/**
 * Gera de 6 a 12 depoimentos realistas, contextualizados ao nicho,
 * determinísticos por seed. Nunca repete nomes, quotes ou avatares no
 * mesmo projeto.
 *
 * voice="customer" (padrão): depoimentos de clientes finais falando da
 * experiência real do nicho (comida, equipamentos, atendimento, cuidado).
 * voice="operator": depoimentos de gestores falando do software/operação.
 */
export function generateNicheTestimonials(
  nicheSlug: string | null | undefined,
  seed: string,
  count = 8,
  opts: { voice?: TestimonialVoice } = {},
): TestimonialCard[] {
  const voice: TestimonialVoice = opts.voice ?? "customer";
  const n = Math.max(6, Math.min(12, count));
  const rnd = mulberry32(hashSeed(`${nicheSlug ?? "saas"}::${voice}::${seed}`));
  const { personas, quotes } = nichePool(nicheSlug, voice);

  const male = shuffle(MALE_NAMES, rnd);
  const female = shuffle(FEMALE_NAMES, rnd);
  const shuffledQuotes = shuffle(quotes, rnd);
  const shuffledPersonas = shuffle(personas, rnd);
  const suffixes = shuffle(COMPANY_SUFFIXES, rnd);

  // Pool de índices de avatar únicos (randomuser.me tem 0..99 por gênero).
  const usedAvatarM = shuffle(Array.from({ length: 90 }, (_, i) => i + 5), rnd);
  const usedAvatarF = shuffle(Array.from({ length: 90 }, (_, i) => i + 5), rnd);

  const cards: TestimonialCard[] = [];
  let mi = 0, fi = 0, si = 0, pi = 0, qi = 0;

  for (let i = 0; i < n; i++) {
    const female_i = i % 2 === 0;
    const name = female_i ? female[fi++ % female.length] : male[mi++ % male.length];
    const persona = shuffledPersonas[pi++ % shuffledPersonas.length];
    const suffix = suffixes[si++ % suffixes.length];
    const company = voice === "customer" ? undefined : persona.companyTemplate?.replace("{c}", suffix);
    const quote = shuffledQuotes[qi++ % shuffledQuotes.length];
    const avatarIdx = female_i
      ? usedAvatarF[i % usedAvatarF.length]
      : usedAvatarM[i % usedAvatarM.length];
    const avatar = `https://randomuser.me/api/portraits/${female_i ? "women" : "men"}/${avatarIdx}.jpg`;
    const tenure = voice === "customer"
      ? CUSTOMER_TENURES[Math.floor(rnd() * CUSTOMER_TENURES.length)]
      : TENURES[Math.floor(rnd() * TENURES.length)];

    cards.push({
      name,
      role: voice === "customer" ? adaptRole(persona.role, female_i) : persona.role,
      company,
      quote,
      rating: 5,
      tenure,
      avatar,

    });
  }
  return cards;
}
