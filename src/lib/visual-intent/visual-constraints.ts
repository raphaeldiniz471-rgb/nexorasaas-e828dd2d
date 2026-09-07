/**
 * NEXORA — VISUAL CONSTRAINTS LAYER (V4).
 *
 * A intenção visual do usuário precisa sobreviver SEM PERDA do prompt até o
 * DOM/CSS final. Esta camada transforma linguagem natural (pt/en/es) em
 * RESTRIÇÕES ESTRUTURADAS e rastreáveis:
 *
 *   "no serif"            → typography.forbidden = ["serif"]
 *   "dense grid"          → composition.required = ["dense-grid"]
 *   "sin animaciones"     → motion.forbidden = ["motion"]
 *
 * Nunca é apenas "ausência de sinal": proibição é uma REGRA NEGATIVA explícita
 * que o resolver de tokens é obrigado a respeitar.
 */

export type ConstraintDimension =
  | "typography"
  | "shape"
  | "composition"
  | "motion"
  | "density"
  | "imagery"
  | "color"
  | "shadow"
  | "container";

export type ConstraintPolarity = "required" | "forbidden" | "preferred";

export type ConstraintToken = {
  dimension: ConstraintDimension;
  /** valor semântico normalizado (serif, pill, dense-grid, strong-motion, ...) */
  value: string;
  polarity: ConstraintPolarity;
  /** trecho real do prompt que sustenta a restrição */
  quote: string;
  matched: string;
};

export type DimensionRule = { required: string[]; forbidden: string[]; preferred: string[] };

export type VisualConstraints = {
  version: "NEXORA_VISUAL_CONSTRAINTS_V1";
  tokens: ConstraintToken[];
  typography: DimensionRule;
  shape: DimensionRule;
  composition: DimensionRule;
  motion: DimensionRule;
  density: DimensionRule;
  imagery: DimensionRule;
  color: DimensionRule;
  /** V6 — estratégia de sombra (none/subtle/soft/elevated/dramatic). */
  shadow: DimensionRule;
  /** V6 — estratégia de container (full-bleed/boxed). */
  container: DimensionRule;
  /** hash determinístico das restrições (entra no fingerprint final) */
  fingerprint: string;
};

const norm = (s: string) =>
  (s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** Marcadores de NEGAÇÃO em português, inglês e espanhol. */
const NEGATIONS = [
  "sem",
  "nao",
  "nada de",
  "evite",
  "evitar",
  "proibido",
  "nunca",
  "zero",
  "no",
  "not",
  "never",
  "without",
  "avoid",
  "do not use",
  "dont use",
  "don t use",
  "no use",
  "sin",
  "sin usar",
  "evita",
  "prohibido",
  "ningun",
  "ninguna",
  "free of",
  "livre de",
];

/** Marcadores de EXIGÊNCIA explícita. */
const REQUIREMENTS = [
  "obrigatorio",
  "obrigatoriamente",
  "precisa ser",
  "tem que ser",
  "deve ser",
  "quero",
  "use",
  "usar",
  "com",
  "must",
  "must be",
  "required",
  "need",
  "needs",
  "should be",
  "i want",
  "make it",
  "debe",
  "debe ser",
  "necesito",
  "quiero",
  "usa",
  "con",
];

type Vocabulary = Array<{
  dimension: ConstraintDimension;
  value: string;
  terms: string[];
  /** quando o termo aparece sem negação e sem exigência explícita */
  neutral: ConstraintPolarity;
}>;

/**
 * Vocabulário semântico multilíngue. Cada entrada é um CONCEITO visual, não uma
 * palavra: o mesmo conceito pode ser dito de várias formas em 3 idiomas.
 */
const VOCAB: Vocabulary = [
  // ── TIPOGRAFIA ────────────────────────────────────────────────────────
  {
    dimension: "typography",
    value: "serif",
    terms: ["serif", "serifada", "serifa", "fonte classica", "tipografia classica", "tipografia editorial serifada"],
    neutral: "preferred",
  },
  {
    dimension: "typography",
    value: "geometric",
    terms: [
      "geometric typography",
      "tipografia geometrica",
      "tipografia geométrica",
      "geometric type",
      "tipografia moderna",
      "grotesk",
      "tipografia geometrica pesada",
      "tipografia gigante",
      "huge typography",
      "tipografia enorme",
      "tipografia grande",
      "tipografia dominante",
      "tipografia protagonista",
    ],
    neutral: "required",
  },
  { dimension: "typography", value: "mono", terms: ["monospace", "mono", "fonte de codigo", "tipografia mono"], neutral: "preferred" },
  {
    dimension: "typography",
    value: "sans",
    terms: ["sans serif", "sans-serif", "sem serifa", "sin serifa", "fonte sem serifa"],
    neutral: "required",
  },
  // ── FORMA ─────────────────────────────────────────────────────────────
  {
    dimension: "shape",
    value: "rounded",
    terms: [
      "rounded cards",
      "cards arredondados",
      "cantos arredondados",
      "bordas arredondadas",
      "soft rounded cards",
      "tarjetas redondeadas",
      "esquinas redondeadas",
      "cards suaves",
      "soft cards",
      "rounded",
      "arredondado",
      "redondeado",
    ],
    neutral: "preferred",
  },
  {
    dimension: "shape",
    value: "pill",
    terms: ["pill", "pills", "pildoras", "botao pilula", "botoes pilula", "pildora", "capsula", "fully rounded buttons"],
    neutral: "preferred",
  },
  {
    dimension: "shape",
    value: "sharp",
    terms: [
      "sharp",
      "rectangular",
      "retangular",
      "cantos retos",
      "sem arredondamento",
      "quadrado",
      "angular",
      "esquinas rectas",
      "sharp rectangular components",
      "componentes retangulares",
      "square",
      "cantos vivos",
      "sin bordes redondeados",
      "sem bordas arredondadas",
      "bordas retas",
    ],
    neutral: "required",
  },
  {
    dimension: "shape",
    value: "soft-shadow",
    terms: ["soft shadows", "sombras suaves", "sombra suave", "sombras difusas", "drop shadow"],
    neutral: "preferred",
  },
  // ── COMPOSIÇÃO ────────────────────────────────────────────────────────
  {
    dimension: "composition",
    value: "dense-grid",
    terms: [
      "dense grid",
      "grid denso",
      "grade densa",
      "dense asymmetric grid",
      "cuadricula densa",
      "rejilla densa",
      "grid compacto",
      "layout denso",
      "muita informacao por tela",
    ],
    neutral: "required",
  },
  {
    dimension: "composition",
    value: "asymmetric",
    terms: ["asymmetric", "assimetrico", "assimetrica", "asimetrico", "composicao assimetrica", "asymmetry"],
    neutral: "required",
  },
  {
    dimension: "composition",
    value: "centered",
    terms: ["centered", "centralizado", "centralizada", "centrado", "hero centralizado", "centered hero", "tudo centralizado"],
    neutral: "preferred",
  },
  {
    dimension: "composition",
    value: "editorial",
    terms: ["editorial", "revista", "magazine", "capa de revista", "editorial layout"],
    neutral: "preferred",
  },
  {
    dimension: "composition",
    value: "extreme-whitespace",
    terms: [
      "extreme whitespace",
      "excessive whitespace",
      "muito espaco em branco",
      "espaco em branco extremo",
      "muito respiro",
      "mucho espacio en blanco",
      "espaco negativo",
    ],
    neutral: "required",
  },
  // ── MOTION ────────────────────────────────────────────────────────────
  {
    dimension: "motion",
    value: "strong-motion",
    terms: [
      "strong motion",
      "movimento forte",
      "animacao forte",
      "animacoes fortes",
      "motion forte",
      "muita animacao",
      "movimiento fuerte",
      "animaciones fuertes",
      "dynamic motion",
      "motion dinamico",
    ],
    neutral: "required",
  },
  {
    dimension: "motion",
    value: "cinematic-motion",
    terms: ["cinematic motion", "movimento cinematografico", "transicoes longas", "movimiento cinematografico"],
    neutral: "required",
  },
  {
    dimension: "motion",
    value: "calm-motion",
    terms: ["calm motion", "movimento calmo", "motion sutil", "animacao sutil", "subtle motion", "movimiento suave"],
    neutral: "required",
  },
  {
    dimension: "motion",
    value: "motion",
    terms: [
      "animation",
      "animations",
      "animacao",
      "animacoes",
      "movimento",
      "motion",
      "transicoes",
      "animaciones",
      "movimiento",
    ],
    neutral: "preferred",
  },
  // ── DENSIDADE ─────────────────────────────────────────────────────────
  {
    dimension: "density",
    value: "dense",
    terms: ["denso", "densa", "dense", "compacto", "compact", "muita informacao", "denso de conteudo", "denso visual"],
    neutral: "required",
  },
  {
    dimension: "density",
    value: "airy",
    terms: ["arejado", "respiro", "airy", "spacious", "espacoso", "amplio", "whitespace"],
    neutral: "required",
  },
  // ── IMAGERY ───────────────────────────────────────────────────────────
  {
    dimension: "imagery",
    value: "full-bleed",
    terms: ["full bleed", "full-bleed", "imagem sangrada", "imagem em tela cheia", "imagens de borda a borda", "a sangre"],
    neutral: "required",
  },
  {
    dimension: "imagery",
    value: "card-image",
    terms: ["imagem em card", "foto em card", "card image", "imagenes en tarjetas"],
    neutral: "preferred",
  },
  {
    dimension: "imagery",
    value: "images",
    terms: ["imagens", "fotos", "imagenes", "images", "photos", "fotografia"],
    neutral: "preferred",
  },
  // ── COR ───────────────────────────────────────────────────────────────
  {
    dimension: "color",
    value: "gradient",
    terms: ["gradient", "gradients", "gradiente", "degrade", "degradado"],
    neutral: "preferred",
  },
  { dimension: "color", value: "dark", terms: ["dark mode", "fundo escuro", "modo escuro", "fondo oscuro"], neutral: "required" },
  // ── SOMBRA (V6) ───────────────────────────────────────────────────────
  {
    dimension: "shadow",
    value: "shadow",
    terms: ["shadow", "shadows", "box shadow", "sombra", "sombras", "sombreado", "elevacao", "elevation"],
    neutral: "preferred",
  },
  {
    dimension: "shadow",
    value: "dramatic-shadow",
    terms: ["dramatic shadows", "sombras dramaticas", "sombra dramatica", "sombras marcadas", "sombras fuertes", "elevacao forte"],
    neutral: "required",
  },
  // ── CONTAINER (V6) ────────────────────────────────────────────────────
  {
    dimension: "container",
    value: "full-bleed",
    terms: [
      "full bleed",
      "full-bleed",
      "edge to edge",
      "edge-to-edge",
      "borda a borda",
      "de borda a borda",
      "sem margens",
      "sem margem lateral",
      "sin margenes",
      "sangrado",
      "tela cheia",
      "largura total",
      "ancho completo",
    ],
    neutral: "required",
  },
  {
    dimension: "container",
    value: "boxed",
    terms: ["boxed", "container estreito", "coluna estreita", "com margens largas", "contenedor estrecho"],
    neutral: "preferred",
  },
  // ── GRID (V6) ─────────────────────────────────────────────────────────
  {
    dimension: "composition",
    value: "editorial-grid",
    terms: ["editorial grid", "grid editorial", "grade editorial", "modular grid", "grid modular", "rejilla editorial"],
    neutral: "required",
  },
  { dimension: "color", value: "light", terms: ["fundo claro", "fundo branco", "light mode", "fondo claro"], neutral: "required" },
];

function sentenceWith(prompt: string, term: string): string {
  const parts = prompt.split(/(?<=[.!?\n;•\-])\s+/);
  const t = norm(term);
  const hit = parts.find((p) => norm(p).includes(t));
  // INTEGRIDADE DO PROMPT: a evidência nunca é cortada.
  return (hit ?? prompt).trim();
}

/**
 * Analisa a JANELA SEMÂNTICA que antecede o termo para decidir a polaridade.
 * Não é regex superficial: a decisão depende do operador linguístico mais
 * próximo (negação ou exigência) dentro da mesma cláusula.
 */
function polarityFor(text: string, index: number, neutral: ConstraintPolarity): ConstraintPolarity {
  const start = Math.max(0, index - 42);
  const raw = text.slice(start, index);
  // A cláusula termina em pontuação forte: "prefiro serif. no cards" não nega serif.
  // vírgula encerra a cláusula: "sem gradiente, tipografia serifada" são dois pedidos.
  const clause = raw.split(/[.;!?\n,]/).pop() ?? raw;

  let negIdx = -1;
  for (const n of NEGATIONS) {
    const i = clause.lastIndexOf(` ${n} `);
    const head = clause.trimStart().startsWith(`${n} `) ? 0 : -1;
    const found = Math.max(i, head === 0 ? 0 : -1);
    if (found > negIdx) negIdx = found;
  }
  let reqIdx = -1;
  for (const r of REQUIREMENTS) {
    const i = clause.lastIndexOf(` ${r} `);
    if (i > reqIdx) reqIdx = i;
  }
  if (negIdx >= 0 && negIdx >= reqIdx) return "forbidden";
  if (reqIdx >= 0) return "required";
  return neutral;
}

function emptyRule(): DimensionRule {
  return { required: [], forbidden: [], preferred: [] };
}

function hash(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

export function extractVisualConstraints(rawPrompt: string): VisualConstraints {
  const prompt = (rawPrompt ?? "").trim();
  const t = ` ${norm(prompt).replace(/[\n\r]+/g, " ")} `;
  const tokens: ConstraintToken[] = [];
  const seen = new Set<string>();

  for (const entry of VOCAB) {
    // termos mais longos primeiro: "sans serif" vence "serif".
    const terms = [...entry.terms].sort((a, b) => b.length - a.length);
    for (const term of terms) {
      const idx = t.indexOf(` ${norm(term)}`);
      const idx2 = idx >= 0 ? idx + 1 : t.indexOf(norm(term));
      if (idx2 < 0) continue;
      const polarity = polarityFor(t, idx2, entry.neutral);
      const key = `${entry.dimension}:${entry.value}:${polarity}`;
      if (seen.has(key)) break;
      seen.add(key);
      tokens.push({
        dimension: entry.dimension,
        value: entry.value,
        polarity,
        quote: sentenceWith(prompt, term),
        matched: term,
      });
      break;
    }
  }

  // "sem serifa" / "sans serif" implica proibição explícita de serif.
  if (tokens.some((c) => c.dimension === "typography" && c.value === "sans" && c.polarity !== "forbidden")) {
    const src = tokens.find((c) => c.value === "sans")!;
    if (!tokens.some((c) => c.value === "serif" && c.polarity === "forbidden"))
      tokens.push({ dimension: "typography", value: "serif", polarity: "forbidden", quote: src.quote, matched: src.matched });
  }
  // "rounded cards" proibidos implicam raio pill proibido.
  if (tokens.some((c) => c.value === "rounded" && c.polarity === "forbidden")) {
    const src = tokens.find((c) => c.value === "rounded")!;
    if (!tokens.some((c) => c.value === "pill" && c.polarity === "forbidden"))
      tokens.push({ dimension: "shape", value: "pill", polarity: "forbidden", quote: src.quote, matched: src.matched });
  }
  // Motion proibido cancela intensidade de motion.
  if (tokens.some((c) => c.dimension === "motion" && c.value === "motion" && c.polarity === "forbidden")) {
    for (const c of tokens) if (c.dimension === "motion" && c.value !== "motion") c.polarity = "forbidden";
  }
  // Densidade alta exigida contradiz whitespace extremo: a exigência vence.
  if (tokens.some((c) => c.value === "dense" && c.polarity === "required") ||
      tokens.some((c) => c.value === "dense-grid" && c.polarity === "required")) {
    if (!tokens.some((c) => c.value === "extreme-whitespace" && c.polarity === "required")) {
      const src = tokens.find((c) => c.value === "dense" || c.value === "dense-grid")!;
      if (!tokens.some((c) => c.value === "extreme-whitespace" && c.polarity === "forbidden"))
        tokens.push({ dimension: "composition", value: "extreme-whitespace", polarity: "forbidden", quote: src.quote, matched: src.matched });
    }
  }

  // V6 — "sharp/retangular" exigido proíbe rounded e pill explicitamente.
  if (tokens.some((c) => c.value === "sharp" && c.polarity === "required")) {
    const src = tokens.find((c) => c.value === "sharp")!;
    for (const v of ["rounded", "pill"]) {
      const existing = tokens.find((c) => c.value === v);
      if (existing) existing.polarity = "forbidden";
      else tokens.push({ dimension: "shape", value: v, polarity: "forbidden", quote: src.quote, matched: src.matched });
    }
  }
  // V6 — sombra proibida cancela qualquer intensidade de sombra.
  if (tokens.some((c) => c.dimension === "shadow" && c.value === "shadow" && c.polarity === "forbidden")) {
    for (const c of tokens) if (c.dimension === "shadow") c.polarity = "forbidden";
  }
  // V6 — full-bleed no container implica imagem sangrada.
  if (tokens.some((c) => c.dimension === "container" && c.value === "full-bleed" && c.polarity === "required")) {
    const src = tokens.find((c) => c.value === "full-bleed")!;
    if (!tokens.some((c) => c.dimension === "imagery" && c.value === "full-bleed"))
      tokens.push({ dimension: "imagery", value: "full-bleed", polarity: "required", quote: src.quote, matched: src.matched });
  }
  // V6 — imagem full-bleed pedida implica container sangrado.
  if (tokens.some((c) => c.dimension === "imagery" && c.value === "full-bleed" && c.polarity === "required")) {
    const src = tokens.find((c) => c.dimension === "imagery" && c.value === "full-bleed")!;
    if (!tokens.some((c) => c.dimension === "container" && c.value === "full-bleed"))
      tokens.push({ dimension: "container", value: "full-bleed", polarity: "required", quote: src.quote, matched: src.matched });
  }

  const out: VisualConstraints = {
    version: "NEXORA_VISUAL_CONSTRAINTS_V1",
    tokens,
    typography: emptyRule(),
    shape: emptyRule(),
    composition: emptyRule(),
    motion: emptyRule(),
    density: emptyRule(),
    imagery: emptyRule(),
    color: emptyRule(),
    shadow: emptyRule(),
    container: emptyRule(),
    fingerprint: "",
  };
  for (const c of tokens) {
    const rule = out[c.dimension];
    const bucket = c.polarity === "forbidden" ? rule.forbidden : c.polarity === "required" ? rule.required : rule.preferred;
    if (!bucket.includes(c.value)) bucket.push(c.value);
  }
  out.fingerprint = `vc_${hash(
    tokens
      .map((c) => `${c.dimension}.${c.value}.${c.polarity}`)
      .sort()
      .join("|"),
  )}`;
  return out;
}

export function isForbidden(c: VisualConstraints | undefined, dimension: ConstraintDimension, value: string): boolean {
  return !!c?.[dimension].forbidden.includes(value);
}

export function isRequired(c: VisualConstraints | undefined, dimension: ConstraintDimension, value: string): boolean {
  return !!c?.[dimension].required.includes(value);
}

export function constraintQuote(c: VisualConstraints | undefined, value: string): string | undefined {
  return c?.tokens.find((x) => x.value === value)?.quote;
}

export const EMPTY_VISUAL_CONSTRAINTS: VisualConstraints = extractVisualConstraints("");
