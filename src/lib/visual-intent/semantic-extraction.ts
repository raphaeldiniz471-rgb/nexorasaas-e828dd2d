/**
 * NEXORA — SEMANTIC EXTRACTION (contextual, orientada à evidência).
 *
 * Substitui a extração por "primeiro match global" por:
 *   candidate extraction → contextual scoring → semantic classification → field.
 *
 * Também separa MENÇÃO de PEDIDO: uma seção citada dentro de uma frase negativa
 * ("não use a estrutura tradicional: ... FAQ ...") NUNCA vira pedido positivo.
 */

export type Polarity = "positive" | "negative";

export type PromptSegment = {
  text: string;
  norm: string;
  polarity: Polarity;
  isHeading: boolean;
  isList: boolean;
  hasRequestVerb: boolean;
};

export type GoalIntent = {
  /** scheduling | reservation | purchase | lead | contact | signup | discovery */
  primary: string;
  label: string;
  channel: string | null;
  quote: string;
};

export type SemanticEntities = {
  business: string;
  niche: string;
  audience: string;
  goal: GoalIntent;
};

export type StructureIntent = {
  explicitSectionRequests: string[];
  positiveStructureHints: string[];
  negativeStructureHints: string[];
  negativeSections: string[];
  requestedSectionCount: number | null;
};

export const norm = (s: string) =>
  (s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const NEGATION_PATTERNS = [
  "nao use",
  "nao usar",
  "nao utilize",
  "nao utilizar",
  "nao faca",
  "nao fazer",
  "nao crie",
  "nao criar",
  "nao inclua",
  "nao incluir",
  "nao coloque",
  "nao adicione",
  "nao quero",
  "nao queremos",
  "nao deve",
  "nao devera",
  "nao precisa",
  "nao siga",
  "nao seguir",
  "nao reutilize",
  "nao copie",
  "nao repita",
  "nao obrigatoriamente",
  "nao trate",
  "nao apresente",
  "nao entregue",
  "nao gere",
  "nada de",
  "sem ",
  "evite",
  "evitar",
  "ao inves de",
  "em vez de",
  "do not",
  "don't",
  "dont use",
  "avoid",
  "without",
  "no need for",
  "no usar",
  "no uses",
  "evita",
  "evite usar",
];

const REQUEST_VERBS = [
  "inclua",
  "incluir",
  "crie",
  "criar",
  "cria",
  "adicione",
  "adicionar",
  "coloque",
  "mostre",
  "mostrar",
  "apresente",
  "apresentar",
  "exiba",
  "quero",
  "queremos",
  "preciso",
  "gostaria",
  "deve ter",
  "deve conter",
  "tenha",
  "com uma secao",
  "uma secao de",
  "faca",
  "monte",
  "destaque",
  "liste",
  "include",
  "add",
  "create",
  "show",
  "i want",
  "incluye",
  "crea",
];

/** Vocabulário de seções (chave canônica → termos). */
export const SECTION_LEX: Record<string, string[]> = {
  services: ["servicos", "serviço", "servico", "services", "servicios", "o que oferecemos", "nossos servicos"],
  experience: ["experiencia", "ambiente", "atmosfera do", "experience", "vivencia", "como e o atendimento"],
  gallery: ["galeria", "gallery", "portfolio", "galeria de fotos", "mosaico de fotos", "trabalhos", "cortes"],
  team: ["barbeiros", "equipe", "time", "profissionais", "nossa equipe", "team", "staff", "quem faz"],
  social_proof: [
    "prova social",
    "depoimento",
    "depoimentos",
    "testemunho",
    "avaliacoes",
    "avaliacao de clientes",
    "testimonials",
    "reviews",
  ],
  location: ["localizacao", "endereco", "mapa", "onde estamos", "como chegar", "location", "ubicacion"],
  faq: ["faq", "duvidas", "perguntas frequentes", "duvidas frequentes"],
  pricing: ["precos", "preco", "planos", "tabela de valores", "pricing", "valores"],
  scheduling: ["agendamento", "agendar", "marcar horario", "booking", "reserva", "reservar"],
  catalog: ["catalogo", "cardapio", "menu", "produtos", "loja"],
  blog: ["blog", "artigos", "noticias", "conteudos publicados"],
  contact: ["contato", "formulario", "fale conosco", "entre em contato", "contact"],
  about: ["sobre nos", "quem somos", "historia", "nossa historia", "about"],
  benefits: ["beneficios", "vantagens", "benefits"],
  problem: ["problema", "dor do cliente", "problem"],
  solution: ["solucao", "solution"],
  hero: ["hero", "abertura", "banner principal"],
  cta: ["cta", "chamada para acao", "call to action"],
};

const CANONICAL_FLOW = ["hero", "problem", "solution", "benefits", "social_proof", "faq", "cta"];

const GOAL_LEX: Array<[string, string[]]> = [
  ["scheduling", ["agendar", "agendamento", "marcar horario", "marcar hora", "booking", "agenda"]],
  ["reservation", ["reserva", "reservar", "mesa", "hospedagem"]],
  ["purchase", ["vender", "venda", "comprar", "compra", "checkout", "pedido", "pedidos"]],
  ["signup", ["cadastro", "criar conta", "assinatura", "assinar", "trial", "signup"]],
  ["lead", ["lead", "leads", "orcamento", "cotacao", "captar", "captura de contatos", "gerar contatos"]],
  ["contact", ["contato", "falar com", "atendimento", "mensagem"]],
];

const CHANNEL_LEX: Array<[string, string[]]> = [
  ["whatsapp", ["whatsapp", "wpp", "zap"]],
  ["instagram", ["instagram", "direct"]],
  ["telefone", ["telefone", "ligacao", "ligar"]],
  ["email", ["email", "e-mail"]],
  ["formulario", ["formulario", "form"]],
  ["presencial", ["presencial", "na loja", "no salao"]],
];

const GOAL_CUES = [
  "foco em",
  "foco:",
  "objetivo",
  "finalidade",
  "meta",
  "com o intuito",
  "para que",
  "incentivar",
  "levar o usuario",
  "levar o visitante",
  "direcionar",
  "converter",
  "aumentar",
  "gerar",
  "conseguir",
  "captar",
  "receber",
  "goal",
  "focus on",
];

function isHeadingLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  if (trimmed.length > 90) return false;
  if (/[.;!?]$/.test(trimmed)) return false;
  const letters = trimmed.replace(/[^A-Za-zÀ-ÿ]/g, "");
  const upperRatio = letters ? letters.split("").filter((c) => c === c.toUpperCase()).length / letters.length : 0;
  if (upperRatio > 0.7 && letters.length > 3) return true;
  if (/^(#{1,6}\s|\d+[.)]\s*[A-ZÀ-Ý])/.test(trimmed)) return true;
  if (/^prompt\s*[—\-:]/i.test(trimmed)) return true;
  return false;
}

function detectPolarity(n: string): Polarity {
  return NEGATION_PATTERNS.some((p) => n.includes(p)) ? "negative" : "positive";
}

/** Segmenta o prompt preservando linhas/listas e propagando negação para listas após ":". */
export function segmentPrompt(prompt: string): PromptSegment[] {
  const out: PromptSegment[] = [];
  const lines = (prompt ?? "").split(/\n/);
  let inheritedNegative = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      inheritedNegative = false;
      continue;
    }
    const heading = isHeadingLine(line);
    const isList = /^[-*•–]\s+|^\d+[.)]\s+/.test(line);
    const pieces = line.split(/(?<=[.!?])\s+/).filter(Boolean);

    for (const piece of pieces) {
      // Polaridade é de CLÁUSULA: "sem cards, com agendamento" tem duas intenções.
      const clauses = piece.split(/[;,]+/).map((c) => c.trim()).filter(Boolean);
      let sentenceRequestVerb = false;
      for (const clause of clauses) {
        const n = norm(clause);
        const own = detectPolarity(n);
        const polarity: Polarity = own === "negative" || inheritedNegative ? "negative" : "positive";
        sentenceRequestVerb = sentenceRequestVerb || REQUEST_VERBS.some((v) => n.includes(v));
        out.push({
          text: clause,
          norm: n,
          polarity,
          isHeading: heading,
          isList,
          hasRequestVerb: polarity === "positive" && sentenceRequestVerb,
        });
      }
      const trimmedPiece = piece.trim();
      const pieceNegative = detectPolarity(norm(trimmedPiece)) === "negative";
      if (pieceNegative && /[:—-]\s*$/.test(trimmedPiece)) inheritedNegative = true;
      else if (!pieceNegative && /[.!?]$/.test(trimmedPiece)) inheritedNegative = false;
    }
  }
  return out;
}

export const positiveText = (segments: PromptSegment[]) =>
  segments.filter((s) => s.polarity === "positive").map((s) => s.norm).join(" \n ");

export const negativeText = (segments: PromptSegment[]) =>
  segments.filter((s) => s.polarity === "negative").map((s) => s.norm).join(" \n ");

function cleanValue(v: string): string {
  return v
    .trim()
    .replace(/^(uma|um|a|o|meu|minha|de|do|da)\s+/i, "")
    .replace(/[.,;:!?].*$/, "")
    .replace(/\s{2,}/g, " ")
    .slice(0, 80)
    .trim();
}

type Candidate = { value: string; score: number; quote: string };

function best(cands: Candidate[]): Candidate | null {
  if (!cands.length) return null;
  return [...cands].sort((a, b) => b.score - a.score)[0];
}

const BUSINESS_PATTERNS: Array<[RegExp, number]> = [
  [/\b(?:site|website|landing(?:\s*page)?|pagina|página|sistema|app|aplicativo|projeto|loja)\s+(?:completo\s+|profissional\s+|premium\s+)*(?:para|de|do|da)\s+(?:uma?\s+)?([a-zà-ÿ0-9 ]{3,50})/i, 90],
  [/\b(?:minha|meu|nossa|nosso)\s+([a-zà-ÿ0-9 ]{3,40})/i, 70],
  [/\bpara\s+(?:uma?\s+)?([a-zà-ÿ0-9 ]{3,40})\s+(?:moderna|premium|profissional|local|nova)/i, 85],
];

/** Extrai negócio/nicho, público e objetivo com pontuação contextual. */
export function extractEntities(prompt: string, segments: PromptSegment[]): SemanticEntities {
  const bizCands: Candidate[] = [];
  const audCands: Candidate[] = [];
  const goalCands: Array<Candidate & { primary: string }> = [];

  for (const seg of segments) {
    if (seg.polarity === "negative") continue;

    // ---- business / niche
    for (const [re, base] of BUSINESS_PATTERNS) {
      const m = seg.text.match(re);
      if (m?.[1]) {
        const value = cleanValue(m[1]);
        if (value.length >= 3)
          bizCands.push({ value, score: base + (seg.isHeading ? -10 : 10) + (seg.isList ? -5 : 0), quote: seg.text });
      }
    }

    // ---- audience (somente quando explicitamente marcado como público)
    const audMatch = seg.text.match(
      /\b(?:publico(?:-alvo)?|público(?:-alvo)?|clientes?|audiencia|audiência|voltado para|destinado a)\s*(?:e|é|:|sao|são)?\s*([a-zà-ÿ0-9 ,]{4,60})/i,
    );
    if (audMatch?.[1]) {
      const value = cleanValue(audMatch[1]);
      if (value.length >= 4) audCands.push({ value, score: seg.isHeading ? 40 : 80, quote: seg.text });
    }

    // ---- goal: nunca vem de heading; exige pista de objetivo ou verbo de ação
    if (seg.isHeading) continue;
    const hasCue = GOAL_CUES.some((c) => seg.norm.includes(c));
    for (const [primary, terms] of GOAL_LEX) {
      const hit = terms.find((term) => seg.norm.includes(term));
      if (!hit) continue;
      const score = (hasCue ? 90 : 55) + (seg.hasRequestVerb ? 5 : 0);
      goalCands.push({ value: hit, score, quote: seg.text, primary });
    }
  }

  const biz = best(bizCands);
  const aud = best(audCands);
  const goalPick = goalCands.length ? [...goalCands].sort((a, b) => b.score - a.score)[0] : null;

  let channel: string | null = null;
  const goalScope = goalPick ? goalPick.quote : positiveText(segments);
  const scopeNorm = norm(goalScope);
  for (const [name, terms] of CHANNEL_LEX) {
    if (terms.some((term) => scopeNorm.includes(term))) {
      channel = name;
      break;
    }
  }
  if (!channel) {
    const all = positiveText(segments);
    for (const [name, terms] of CHANNEL_LEX) {
      if (terms.some((term) => all.includes(term))) {
        channel = name;
        break;
      }
    }
  }

  const business = biz?.value ?? "";
  return {
    business,
    niche: business,
    audience: aud?.value ?? "",
    goal: {
      primary: goalPick?.primary ?? "discovery",
      label: goalPick ? `${goalPick.value}${channel ? ` via ${channel}` : ""}` : "conversão do público-alvo",
      channel,
      quote: goalPick?.quote ?? "",
    },
  };
}

/** Separa pedidos explícitos, hints positivos e restrições negativas de estrutura. */
export function extractStructureIntent(segments: PromptSegment[]): StructureIntent {
  const explicit = new Set<string>();
  const positive = new Set<string>();
  const negativeSections = new Set<string>();
  const negativeHints = new Set<string>();

  for (const seg of segments) {
    const mentioned: string[] = [];
    for (const [key, terms] of Object.entries(SECTION_LEX)) {
      if (terms.some((term) => seg.norm.includes(term))) mentioned.push(key);
    }
    if (!mentioned.length) {
      if (seg.polarity === "negative" && /cards?\s+genericos|cards genericos|generic cards/.test(seg.norm))
        negativeHints.add("generic-card-layout");
      continue;
    }

    if (seg.polarity === "negative") {
      for (const key of mentioned) {
        negativeSections.add(key);
        negativeHints.add(`${key}-as-mandatory-section`);
      }
      const canonicalHits = mentioned.filter((k) => CANONICAL_FLOW.includes(k)).length;
      if (canonicalHits >= 3 || /estrutura (tradicional|padrao|canonica|classica)/.test(seg.norm)) {
        negativeHints.add("canonical-hero-problem-solution-flow");
        negativeHints.add("repetitive-section-sequence");
      }
      if (/cards?\s+genericos|generic cards/.test(seg.norm)) negativeHints.add("generic-card-layout");
      continue;
    }

    for (const key of mentioned) {
      positive.add(key);
      if (seg.hasRequestVerb || seg.isList) explicit.add(key);
    }
  }

  // Um pedido positivo explícito prevalece sobre mera menção dentro de frase negativa.
  for (const key of explicit) negativeSections.delete(key);

  const joined = segments.map((s) => s.norm).join(" ");
  const countMatch = joined.match(/(?:crie|criar|gere|gerar|com|pelo menos|no minimo|minimo de|at least)\s+(\d{1,2})\s*(?:secoes|secao|blocos|sections|bloques)/);
  const requestedSectionCount = countMatch ? Number(countMatch[1]) : null;

  return {
    explicitSectionRequests: [...explicit],
    positiveStructureHints: [...positive].filter((k) => !negativeSections.has(k)),
    negativeStructureHints: [...negativeHints],
    negativeSections: [...negativeSections],
    requestedSectionCount: requestedSectionCount && requestedSectionCount > 0 ? requestedSectionCount : null,
  };
}
