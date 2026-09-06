/**
 * NEXORA — COPY INTELLIGENCE ENGINE
 *
 * A copy deixa de ser preenchimento de seções e passa a ser estratégia:
 *
 *   prompt → intenção → negócio → público → objetivo → posicionamento
 *   → personalidade → conceito central → hierarquia → copy → revisão
 *   (coerência, genericidade, repetição, conversão) → aplicação no site.
 *
 * 100% determinístico (sem IA externa): o mesmo prompt gera a mesma estratégia,
 * e prompts diferentes geram comunicações diferentes.
 */

export type CopyGoal = "booking" | "sell" | "quote" | "contact" | "authority" | "brand" | "impact";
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
  positioning: string;
  tone: CopyTone;
  sophistication: "high" | "medium";
  minimal: boolean;
  impact: boolean;
};

export type CopyStrategy = {
  brief: CopyBrief;
  /** Conceito central de comunicação — costura todas as seções. */
  concept: string;
  hero: {
    eyebrow: string;
    headline: string;
    subheadline: string;
    ctaPrimary: string;
    ctaSecondary: string;
    trust: string;
  };
  ctaLabel: string;
  ctaTitle: string;
  ctaLead: string;
  intro: string;
  story: string;
  contactLead: string;
  benefits: Array<{ h: string; p: string }>;
  /** Função estratégica de cada seção (nenhuma seção existe só para preencher). */
  sectionPurpose: Record<string, string>;
  lexicon: string[];
  /** Menos imagens quando a copy é a protagonista. */
  imagePolicy: "minimal" | "balanced";
  audit: { score: number; issues: string[]; variant: number };
};

/* ------------------------------------------------------------------ */
/* 1. Interpretação da intenção                                        */
/* ------------------------------------------------------------------ */

function norm(s: string) {
  return String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

const GOAL_RX: Array<[CopyGoal, RegExp]> = [
  ["booking", /\b(agendament\w*|agendar|marcar horario|reserva\w*|marcacao|consulta\w*)\b/],
  ["sell", /\b(vender|vendas|comprar|loja|ecommerce|e-commerce|checkout|produto\w*)\b/],
  ["quote", /\b(orcament\w*|proposta\w*|cotac\w*)\b/],
  ["authority", /\b(autoridade|credibilidade|serio|profissional|institucional|confianca)\b/],
  ["impact", /\b(impacto|impactante|marcante|memoravel|wow)\b/],
  ["contact", /\b(contato|leads?|captar|whatsapp|falar com)\b/],
];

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

const AUDIENCE_RX =
  /\b(?:para|voltad[oa] (?:para|a)|publico(?:\s+alvo)?:?)\s+([a-z0-9çãõáéíóúâêô\s]{4,48})/i;

/** Lexicon por nicho (seção 17) — o vocabulário muda o universo do texto. */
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

const CTA_BY_GOAL: Record<CopyGoal, string> = {
  booking: "Agendar horário",
  sell: "Comprar agora",
  quote: "Solicitar orçamento",
  contact: "Falar com a equipe",
  authority: "Falar com um especialista",
  brand: "Conhecer a marca",
  impact: "Começar agora",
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

export function interpretCopyBrief(input: {
  prompt: string;
  brand: string;
  niche: string;
  businessType?: string;
}): CopyBrief {
  const p = norm(input.prompt);
  const niche = String(input.niche || "").toLowerCase();

  let goal: CopyGoal = "contact";
  for (const [g, rx] of GOAL_RX) if (rx.test(p)) { goal = g; break; }
  if (goal === "contact" && /barbearia|salao|clinica|petshop|pet shop/.test(p)) goal = "booking";

  let tone: CopyTone = "direto";
  for (const [t, rx] of TONE_RX) if (rx.test(p)) { tone = t; break; }

  const audienceMatch = input.prompt.match(AUDIENCE_RX);
  const audience = audienceMatch?.[1]?.trim().replace(/\s+(com|que|e)\s.*$/i, "") ?? "";

  const positioning =
    tone === "premium" ? "marca premium, exclusiva e precisa"
    : tone === "elegante" ? "marca refinada e discreta"
    : tone === "minimalista" ? "marca objetiva, direta ao essencial"
    : tone === "tecnologico" ? "marca moderna, orientada a resultado"
    : tone === "jovem" ? "marca dinâmica e próxima do público"
    : tone === "artesanal" ? "marca humana, feita com cuidado"
    : tone === "institucional" ? "marca sólida, técnica e confiável"
    : "marca consistente, clara e confiável";

  return {
    prompt: input.prompt,
    brand: input.brand,
    niche,
    businessType: input.businessType || niche,
    audience,
    goal,
    positioning,
    tone,
    sophistication: tone === "premium" || tone === "elegante" ? "high" : "medium",
    minimal: tone === "minimalista",
    impact: goal === "impact" || /impactante|marcante/.test(p),
  };
}

/* ------------------------------------------------------------------ */
/* 2. Conceito central + composição                                    */
/* ------------------------------------------------------------------ */

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h);
}

function pick<T>(arr: T[], seed: number, offset = 0): T {
  return arr[(seed + offset) % arr.length] as T;
}

function conceptFor(brief: CopyBrief, seed: number): string {
  const l = LEXICON[brief.niche] ?? [];
  const key = l[0] ?? "trabalho";
  const options =
    brief.tone === "premium" || brief.tone === "elegante"
      ? [`Seu ${key} tratado como assinatura.`, `Precisão sem pressa.`, `O detalhe é o produto.`]
      : brief.minimal
        ? [`Menos ruído. Mais ${key}.`, `O essencial, bem feito.`]
        : brief.tone === "tecnologico"
          ? [`Menos trabalho manual, mais ${l[4] ?? "resultado"}.`, `Sua operação em ordem.`]
          : brief.impact
            ? [`Você vai lembrar deste ${key}.`, `Não é mais do mesmo.`]
            : [`${cap(key)} do jeito que você espera.`, `Feito com ${l[1] ?? "cuidado"}, entregue no prazo.`];
  return pick(options, seed);
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function heroCopy(brief: CopyBrief, concept: string, seed: number, variant: number) {
  const l = LEXICON[brief.niche] ?? ["trabalho", "cuidado", "resultado"];
  const noun = NICHE_NOUN[brief.niche] ?? "próximo passo";
  const headlines =
    brief.tone === "premium" || brief.tone === "elegante"
      ? [
          `Seu estilo não precisa de explicação.`,
          `Cada detalhe recebe o tempo que ele exige.`,
          concept,
        ]
      : brief.minimal
        ? [concept, `${cap(l[0] ?? "Trabalho")}. Sem excesso.`, `O essencial, muito bem feito.`]
        : brief.tone === "tecnologico"
          ? [`Sua ${l[0] ?? "operação"} sob controle, sem planilha.`, `Automatize o que hoje consome o seu dia.`, concept]
          : brief.goal === "booking"
            ? [`Seu ${noun} começa aqui.`, `Escolha o horário. O resto é com a gente.`, concept]
            : brief.goal === "sell"
              ? [`Escolha, finalize e receba.`, `O que você procura, sem enrolação.`, concept]
              : [`${cap(l[0] ?? "Qualidade")} que aparece no resultado.`, concept, `Feito para quem já sabe o que quer.`];

  const subs = [
    `${cap(l[1] ?? "Cuidado")}, ${l[2] ?? "método"} e ${l[3] ?? "atendimento"} em cada etapa${brief.audience ? ` — para ${brief.audience}` : ""}.`,
    `${cap(l[2] ?? "Processo")} claro do primeiro contato à entrega${brief.audience ? `, pensado para ${brief.audience}` : ""}.`,
    `Você sabe o que vai receber, em quanto tempo e por quê.`,
  ];

  const ctaPrimary = CTA_BY_NICHE[brief.niche] ?? CTA_BY_GOAL[brief.goal];
  const ctaSecondary =
    brief.goal === "sell" ? "Ver catálogo" : brief.goal === "booking" ? "Ver serviços" : "Conhecer o trabalho";

  // Regra 30: o nome reforça a identidade uma vez, sem repetição artificial.
  const withBrand = (t: string) => (brief.brand ? `Na ${brief.brand}, ${t.charAt(0).toLowerCase()}${t.slice(1)}` : t);
  return {
    eyebrow: (brief.brand || brief.positioning.split(",")[0] || brief.niche).toUpperCase(),
    headline: pick(headlines, seed, variant),
    subheadline: brief.minimal ? (subs[2] as string) : withBrand(pick(subs, seed, variant)),
    ctaPrimary,
    ctaSecondary,
    trust: brief.sophistication === "high" ? "Atendimento com hora marcada e sem fila." : "Resposta no mesmo dia útil.",
  };
}

const SECTION_PURPOSE: Record<string, string> = {
  hero: "gerar impacto e apresentar o conceito central",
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

/* ------------------------------------------------------------------ */
/* 3. Revisão automática / anti-copy genérica                          */
/* ------------------------------------------------------------------ */

export const GENERIC_PATTERNS: RegExp[] = [
  /qualidade que voce merece/i,
  /excelencia em tudo/i,
  /seu sonho e nossa missao/i,
  /os melhores profissionais/i,
  /atendimento de qualidade/i,
  /solucoes personalizadas/i,
  /feito especialmente para voce/i,
  /bem-?vindo ao? (nosso|nossa)/i,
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
  const all = [s.concept, s.hero.headline, s.hero.subheadline, s.intro, s.story, s.ctaTitle, s.ctaLead, s.contactLead];
  for (const t of all) if (isGenericCopy(t)) issues.push(`copy genérica: "${t}"`);
  if (!s.hero.headline || s.hero.headline.length < 8) issues.push("headline fraca");
  if (s.hero.headline.length > 90) issues.push("headline longa demais para mobile");
  if (s.hero.subheadline.length > 190) issues.push("subheadline longa demais para mobile");
  if (norm(s.hero.headline) === norm(s.hero.subheadline)) issues.push("repetição hero");
  if (!s.hero.ctaPrimary || /clique aqui/i.test(s.hero.ctaPrimary)) issues.push("CTA sem ação específica");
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
  const noun = NICHE_NOUN[brief.niche] ?? "próximo passo";

  const intro = brief.minimal
    ? `${concept} É esse princípio que define cada ${l[0] ?? "entrega"} aqui.`
    : `${concept} Na prática: leitura do que você precisa, ${l[1] ?? "cuidado"} na execução e ${l[2] ?? "acabamento"} conferido antes de entregar.`;

  const story = `${brief.brand} nasceu de uma decisão simples: tratar ${l[0] ?? "o trabalho"} com ${l[1] ?? "cuidado"} e tempo real, em vez de repetir o improviso do mercado.`;

  const benefits = [
    { h: `${cap(l[1] ?? "Cuidado")} em cada etapa`, p: `Nada é feito no automático: cada ${l[0] ?? "entrega"} passa por conferência antes de sair daqui.` },
    { h: "Você sabe o que esperar", p: `Combinado antes, executado como combinado — sem surpresa no ${l[3] ?? "atendimento"}.` },
    { h: brief.sophistication === "high" ? "Tempo dedicado" : "Prazo respeitado", p: brief.sophistication === "high" ? "Agenda controlada para que ninguém seja atendido com pressa." : "Agenda organizada para entregar no prazo combinado." },
  ];

  const ctaTitle =
    brief.goal === "booking" ? `Seu ${noun} começa aqui.`
    : brief.goal === "sell" ? "Escolha o seu e finalize em minutos."
    : brief.goal === "quote" ? "Receba uma proposta com escopo e prazo."
    : "Vamos falar sobre o que você precisa.";

  return {
    brief,
    concept,
    hero,
    ctaLabel: hero.ctaPrimary,
    ctaTitle,
    ctaLead: `${cap(l[2] ?? "Processo")} claro, resposta rápida e um caminho direto para ${brief.goal === "sell" ? "concluir a compra" : "o próximo passo"}.`,
    intro,
    story,
    contactLead: brief.goal === "booking" ? "Escolha o melhor horário e fale com a equipe." : "Conte o seu objetivo — respondemos com um caminho claro.",
    benefits,
    sectionPurpose: SECTION_PURPOSE,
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

export function copyStrategyDirective(s: CopyStrategy): string {
  return `

ESTRATÉGIA DE COPY (obrigatória — a copy é parte da estratégia, não preenchimento):
- CONCEITO CENTRAL: "${s.concept}". Todas as seções devem conversar com ele.
- NOME DO NEGÓCIO (soberano, escrever exatamente assim em header, hero, footer, títulos, SEO e páginas internas): ${s.brief.brand}. Nunca substituir por nome genérico, abreviação ou variação.
- NEGÓCIO: ${s.brief.businessType || s.brief.niche} · POSICIONAMENTO: ${s.brief.positioning} · OBJETIVO: ${s.brief.goal}${s.brief.audience ? ` · PÚBLICO: ${s.brief.audience}` : ""}.
- HERO: headline "${s.hero.headline}", subheadline "${s.hero.subheadline}", CTA principal "${s.hero.ctaPrimary}", CTA secundário "${s.hero.ctaSecondary}".
- CTA final: "${s.ctaTitle}" com botão "${s.ctaLabel}". Nunca use "Clique aqui".
- VOCABULÁRIO DO NICHO: ${s.lexicon.join(", ")}.
- CADA SEÇÃO TEM FUNÇÃO: ${Object.entries(s.sectionPurpose).map(([k, v]) => `${k}=${v}`).join("; ")}. Não crie seção para preencher espaço.
- SERVIÇOS: descrição explica o valor real do serviço (o que é feito, para quem, o que muda). Nada de "serviço de alta qualidade".
- DEPOIMENTOS: só use depoimentos reais informados pelo usuário; caso contrário, rotule claramente como demonstrativos.
- EQUIPE: nunca "Profissional 1/2/3" — use especialidades ("Especialista em ${s.lexicon[0] ?? "atendimento"}") e deixe claro que é placeholder.
- PROIBIDO (copy genérica): "qualidade que você merece", "excelência em tudo que fazemos", "os melhores profissionais", "atendimento de qualidade", "soluções personalizadas", "venha conhecer nosso espaço", "entre em contato para mais informações".
- IMAGENS: ${s.imagePolicy === "minimal" ? "poucas imagens, todas com função. Copy forte > muitas imagens." : "imagem só quando informar algo que o texto não informa."}
- MOBILE: sem parágrafos longos; preserve impacto com menos palavras.
- Prefira 5 seções excelentes a 12 genéricas.`;
}
