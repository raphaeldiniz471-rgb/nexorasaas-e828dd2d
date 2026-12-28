/**
 * NEXORA — COPY INTELLIGENCE ENGINE (V44 · Intent-Driven Copy)
 *
 * O prompt do cliente NÃO é apenas a descrição do negócio: é a declaração de
 * intenção. O motor lê o prompt inteiro e extrai:
 *
 *   nome · nicho · ideia · objetivo do site · intenção comercial · público ·
 *   diferencial · sensação desejada · ação desejada · informações específicas
 *
 * A partir disso escolhe uma ESTRATÉGIA DE COMUNICAÇÃO (não uma estrutura fixa)
 * e só então escreve a copy: hero, ganchos, benefícios, CTAs e função de cada
 * seção — tudo coerente com a mesma estratégia.
 *
 * 100% determinístico (sem IA externa): mesmo prompt → mesma estratégia;
 * prompts diferentes → comunicações realmente diferentes.
 */

export type CopyGoal = "booking" | "sell" | "quote" | "contact" | "authority" | "brand" | "impact";

/** Estratégia de comunicação escolhida a partir da intenção declarada. */
export type CopyStrategyKind =
  | "attention"
  | "booking"
  | "sell"
  | "exclusivity"
  | "differentiation"
  | "trust"
  | "brand"
  | "quote"
  | "contact";

export type HeroPattern =
  | "direct"
  | "curiosity"
  | "benefit"
  | "transformation"
  | "problem"
  | "desire"
  | "differentiation"
  | "short-impact";

export type CopyTone =
  | "premium"
  | "elegante"
  | "jovem"
  | "tecnologico"
  | "institucional"
  | "artesanal"
  | "minimalista"
  | "divertido"
  | "direto";

export type CopyBrief = {
  prompt: string;
  brand: string;
  niche: string;
  businessType: string;
  audience: string;
  goal: CopyGoal;
  /** Estratégia principal identificada no prompt. */
  strategy: CopyStrategyKind;
  /** Outras intenções presentes, em ordem de força. */
  secondaryStrategies: CopyStrategyKind[];
  /** Objetivo declarado, na linguagem do próprio cliente (quando existir). */
  declaredGoal: string;
  /** Ideia/descrição do negócio como o cliente escreveu. */
  idea: string;
  /** Diferencial real informado pelo cliente. */
  differentiator: string;
  /** Sensação que o cliente quer transmitir. */
  feeling: string;
  /** Ação que o cliente quer que o visitante realize. */
  desiredAction: string;
  /** Informações específicas fornecidas (horários, tempo de mercado, números). */
  facts: string[];
  positioning: string;
  tone: CopyTone;
  sophistication: "high" | "medium";
  minimal: boolean;
  impact: boolean;
  /** true quando o prompt trouxe intenção estratégica além do nicho. */
  strategic: boolean;
};

export type CopyStrategy = {
  brief: CopyBrief;
  /** Conceito central de comunicação — costura todas as seções. */
  concept: string;
  /** Padrão de hero escolhido para esta intenção. */
  heroPattern: HeroPattern;
  hero: {
    eyebrow: string;
    headline: string;
    subheadline: string;
    ctaPrimary: string;
    ctaSecondary: string;
    trust: string;
  };
  /** Ganchos distribuídos pela página (títulos, transições, cards, CTAs). */
  hooks: string[];
  ctaLabel: string;
  ctaTitle: string;
  ctaLead: string;
  intro: string;
  story: string;
  contactLead: string;
  benefits: Array<{ h: string; p: string }>;
  /** Função estratégica de cada seção (nenhuma seção existe só para preencher). */
  sectionPurpose: Record<string, string>;
  /** Ordem de ênfase das seções, derivada da estratégia. */
  sectionEmphasis: string[];
  lexicon: string[];
  /** Menos imagens quando a copy é a protagonista. */
  imagePolicy: "minimal" | "balanced";
  audit: { score: number; issues: string[]; variant: number };
};

/* ------------------------------------------------------------------ */
/* 0. Utilidades                                                       */
/* ------------------------------------------------------------------ */

function norm(s: string) {
  return String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function cap(s: string) {
  return String(s ?? "").charAt(0).toUpperCase() + String(s ?? "").slice(1);
}

function lower1(s: string) {
  return String(s ?? "").charAt(0).toLowerCase() + String(s ?? "").slice(1);
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h);
}

function pick<T>(arr: T[], seed: number, offset = 0): T {
  return arr[(seed + offset) % arr.length] as T;
}

function clauses(prompt: string): string[] {
  return String(prompt ?? "")
    .split(/[.;\n!?]+|(?:\s+e\s+quero\s+)/i)
    .map((c) => c.trim())
    .filter((c) => c.length > 2);
}

/* ------------------------------------------------------------------ */
/* 1. Interpretação semântica do prompt                                */
/* ------------------------------------------------------------------ */

/** Sinais de intenção — cada um soma peso à sua estratégia. */
const STRATEGY_RX: Array<[CopyStrategyKind, RegExp, number]> = [
  ["attention", /\b(prender a atencao|chamar a atencao|atencao do visitante|curiosidade|impacto|impactante|marcante|memoravel|nao deixar sair|reter)\b/, 3],
  ["booking", /\b(agendament\w*|agendar|marcar horario|marcacao|reserva\w*|lotar a agenda|encher a agenda|consulta\w*)\b/, 3],
  ["sell", /\b(vender|venda\w*|comprar|compras|loja|ecommerce|e-commerce|checkout|faturar|converter em venda)\b/, 3],
  ["exclusivity", /\b(exclusiv\w*|luxo|luxuos\w*|sofisticad\w*|high\s?end|seletiv\w*|vip|para poucos)\b/, 3],
  ["differentiation", /\b(diferencial|diferenciais|nos diferencia|unico no|somos os unicos|o que nos torna|destacar\w* (?:da|dos) concorren\w*)\b/, 3],
  ["trust", /\b(confianca|confiavel|credibilidade|autoridade|seguranca|serieda\w*|transparen\w*|reduzir inseguranca)\b/, 3],
  ["brand", /\b(apresentar (?:a )?marca|posicionamento|identidade (?:da|de) marca|branding|percepcao de marca|institucional)\b/, 3],
  ["quote", /\b(orcament\w*|proposta\w*|cotac\w*)\b/, 3],
  ["contact", /\b(contato|leads?|captar|whatsapp|falar com a gente|mais clientes)\b/, 2],
];

const STRATEGY_TO_GOAL: Record<CopyStrategyKind, CopyGoal> = {
  attention: "impact",
  booking: "booking",
  sell: "sell",
  exclusivity: "brand",
  differentiation: "authority",
  trust: "authority",
  brand: "brand",
  quote: "quote",
  contact: "contact",
};

const TONE_RX: Array<[CopyTone, RegExp]> = [
  ["premium", /\b(premium|luxo|luxuos\w*|exclusiv\w*|high\s?end|sofisticad\w*)\b/],
  ["elegante", /\b(elegante|refinad\w*|classud\w*|classic\w*)\b/],
  ["minimalista", /\b(minimalist\w*|clean|limpo|simples|enxut\w*)\b/],
  ["tecnologico", /\b(tecnolog\w*|tech|saas|plataforma|inovador\w*|moderno)\b/],
  ["jovem", /\b(jovem|jovens|descolad\w*|urban\w*|street|dinamic\w*)\b/],
  ["divertido", /\b(divertid\w*|descontraid\w*|leve|informal)\b/],
  ["artesanal", /\b(artesanal|handmade|familiar|acolhedor\w*|humano)\b/],
  ["institucional", /\b(empresa seria|corporativ\w*|institucional|profissional)\b/],
];

const AUDIENCE_NOUN =
  /\b(homens|mulheres|jovens|adolescentes|criancas|pais|maes|noivas|noivos|executiv\w*|empresari\w*|empresas|profissionais|clientes|pacientes|alunos|atletas|idosos|familias|pequenos negocios|autonomos|freelancers|tutores|donos de pet|pet)\b/;

function extractAudience(prompt: string): string {
  const cs = clauses(prompt);
  for (const c of cs) {
    const m =
      c.match(/(?:publico(?:\s*-?\s*alvo)?\s*(?:e|:|sao)?\s+)([^,.;]{3,60})/i) ??
      c.match(/(?:voltad[oa]\s+(?:para|a)|focad[oa]\s+em|direcionad[oa]\s+(?:para|a)|para quem)\s+([^,.;]{3,60})/i);
    if (m?.[1] && AUDIENCE_NOUN.test(norm(m[1]))) return m[1].trim();
    const p = c.match(/\bpara\s+([^,.;]{3,60})/i);
    if (p?.[1] && AUDIENCE_NOUN.test(norm(p[1]))) return p[1].trim();
  }
  return "";
}

function extractPhrase(prompt: string, rx: RegExp): string {
  const m = String(prompt ?? "").match(rx);
  const v = m?.[1]?.trim().replace(/^["'“”]+|["'“”.]+$/g, "");
  if (!v || v.length < 3 || v.length > 140) return "";
  return v;
}

function extractFacts(prompt: string): string[] {
  return clauses(prompt)
    .filter((c) =>
      /\b\d{1,4}\s*(anos|clientes|unidades|filiais|profissionais|min|minutos|horas|reais|r\$)/i.test(c) ||
      /\b(atendemos|funcionamos|aberto|horario|endereco|fica|localizad|desde)\b/i.test(norm(c)),
    )
    .slice(0, 4);
}

/** Lexicon por nicho — o vocabulário muda o universo do texto. */
const LEXICON: Record<string, string[]> = {
  barbearia: ["estilo", "corte", "barba", "precisão", "acabamento", "atendimento"],
  restaurante: ["sabor", "cozinha", "ingredientes", "ambiente", "experiência", "mesa"],
  petshop: ["cuidado", "carinho", "segurança", "bem-estar", "pets", "rotina"],
  salao: ["beleza", "transformação", "cuidado", "estilo", "experiência"],
  clinica: ["confiança", "atendimento", "especialidade", "cuidado", "segurança"],
  academia: ["performance", "evolução", "treino", "objetivo", "consistência"],
  imobiliaria: ["localização", "oportunidade", "patrimônio", "conforto", "investimento"],
  saas: ["produtividade", "automação", "eficiência", "tecnologia", "resultado"],
  advogado: ["técnica", "transparência", "acompanhamento", "segurança jurídica"],
  curso: ["aplicação", "método", "progresso", "prática", "resultado"],
};

const NICHE_NOUN: Record<string, string> = {
  barbearia: "corte",
  restaurante: "reserva",
  petshop: "atendimento do seu pet",
  salao: "atendimento",
  clinica: "consulta",
  academia: "treino",
  imobiliaria: "próximo imóvel",
  saas: "operação",
  advogado: "caso",
  curso: "próxima etapa",
};

const CTA_BY_STRATEGY: Record<CopyStrategyKind, string> = {
  attention: "Ver como funciona",
  booking: "Agendar horário",
  sell: "Comprar agora",
  exclusivity: "Solicitar disponibilidade",
  differentiation: "Ver o diferencial na prática",
  trust: "Falar com um especialista",
  brand: "Conhecer a marca",
  quote: "Solicitar orçamento",
  contact: "Falar com a equipe",
};

const CTA_BY_NICHE: Partial<Record<string, string>> = {
  restaurante: "Reservar mesa",
  petshop: "Agendar atendimento",
  barbearia: "Agendar horário",
  salao: "Agendar atendimento",
  clinica: "Agendar avaliação",
  academia: "Fazer matrícula",
  imobiliaria: "Falar com corretor",
  saas: "Criar conta",
  advogado: "Falar com o escritório",
};

/** Nichos onde a ação natural é agendar — usado quando não há objetivo declarado. */
const BOOKING_NICHES = /barbearia|salao|clinica|petshop|pet shop|estetica|odonto|dentista|academia/;

export function interpretCopyBrief(input: {
  prompt: string;
  brand: string;
  niche: string;
  businessType?: string;
}): CopyBrief {
  const raw = String(input.prompt ?? "");
  const p = norm(raw);
  const niche = String(input.niche || "").toLowerCase();

  // --- intenções (podem coexistir; a mais forte vira estratégia principal)
  const scores = new Map<CopyStrategyKind, number>();
  for (const [kind, rx, w] of STRATEGY_RX) {
    if (rx.test(p)) scores.set(kind, (scores.get(kind) ?? 0) + w);
  }
  // Ação desejada reforça a estratégia correspondente.
  const desiredAction =
    extractPhrase(raw, /(?:quero|queremos|gostaria|fa[çc]a|fazer)\s+(?:que\s+)?(?:o\s+)?(?:visitante|cliente|usuario|pessoa)\s+([^,.;]{4,90})/i) ||
    extractPhrase(raw, /\ba[çc][ãa]o\s*(?:desejada)?\s*:\s*([^,.;]{4,90})/i);
  if (/agend/i.test(desiredAction)) scores.set("booking", (scores.get("booking") ?? 0) + 2);
  if (/compr|adquir/i.test(desiredAction)) scores.set("sell", (scores.get("sell") ?? 0) + 2);
  if (/contat|whats|ligar|chamar/i.test(desiredAction)) scores.set("contact", (scores.get("contact") ?? 0) + 2);

  const feelingRaw =
    extractPhrase(raw, /(?:transmitir|passar|gerar|despertar)\s+(?:uma\s+|a\s+|o\s+)?(?:sensa[çc][ãa]o\s+de\s+)?([^,.;]{3,60})/i) ||
    extractPhrase(raw, /(?:sensa[çc][ãa]o|clima|atmosfera)\s*(?:de|:)\s*([^,.;]{3,60})/i);
  const feeling = feelingRaw.split(/\s+e\s+(?:fazer|quero|que)\b/i)[0]!.trim();
  if (/exclusiv|luxo|sofistic/i.test(feeling)) scores.set("exclusivity", (scores.get("exclusivity") ?? 0) + 3);
  if (/confian|seguran|serieda/i.test(feeling)) scores.set("trust", (scores.get("trust") ?? 0) + 3);


  const differentiator =
    extractPhrase(raw, /\bdiferencia(?:l|is)\s*(?:é|e|:|sao|são)?\s*([^.;\n]{4,120})/i) ||
    extractPhrase(raw, /\b(?:somos os unicos|só n[óo]s|apenas n[óo]s)\s+([^.;\n]{4,120})/i);

  const declaredGoal =
    extractPhrase(raw, /\bobjetivo\s*(?:do site)?\s*(?:é|e|:)\s*([^.;\n]{4,120})/i) ||
    extractPhrase(raw, /\b(?:quero|preciso|gostaria de)\s+((?:que\s+)?[^.;\n]{6,120})/i);

  let strategy: CopyStrategyKind = "contact";
  let secondary: CopyStrategyKind[] = [];
  if (scores.size) {
    const ordered = [...scores.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
    strategy = ordered[0] as CopyStrategyKind;
    secondary = ordered.slice(1, 4);
  } else if (BOOKING_NICHES.test(`${p} ${niche}`)) {
    strategy = "booking";
  } else if (/loja|produto|marketplace/.test(`${p} ${niche}`)) {
    strategy = "sell";
  } else {
    strategy = "brand";
  }

  let tone: CopyTone = "direto";
  for (const [t, rx] of TONE_RX) if (rx.test(p)) { tone = t; break; }
  if (tone === "direto" && strategy === "exclusivity") tone = "premium";

  const audience = extractAudience(raw);
  const idea = clauses(raw)[0]?.replace(/^(crie|criar|faca|faça|quero|monte|montar)\s+(um|uma|o|a)?\s*/i, "").trim() ?? "";
  const facts = extractFacts(raw);

  const positioning =
    strategy === "exclusivity" ? "marca seletiva, com padrão acima da média do mercado"
    : strategy === "differentiation" ? `marca que compete por diferença real${differentiator ? `: ${differentiator}` : ""}`
    : strategy === "trust" ? "marca sólida, técnica e previsível"
    : strategy === "attention" ? "marca que quebra o padrão visual e verbal do nicho"
    : tone === "premium" ? "marca premium, exclusiva e precisa"
    : tone === "elegante" ? "marca refinada e discreta"
    : tone === "minimalista" ? "marca objetiva, direta ao essencial"
    : tone === "tecnologico" ? "marca moderna, orientada a resultado"
    : tone === "jovem" ? "marca dinâmica e próxima do público"
    : tone === "artesanal" ? "marca humana, feita com cuidado"
    : tone === "institucional" ? "marca sólida, técnica e confiável"
    : "marca consistente, clara e confiável";

  return {
    prompt: raw,
    brand: input.brand,
    niche,
    businessType: input.businessType || niche,
    audience,
    goal: STRATEGY_TO_GOAL[strategy],
    strategy,
    secondaryStrategies: secondary,
    declaredGoal,
    idea,
    differentiator,
    feeling,
    desiredAction,
    facts,
    positioning,
    tone,
    sophistication: tone === "premium" || tone === "elegante" || strategy === "exclusivity" ? "high" : "medium",
    minimal: tone === "minimalista",
    impact: strategy === "attention" || /impactante|marcante/.test(p),
    strategic: Boolean(declaredGoal || feeling || desiredAction || differentiator || scores.size),
  };
}

/* ------------------------------------------------------------------ */
/* 2. Estratégia → conceito, hero, ganchos                             */
/* ------------------------------------------------------------------ */

const HERO_PATTERN: Record<CopyStrategyKind, HeroPattern> = {
  attention: "curiosity",
  booking: "desire",
  sell: "transformation",
  exclusivity: "short-impact",
  differentiation: "differentiation",
  trust: "problem",
  brand: "direct",
  quote: "benefit",
  contact: "benefit",
};

function conceptFor(brief: CopyBrief, seed: number): string {
  const l = LEXICON[brief.niche] ?? [];
  const key = l[0] ?? "trabalho";
  const d = brief.differentiator;
  const byStrategy: Record<CopyStrategyKind, string[]> = {
    attention: [`Tem um motivo para lembrarem daqui.`, `O ${key} que ninguém entrega no automático.`],
    booking: [`Um horário reservado muda o seu dia.`, `${cap(key)} com hora marcada e sem espera.`],
    sell: [`Você compra o resultado, não a promessa.`, `${cap(key)} que se paga no uso.`],
    exclusivity: [`Seu ${key} tratado como assinatura.`, `Precisão sem pressa.`, `O detalhe é o produto.`],
    differentiation: d ? [`${cap(d)}.`, `A diferença está em ${lower1(d)}.`] : [`Não é mais do mesmo ${key}.`],
    trust: [`Combinado antes, entregue como combinado.`, `Sem surpresa no meio do caminho.`],
    brand: [`${cap(key)} com identidade própria.`, `Uma marca, não apenas um endereço.`],
    quote: [`Escopo claro antes de qualquer decisão.`],
    contact: [`${cap(key)} do jeito que você espera.`, `Feito com ${l[1] ?? "cuidado"}, entregue no prazo.`],
  };
  const options = brief.minimal
    ? [`Menos ruído. Mais ${key}.`, `O essencial, bem feito.`]
    : brief.tone === "tecnologico"
      ? [`Menos trabalho manual, mais ${l[4] ?? "resultado"}.`, `Sua operação em ordem.`]
      : byStrategy[brief.strategy];
  return pick(options, seed);
}

function hooksFor(brief: CopyBrief, seed: number): string[] {
  const l = LEXICON[brief.niche] ?? ["trabalho", "cuidado", "resultado"];
  const noun = NICHE_NOUN[brief.niche] ?? "próximo passo";
  const d = brief.differentiator;
  const base: Record<CopyStrategyKind, string[]> = {
    attention: [`Repare no detalhe que quase ninguém nota.`, `Isto muda o resultado antes de você perceber.`, `Tem um porquê para a agenda encher primeiro aqui.`],
    booking: [`Horário garantido, sem fila.`, `Escolha o horário agora — leva menos de um minuto.`, `Reserve hoje e chegue na hora certa.`],
    sell: [`Antes e depois, no mesmo ${l[0] ?? "produto"}.`, `Você percebe a diferença no primeiro uso.`, `Sem risco: escopo e prazo definidos.`],
    exclusivity: [`Agenda curta, padrão alto.`, `Não atendemos todo mundo — atendemos bem.`, `O tempo é parte do serviço.`],
    differentiation: [d ? `${cap(d)} — e isso aparece no resultado.` : `O que aqui é padrão, fora é exceção.`, `Compare o processo, não só o preço.`],
    trust: [`Você sabe o que vai receber, em quanto tempo e por quê.`, `Cada etapa é conferida antes de entregar.`, `Sem letra miúda.`],
    brand: [`Cada detalhe fala a mesma língua.`, `Identidade é consistência, não slogan.`],
    quote: [`Proposta com escopo, prazo e valor — sem enrolação.`],
    contact: [`Resposta rápida, caminho claro.`, `Conte o objetivo; devolvemos o próximo passo.`],
  };
  const list = [...base[brief.strategy]];
  for (const s of brief.secondaryStrategies) list.push(...base[s].slice(0, 1));
  if (brief.feeling) list.push(`${cap(brief.feeling)} do primeiro clique ao atendimento.`);
  return Array.from(new Set(list)).slice(0, 6).map((h, i) => (i === 0 ? h : pick([h], seed, i)));
}

function heroCopy(brief: CopyBrief, concept: string, seed: number, variant: number) {
  const l = LEXICON[brief.niche] ?? ["trabalho", "cuidado", "resultado"];
  const noun = NICHE_NOUN[brief.niche] ?? "próximo passo";
  const d = brief.differentiator;

  const byStrategy: Record<CopyStrategyKind, string[]> = {
    attention: [`Repare no que ninguém mostra.`, `Tem um motivo para lembrarem deste ${noun}.`, concept],
    booking: [`Seu ${noun} começa com um horário reservado.`, `Escolha o horário. O resto é com a gente.`, concept],
    sell: [`Escolha, finalize e receba.`, `O que você procura, sem enrolação.`, concept],
    exclusivity: [`Cada detalhe recebe o tempo que ele exige.`, `Padrão alto exige agenda curta.`, concept],
    differentiation: d ? [`${cap(d)}.`, `A diferença está em ${lower1(d)}.`, concept] : [`Não é o mesmo ${noun} de sempre.`, concept],
    trust: [`Você sabe o que vai receber, em quanto tempo e por quê.`, `Trabalho conferido antes de sair daqui.`, concept],
    brand: [`${cap(l[0] ?? "Trabalho")} com identidade própria.`, concept, `Feito para quem já sabe o que quer.`],
    quote: [`Receba um escopo claro antes de decidir.`, concept],
    contact: [`${cap(l[0] ?? "Qualidade")} que aparece no resultado.`, concept, `Feito para quem já sabe o que quer.`],
  };

  // Intenções secundárias entram na composição: dois prompts com o mesmo
  // objetivo, mas sensações diferentes, geram heroes diferentes.
  const blended = [...byStrategy[brief.strategy], ...brief.secondaryStrategies.flatMap((k) => byStrategy[k].slice(0, 1))];

  const headlines = brief.minimal
    ? [concept, `${cap(l[0] ?? "Trabalho")}. Sem excesso.`, `O essencial, muito bem feito.`]
    : brief.tone === "tecnologico" && brief.strategy !== "booking"
      ? [`Sua ${l[0] ?? "operação"} sob controle, sem planilha.`, `Automatize o que hoje consome o seu dia.`, concept]
      : blended;


  const subs = [
    `${cap(l[1] ?? "Cuidado")}, ${l[2] ?? "método"} e ${l[3] ?? "atendimento"} em cada etapa${brief.audience ? ` — para ${brief.audience}` : ""}.`,
    `${cap(l[2] ?? "Processo")} claro do primeiro contato à entrega${brief.audience ? `, pensado para ${brief.audience}` : ""}.`,
    `Você sabe o que vai receber, em quanto tempo e por quê.`,
  ];

  const ctaPrimary =
    brief.strategy === "booking" || brief.goal === "booking"
      ? CTA_BY_NICHE[brief.niche] ?? CTA_BY_STRATEGY.booking
      : CTA_BY_NICHE[brief.niche] ?? CTA_BY_STRATEGY[brief.strategy];
  const ctaSecondary =
    brief.strategy === "sell" ? "Ver catálogo"
    : brief.strategy === "booking" ? "Ver serviços"
    : brief.strategy === "exclusivity" ? "Ver o padrão de atendimento"
    : "Conhecer o trabalho";

  const withBrand = (t: string) => (brief.brand ? `Na ${brief.brand}, ${lower1(t)}` : t);
  return {
    eyebrow: (brief.brand || brief.positioning.split(",")[0] || brief.niche).toUpperCase(),
    headline: pick(headlines, seed, variant),
    subheadline: brief.minimal ? (subs[2] as string) : withBrand(pick(subs, seed, variant)),
    ctaPrimary,
    ctaSecondary,
    trust:
      brief.strategy === "exclusivity" || brief.sophistication === "high"
        ? "Atendimento com hora marcada e sem fila."
        : "Resposta no mesmo dia útil.",
  };
}

const SECTION_PURPOSE: Record<string, string> = {
  hero: "capturar a atenção e apresentar o conceito central",
  intro: "explicar o que é e para quem é",
  services: "apresentar a oferta com valor real, não lista genérica",
  benefits: "criar desejo e mostrar diferenciais concretos",
  process: "reduzir objeção mostrando como funciona",
  proof: "gerar confiança",
  testimonials: "prova social (demonstrativa quando não houver dado real)",
  team: "humanizar sem inventar identidade",
  faq: "responder objeções finais",
  gallery: "mostrar evidência visual — só quando a imagem informa",
  location: "facilitar o contato",
  cta: "conduzir para a conversão",
};

const EMPHASIS: Record<CopyStrategyKind, string[]> = {
  attention: ["hero", "benefits", "gallery", "services", "cta"],
  booking: ["hero", "services", "process", "proof", "cta"],
  sell: ["hero", "benefits", "services", "proof", "faq", "cta"],
  exclusivity: ["hero", "intro", "services", "gallery", "cta"],
  differentiation: ["hero", "benefits", "process", "proof", "cta"],
  trust: ["hero", "proof", "process", "faq", "cta"],
  brand: ["hero", "intro", "story", "gallery", "cta"],
  quote: ["hero", "services", "process", "cta"],
  contact: ["hero", "services", "benefits", "cta"],
};

/* ------------------------------------------------------------------ */
/* 3. Revisão automática / anti-copy genérica                          */
/* ------------------------------------------------------------------ */

export const GENERIC_PATTERNS: RegExp[] = [
  /qualidade que voce merece/i,
  /excelencia em tudo/i,
  /seu sonho e nossa missao/i,
  /transformamos (seus )?sonhos/i,
  /seu sucesso comeca aqui/i,
  /a melhor empresa da cidade/i,
  /os melhores profissionais/i,
  /atendimento de qualidade/i,
  /solucoes personalizadas/i,
  /feito especialmente para voce/i,
  /bem-?vindo ao? (nosso|nossa|melhor)/i,
  /os melhores .{0,20}da cidade/i,
  /venha conhecer/i,
  /entre em contato conosco para mais informacoes/i,
  /clique aqui/i,
  /qualidade e excelencia/i,
];

export function isGenericCopy(text: string): boolean {
  const t = norm(text);
  return GENERIC_PATTERNS.some((rx) => rx.test(t));
}

/** Revisão: coerência, genericidade, repetição, clareza e conversão. */
export function auditCopy(s: Omit<CopyStrategy, "audit">): { score: number; issues: string[] } {
  const issues: string[] = [];
  const all = [s.concept, s.hero.headline, s.hero.subheadline, s.intro, s.story, s.ctaTitle, s.ctaLead, s.contactLead, ...s.hooks];
  for (const t of all) if (isGenericCopy(t)) issues.push(`copy genérica: "${t}"`);
  if (!s.hero.headline || s.hero.headline.length < 8) issues.push("headline fraca");
  if (s.hero.headline.length > 90) issues.push("headline longa demais para mobile");
  if (s.hero.subheadline.length > 190) issues.push("subheadline longa demais para mobile");
  if (norm(s.hero.headline) === norm(s.hero.subheadline)) issues.push("repetição hero");
  if (!s.hero.ctaPrimary || /clique aqui/i.test(s.hero.ctaPrimary)) issues.push("CTA sem ação específica");
  if (!s.hooks.length) issues.push("página sem ganchos de atenção");
  // Coerência: o diferencial informado precisa aparecer na comunicação.
  if (s.brief.differentiator && !norm(all.join(" ")).includes(norm(s.brief.differentiator).slice(0, 18))) {
    issues.push("diferencial informado não aparece na copy");
  }
  const lex = s.lexicon.filter(Boolean);
  if (lex.length && !lex.some((w) => norm(all.join(" ")).includes(norm(w)))) {
    issues.push("copy sem vocabulário do nicho");
  }
  return { score: Math.max(0, 100 - issues.length * 12), issues };
}

/* ------------------------------------------------------------------ */
/* 4. Estratégia completa (com regeneração automática)                 */
/* ------------------------------------------------------------------ */

function compose(brief: CopyBrief, seed: number, variant: number): Omit<CopyStrategy, "audit"> {
  const l = LEXICON[brief.niche] ?? ["trabalho", "cuidado", "resultado", "atendimento"];
  const concept = conceptFor(brief, seed + variant);
  const hero = heroCopy(brief, concept, seed, variant);
  const hooks = hooksFor(brief, seed + variant);
  const noun = NICHE_NOUN[brief.niche] ?? "próximo passo";
  const d = brief.differentiator;

  const intro = brief.minimal
    ? `${concept} É esse princípio que define cada ${l[0] ?? "entrega"} aqui.`
    : `${concept} Na prática: leitura do que você precisa, ${l[1] ?? "cuidado"} na execução e ${l[2] ?? "acabamento"} conferido antes de entregar.`;

  const story = `${brief.brand} nasceu de uma decisão simples: tratar ${l[0] ?? "o trabalho"} com ${l[1] ?? "cuidado"} e tempo real, em vez de repetir o improviso do mercado.`;

  const benefitByStrategy: Record<CopyStrategyKind, Array<{ h: string; p: string }>> = {
    attention: [
      { h: "O detalhe que muda tudo", p: `O que aqui é rotina — ${l[1] ?? "cuidado"} em cada etapa — no mercado costuma ser exceção.` },
      { h: "Nada no automático", p: `Cada ${l[0] ?? "entrega"} é pensada para o seu caso, não para uma média.` },
      { h: "Você lembra depois", p: `A experiência é construída para ficar na memória, do primeiro contato ao fim.` },
    ],
    booking: [
      { h: "Horário garantido", p: `Agenda controlada: você chega, é atendido e sai no tempo combinado.` },
      { h: "Sem espera", p: `A agenda é limitada justamente para ninguém ser atendido com pressa.` },
      { h: "Confirmação simples", p: `Escolhe o horário, confirma e pronto — sem ligações e sem retorno demorado.` },
    ],
    sell: [
      { h: "Resultado antes do preço", p: `Você entende o que muda na prática antes de decidir a compra.` },
      { h: "Sem risco escondido", p: `Escopo, prazo e condições claros desde o começo.` },
      { h: "Prova, não promessa", p: `Mostramos o processo e o resultado real de quem já comprou.` },
    ],
    exclusivity: [
      { h: "Tempo dedicado", p: `Agenda curta por escolha: cada atendimento recebe o tempo que exige.` },
      { h: "Padrão inegociável", p: `${cap(l[3] ?? "Acabamento")} conferido item a item, sempre.` },
      { h: "Atendimento reservado", p: `Ambiente controlado, sem fila e sem correria.` },
    ],
    differentiation: [
      { h: d ? cap(d) : "A diferença é o processo", p: d ? `Esse é o argumento central: ${lower1(d)}.` : `Comparar preço é fácil; comparar processo mostra a diferença real.` },
      { h: "Consistência", p: `O mesmo padrão no primeiro e no centésimo atendimento.` },
      { h: "Critério claro", p: `Você entende por que cada decisão foi tomada.` },
    ],
    trust: [
      { h: "Previsibilidade", p: `Combinado antes, executado como combinado — sem surpresa no ${l[3] ?? "atendimento"}.` },
      { h: "Transparência", p: `Prazos, valores e limitações informados antes de começar.` },
      { h: "Conferência final", p: `Nada sai daqui sem revisão.` },
    ],
    brand: [
      { h: "Identidade consistente", p: `A mesma linguagem no site, no atendimento e na entrega.` },
      { h: "Posicionamento claro", p: brief.positioning + "." },
      { h: "Experiência inteira", p: `Do primeiro clique ao pós-atendimento, tudo conversa.` },
    ],
    quote: [
      { h: "Escopo antes do valor", p: `A proposta explica o que está incluído e o que não está.` },
      { h: "Prazo real", p: `Datas que consideram a execução, não o otimismo.` },
      { h: "Sem compromisso", p: `Você recebe a proposta e decide com calma.` },
    ],
    contact: [
      { h: `${cap(l[1] ?? "Cuidado")} em cada etapa`, p: `Nada é feito no automático: cada ${l[0] ?? "entrega"} passa por conferência.` },
      { h: "Você sabe o que esperar", p: `Combinado antes, executado como combinado.` },
      { h: "Resposta rápida", p: `Retorno no mesmo dia útil com um caminho claro.` },
    ],
  };
  const benefits = benefitByStrategy[brief.strategy];

  const ctaTitle =
    brief.strategy === "booking" ? `Seu ${noun} começa aqui.`
    : brief.strategy === "sell" ? "Escolha o seu e finalize em minutos."
    : brief.strategy === "quote" ? "Receba uma proposta com escopo e prazo."
    : brief.strategy === "exclusivity" ? "Consulte a disponibilidade da agenda."
    : brief.strategy === "attention" ? "Veja de perto antes de decidir."
    : brief.strategy === "trust" ? "Tire suas dúvidas antes de começar."
    : "Vamos falar sobre o que você precisa.";

  return {
    brief,
    concept,
    heroPattern: brief.minimal ? "short-impact" : HERO_PATTERN[brief.strategy],
    hero,
    hooks,
    ctaLabel: hero.ctaPrimary,
    ctaTitle,
    ctaLead: `${cap(l[2] ?? "Processo")} claro, resposta rápida e um caminho direto para ${brief.strategy === "sell" ? "concluir a compra" : "o próximo passo"}.`,
    intro,
    story,
    contactLead:
      brief.strategy === "booking"
        ? "Escolha o melhor horário e fale com a equipe."
        : "Conte o seu objetivo — respondemos com um caminho claro.",
    benefits,
    sectionPurpose: SECTION_PURPOSE,
    sectionEmphasis: EMPHASIS[brief.strategy],
    lexicon: l,
    imagePolicy: brief.minimal || brief.sophistication === "high" ? "minimal" : "balanced",
  };
}

export function buildCopyStrategy(input: {
  prompt: string;
  brand: string;
  niche: string;
  businessType?: string;
  seed?: string;
}): CopyStrategy {
  const brief = interpretCopyBrief(input);
  const seed = hash(`${input.seed ?? ""}|${input.prompt}|${input.brand}|${input.niche}`);
  let best: Omit<CopyStrategy, "audit"> | null = null;
  let bestAudit = { score: -1, issues: [] as string[] };
  let usedVariant = 0;
  for (let variant = 0; variant < 4; variant++) {
    const candidate = compose(brief, seed, variant);
    const audit = auditCopy(candidate);
    if (audit.score > bestAudit.score) { best = candidate; bestAudit = audit; usedVariant = variant; }
    if (!audit.issues.length) break;
  }
  return { ...(best as Omit<CopyStrategy, "audit">), audit: { ...bestAudit, variant: usedVariant } };
}

/* ------------------------------------------------------------------ */
/* 5. Diretiva para o gerador                                          */
/* ------------------------------------------------------------------ */

const STRATEGY_BRIEF: Record<CopyStrategyKind, string> = {
  attention: "PRENDER A ATENÇÃO — ganchos de curiosidade e impacto relevantes ao nicho em headline, títulos de seção e transições. Nada de boas-vindas genéricas.",
  booking: "GERAR AGENDAMENTOS — desejo, benefício, clareza, confiança e CTA de agendamento visível em todas as seções relevantes.",
  sell: "VENDER — benefício, transformação, diferenciação, prova, quebra de objeção e CTA de compra.",
  exclusivity: "TRANSMITIR EXCLUSIVIDADE — linguagem seletiva, sóbria, orientada a percepção de valor; frases curtas, sem exagero publicitário.",
  differentiation: "MOSTRAR O DIFERENCIAL — o diferencial real informado vira o argumento central da página e reaparece em benefícios, processo e CTA.",
  trust: "GERAR CONFIANÇA — autoridade, clareza, informações concretas, provas disponíveis e redução de insegurança.",
  brand: "APRESENTAR A MARCA — posicionamento, identidade, personalidade e percepção de marca acima de oferta agressiva.",
  quote: "GERAR ORÇAMENTOS — escopo, prazo, critério e um caminho simples para solicitar a proposta.",
  contact: "GERAR CONTATO — clareza sobre o que se faz, para quem, e um caminho direto de conversa.",
};

export function copyStrategyDirective(s: CopyStrategy): string {
  const b = s.brief;
  return `

ESTRATÉGIA DE COPY (obrigatória — a copy é CONSEQUÊNCIA DA INTENÇÃO DO CLIENTE, nunca uma estrutura fixa de textos):
- INTENÇÃO IDENTIFICADA: ${b.strategy.toUpperCase()} → ${STRATEGY_BRIEF[b.strategy]}${b.secondaryStrategies.length ? ` Intenções secundárias: ${b.secondaryStrategies.join(", ")}.` : ""}
${b.declaredGoal ? `- OBJETIVO DECLARADO PELO CLIENTE (palavras dele, soberano): "${b.declaredGoal}".\n` : ""}${b.desiredAction ? `- AÇÃO DESEJADA DO VISITANTE: ${b.desiredAction}. Toda a página conduz a essa ação.\n` : ""}${b.feeling ? `- SENSAÇÃO A TRANSMITIR: ${b.feeling}. Tom, ritmo e vocabulário devem produzir essa sensação.\n` : ""}${b.differentiator ? `- DIFERENCIAL REAL INFORMADO: ${b.differentiator}. Use como argumento central; nunca invente outro.\n` : ""}${b.idea ? `- IDEIA DO CLIENTE: ${b.idea}.\n` : ""}${b.facts.length ? `- INFORMAÇÕES ESPECÍFICAS FORNECIDAS (usar literalmente, não inventar outras): ${b.facts.join(" | ")}.\n` : ""}- CONCEITO CENTRAL: "${s.concept}". Todas as seções devem conversar com ele.
- NOME DO NEGÓCIO (soberano, escrever exatamente assim em header, hero, footer, títulos, SEO e páginas internas): ${b.brand}. Nunca substituir por nome genérico, abreviação ou variação inventada.
- NEGÓCIO: ${b.businessType || b.niche} · POSICIONAMENTO: ${b.positioning}${b.audience ? ` · PÚBLICO: ${b.audience}` : ""}.
- HERO (padrão escolhido: ${s.heroPattern}): headline "${s.hero.headline}", subheadline "${s.hero.subheadline}", CTA principal "${s.hero.ctaPrimary}", CTA secundário "${s.hero.ctaSecondary}". A estrutura do hero muda conforme a intenção — não repita o mesmo formato de outros projetos.
- GANCHOS (distribuir pela página: headline, primeira seção, títulos, transições, cards, CTAs, frases curtas de impacto — sempre com sentido para o negócio): ${s.hooks.map((h) => `"${h}"`).join(" · ")}.
- BENEFÍCIOS (ângulos da estratégia): ${s.benefits.map((x) => x.h).join(" · ")}.
- CTA final: "${s.ctaTitle}" com botão "${s.ctaLabel}". Nunca use "Clique aqui".
- VOCABULÁRIO DO NICHO: ${s.lexicon.join(", ")}.
- ÊNFASE / ORDEM DE PRIORIDADE DAS SEÇÕES para esta intenção: ${s.sectionEmphasis.join(" → ")}.
- CADA SEÇÃO TEM FUNÇÃO: ${Object.entries(s.sectionPurpose).map(([k, v]) => `${k}=${v}`).join("; ")}. Não crie seção para preencher espaço.
- CONSISTÊNCIA OBRIGATÓRIA: headline, subtítulos, benefícios, serviços, CTAs e estrutura devem sustentar a MESMA estratégia. É proibido abrir com uma estratégia e continuar com textos genéricos.
- SERVIÇOS: a descrição explica valor real (o que é feito, para quem, o que muda). Nada de "serviço de alta qualidade".
- DEPOIMENTOS: só depoimentos reais informados pelo usuário; caso contrário, rotule claramente como demonstrativos.
- EQUIPE: nunca "Profissional 1/2/3" — use especialidades ("Especialista em ${s.lexicon[0] ?? "atendimento"}") e deixe claro que é placeholder.
- PROIBIDO (só use se realmente fizer sentido para a estratégia): "bem-vindo à melhor empresa da cidade", "qualidade e excelência para você", "transformamos seus sonhos em realidade", "seu sucesso começa aqui", "qualidade que você merece", "os melhores profissionais", "soluções personalizadas", "venha conhecer nosso espaço", "entre em contato para mais informações".
- IMAGENS: ${s.imagePolicy === "minimal" ? "poucas imagens, todas com função. Copy forte > muitas imagens." : "imagem só quando informar algo que o texto não informa."}
- MOBILE: sem parágrafos longos; preserve impacto com menos palavras.
- RESULTADO ESPERADO: o site deve parecer escrito sob medida por um copywriter + estrategista para ESTE negócio e ESTE objetivo. Prefira 5 seções excelentes a 12 genéricas.`;
}
