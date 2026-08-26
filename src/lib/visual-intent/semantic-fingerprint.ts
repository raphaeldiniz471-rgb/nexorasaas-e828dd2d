/**
 * NEXORA — SEMANTIC FINGERPRINT (anti-repetição de COPY, não só de forma).
 *
 * Motivo: o fingerprint estrutural só via "forma" (opening, variantes, ordem).
 * Duas páginas podiam ter estruturas diferentes e a MESMA ideia escrita com
 * palavras trocadas. Aqui extraímos uma representação semântica normalizada:
 *
 *   topic:*    → assunto real abordado (substantivos/verbos de conteúdo)
 *   promise:*  → proposta de valor / promessa do título
 *   cta:*      → verbo de ação da conversão
 *   frame:*    → tipo de argumento (prova, processo, objeção, preço, história…)
 *   shape:*    → forma narrativa (nº de headings, nº de perguntas, densidade)
 *
 * Regras:
 *  - NUNCA hash do texto inteiro (mudança de 1 palavra escaparia da detecção).
 *  - Termos inevitáveis do nicho são neutralizados (não penalizam páginas
 *    legítimas do mesmo mercado que falam do mesmo produto).
 */

const STOPWORDS = new Set(
  ("a o e de da do das dos em no na nos nas um uma uns umas para por com sem sob sobre entre ate ao aos as os que qual quais quando onde como porque " +
    "seu sua seus suas nosso nossa nossos nossas voce voces nos eu ele ela eles elas isso isto aquilo mais menos muito pouco todo toda todos todas " +
    "ser estar ter haver fazer ir vir poder dever querer sao esta estao foi era sera tem tinha havia pode deve quer vai " +
    "the of and to in for with on at is are be this that your our you we it as by from or an a")
    .split(/\s+/)
    .filter(Boolean),
);

/** Verbos de ação usados como assinatura de CTA. */
const CTA_VERBS = [
  "agendar", "reservar", "comprar", "assinar", "contratar", "solicitar", "pedir", "falar", "conversar",
  "receber", "baixar", "testar", "experimentar", "conhecer", "descobrir", "explorar", "ver", "visitar",
  "cadastrar", "inscrever", "participar", "orcamento", "diagnostico", "demonstracao", "consulta",
];

/** Tipos de argumento reconhecidos (frame do bloco de conteúdo). */
const FRAMES: Array<[string, RegExp]> = [
  ["proof", /\b(depoiment|avaliac|reputac|caso[s]? de (uso|sucesso)|resultado[s]?|portfoli|antes e depois)\b/],
  ["process", /\b(etapa|passo|processo|como funciona|metodolog|fluxo|jornada)\b/],
  ["objection", /\b(duvida|pergunta|faq|objec|garantia|cancelar|reembols|seguranc|privacidad)\b/],
  ["price", /\b(preco|valor|plano|mensalidade|investiment|orcament|assinatura|tabela)\b/],
  ["story", /\b(histor|fundad|origem|nasceu|trajetor|manifest|proposit)\b/],
  ["people", /\b(equipe|time|profissional|especialista|socio|fundador|quem faz)\b/],
  ["catalog", /\b(catalog|produto[s]?|cardapio|menu|colecao|servico[s]?|portfolio)\b/],
  ["capability", /\b(funcionalidad|recurso[s]?|integrac|automac|modulo|ferramenta|api|dashboard)\b/],
  ["location", /\b(endereco|localizac|onde estamos|unidade|filial|mapa|bairro)\b/],
  ["schedule", /\b(horario|agenda|disponibilidad|programac|data[s]?|evento)\b/],
];

export type SemanticSignals = {
  headline: string;
  subheadline: string;
  headings: string[];
  ctas: string[];
  questions: string[];
  body: string;
};

export function normalizeText(raw: string): string {
  return String(raw ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Radical simples PT-BR: neutraliza plural e sufixos comuns para não escapar por flexão. */
export function stem(word: string): string {
  let w = word;
  w = w.replace(/(coes|çoes|oes|aes|ais|eis|ois|uis|ns)$/u, "ao");
  w = w.replace(/s$/u, "");
  w = w.replace(/(mente|ndo|ada|ado|agem|ismo|ista|vel|dade|cao|sao)$/u, "");
  return w.length >= 3 ? w : word;
}

function contentWords(text: string, exclude: Set<string>): string[] {
  return normalizeText(text)
    .split(" ")
    .filter((w) => w.length > 3 && !STOPWORDS.has(w) && !/^\d+$/.test(w))
    .map(stem)
    .filter((w) => w.length > 2 && !exclude.has(w));
}

/** Termos inevitáveis do nicho — presentes em qualquer página legítima do mercado. */
export function nicheStopSet(...sources: Array<string | undefined | null>): Set<string> {
  const out = new Set<string>();
  for (const s of sources) {
    if (!s) continue;
    for (const w of normalizeText(s).split(" ")) {
      if (w.length > 2) out.add(stem(w));
    }
  }
  return out;
}

function topN(words: string[], n: number): string[] {
  const freq = new Map<string, number>();
  for (const w of words) freq.set(w, (freq.get(w) ?? 0) + 1);
  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, n)
    .map(([w]) => w);
}

function bucket(n: number, steps: number[]): string {
  for (const s of steps) if (n <= s) return `<=${s}`;
  return `>${steps[steps.length - 1]}`;
}

/**
 * Converte sinais de copy em tokens semânticos normalizados.
 * `nicheTerms` neutraliza vocabulário obrigatório do mercado.
 */
export function computeSemanticTokens(signals: Partial<SemanticSignals>, nicheTerms?: Set<string>): string[] {
  const excl = nicheTerms ?? new Set<string>();
  const tokens: string[] = [];

  const promise = contentWords(`${signals.headline ?? ""} ${signals.subheadline ?? ""}`, excl);
  for (const w of topN(promise, 6)) tokens.push(`promise:${w}`);

  const headingText = (signals.headings ?? []).join(" ");
  for (const w of topN(contentWords(headingText, excl), 8)) tokens.push(`topic:${w}`);

  const bodyWords = contentWords(signals.body ?? "", excl);
  for (const w of topN(bodyWords, 12)) tokens.push(`topic:${w}`);

  const ctaText = normalizeText((signals.ctas ?? []).join(" "));
  const foundCta = CTA_VERBS.filter((v) => ctaText.includes(v));
  for (const v of foundCta.slice(0, 4)) tokens.push(`cta:${v}`);
  if (!foundCta.length && ctaText) tokens.push(`cta:${topN(contentWords(ctaText, excl), 1)[0] ?? "generic"}`);

  const allText = normalizeText(
    `${headingText} ${signals.body ?? ""} ${(signals.questions ?? []).join(" ")}`,
  );
  for (const [frame, re] of FRAMES) if (re.test(allText)) tokens.push(`frame:${frame}`);

  tokens.push(`shape:headings${bucket((signals.headings ?? []).length, [3, 6, 9, 14])}`);
  tokens.push(`shape:questions${bucket((signals.questions ?? []).length, [0, 3, 6])}`);
  tokens.push(`shape:words${bucket(bodyWords.length, [150, 400, 900, 1800])}`);

  return [...new Set(tokens)];
}

/** Extrai sinais de copy diretamente do HTML entregue. */
export function extractCopySignals(html: string): SemanticSignals {
  const s = String(html ?? "");
  const strip = (v: string) =>
    v.replace(/<[^>]+>/g, " ").replace(/&[a-z]+;/gi, " ").replace(/\s+/g, " ").trim();
  const all = (re: RegExp) => [...s.matchAll(re)].map((m) => strip(m[1] ?? ""));

  const h1 = all(/<h1[^>]*>([\s\S]*?)<\/h1>/gi);
  const headings = all(/<h[2-4][^>]*>([\s\S]*?)<\/h[2-4]>/gi).filter(Boolean);
  const paragraphs = all(/<p[^>]*>([\s\S]*?)<\/p>/gi).filter(Boolean);
  const ctas = [
    ...all(/<a[^>]*class="[^"]*(?:btn|cta)[^"]*"[^>]*>([\s\S]*?)<\/a>/gi),
    ...all(/<button[^>]*>([\s\S]*?)<\/button>/gi),
  ].filter(Boolean);
  const questions = [...headings, ...all(/<summary[^>]*>([\s\S]*?)<\/summary>/gi)].filter((t) =>
    t.includes("?"),
  );

  return {
    headline: h1[0] ?? "",
    subheadline: paragraphs[0] ?? "",
    headings,
    ctas: ctas.length ? ctas : all(/<a[^>]*>([\s\S]*?)<\/a>/gi).slice(0, 6),
    questions,
    body: paragraphs.join(" ").slice(0, 8000),
  };
}

const FAMILY_WEIGHT: Record<string, number> = {
  promise: 1.6,
  topic: 1.0,
  cta: 1.2,
  frame: 0.8,
  shape: 0.5,
};

function familyOf(token: string): string {
  return token.split(":")[0] ?? "topic";
}

/** Jaccard ponderado por família — repetição de promessa pesa mais que de forma. */
export function weightedSimilarity(a: string[], b: string[]): number {
  const A = new Set(a);
  const B = new Set(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  let union = 0;
  for (const t of new Set([...A, ...B])) {
    const w = FAMILY_WEIGHT[familyOf(t)] ?? 1;
    union += w;
    if (A.has(t) && B.has(t)) inter += w;
  }
  return union ? inter / union : 0;
}

export type FingerprintLike = { tokens: string[] };

function split(tokens: string[]) {
  const sem: string[] = [];
  const struct: string[] = [];
  for (const t of tokens ?? []) (t.startsWith("sem:") ? sem : struct).push(t.replace(/^sem:/, ""));
  return { sem, struct };
}

/**
 * Similaridade combinada: estrutura + semântica de copy.
 * Copy pesa mais — dois sites com forma parecida mas ideias distintas são OK;
 * dois sites com a MESMA ideia são repetição mesmo com forma diferente.
 */
export function combinedSimilarity(a: FingerprintLike, b: FingerprintLike): number {
  const A = split(a.tokens ?? []);
  const B = split(b.tokens ?? []);
  const structSim = weightedSimilarity(A.struct, B.struct);
  if (!A.sem.length || !B.sem.length) return structSim;
  const semSim = weightedSimilarity(A.sem, B.sem);
  if (!A.struct.length || !B.struct.length) return semSim;
  return 0.45 * structSim + 0.55 * semSim;
}

export function maxCombinedSimilarity(fp: FingerprintLike, priors: FingerprintLike[]): number {
  return (priors ?? []).reduce((m, p) => Math.max(m, combinedSimilarity(fp, p)), 0);
}

/** Prefixa tokens semânticos para conviverem com os estruturais no mesmo array. */
export function tagSemantic(tokens: string[]): string[] {
  return tokens.map((t) => `sem:${t}`);
}

/**
 * Reescreve a assinatura de um plano usando os SINAIS DE COPY do HTML entregue.
 * É esta assinatura que vai para a memória anti-repetição: assim a próxima
 * geração compara texto real com texto real, não intenção com intenção.
 */
export function withSemanticTokens<T extends { tokens: string[]; hash: string }>(
  fingerprint: T,
  html: string,
  nicheTerms?: Set<string>,
): T {
  const semantic = tagSemantic(computeSemanticTokens(extractCopySignals(html), nicheTerms));
  const structural = (fingerprint.tokens ?? []).filter((t) => !t.startsWith("sem:"));
  const tokens = [...new Set([...structural, ...semantic])];
  let h = 2166136261;
  for (const t of [...tokens].sort()) {
    for (let i = 0; i < t.length; i++) {
      h ^= t.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
  }
  return { ...fingerprint, tokens, hash: (h >>> 0).toString(36) };
}
