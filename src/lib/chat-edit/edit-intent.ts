/**
 * NEXORA V7 — CHAT EDIT INTENT CLASSIFIER.
 *
 * Toda mensagem do Chat Edit é classificada ANTES de qualquer aplicação:
 *
 *   CONTENT_ONLY    → texto/dado. NUNCA toca tokens nem plano.
 *   VISUAL_LOCAL    → mudança pontual, aplicada por token/variante existente.
 *   VISUAL_GLOBAL   → nova direção visual → nova versão do CanonicalVisualPlan.
 *   STRUCTURAL      → seções/ordem/páginas → Architecture Director.
 *
 * Determinístico (zero IA, zero aleatoriedade): a mesma frase sempre produz
 * a mesma classificação.
 */

export type EditIntentType = "CONTENT_ONLY" | "VISUAL_LOCAL" | "VISUAL_GLOBAL" | "STRUCTURAL";

/** Dimensões visuais que o Chat Edit pode alterar — sempre via plano/tokens. */
export type VisualDimension =
  | "radius"
  | "shadow"
  | "typography"
  | "typeScale"
  | "motion"
  | "spacing"
  | "alignment"
  | "density"
  | "color"
  | "imagery"
  | "composition"
  | "container";

export type EditIntent = {
  type: EditIntentType;
  dimensions: VisualDimension[];
  /** trechos do prompt que sustentam a classificação (rastreabilidade) */
  signals: string[];
  /** true quando o pedido afeta o site inteiro (recalcular direção) */
  global: boolean;
};

const deburr = (s: string): string =>
  (s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

type Rule = { dimension: VisualDimension; re: RegExp };

/** pt/en/es — o classificador nunca depende de acentuação. */
const DIMENSION_RULES: Rule[] = [
  { dimension: "radius", re: /\b(arredond\w*|border[- ]?radius|cantos?|rounded|redondead\w*|quadrad\w*|sharp|reto)\b/ },
  { dimension: "shadow", re: /\b(sombra|sombras|shadow|shadows|elevacao|elevation|sombreado)\b/ },
  { dimension: "typography", re: /\b(fonte|fontes|tipografia|typography|font|tipografia|serif|sans|letra|tipo de letra|typeface)\b/ },
  { dimension: "typeScale", re: /\b(tamanho da (fonte|letra)|font[- ]?size|maior|menor|aument\w+|diminu\w+|reduz\w+|bigger|smaller)\b/ },
  { dimension: "motion", re: /\b(anima\w*|animation|motion|transicao|transition|movimento)\b/ },
  { dimension: "spacing", re: /\b(espac\w*|respiro|padding|margin|margem|spacing|compact\w*|denso|densa|airy|espacioso)\b/ },
  { dimension: "alignment", re: /\b(alinh\w*|centraliz\w*|align|centered|centrado|a esquerda|a direita|left|right)\b/ },
  { dimension: "density", re: /\b(dens\w*|compact\w*|clean|limpo|respirad\w*|whitespace)\b/ },
  { dimension: "color", re: /\b(cor|cores|color|colour|colores|paleta|palette|fundo|background)\b/ },
  { dimension: "imagery", re: /\b(imagem|imagens|foto|fotos|image|images|banner|galeria|ilustra\w*)\b/ },
  { dimension: "composition", re: /\b(composicao|layout|grid|colunas|columns|assimetric\w*|asymmetric|editorial|hero)\b/ },
  { dimension: "container", re: /\b(largura|container|full[- ]?bleed|borda a borda|edge to edge|width)\b/ },
];

const STRUCTURAL_RE =
  /\b(adicion\w+|acrescent\w+|inclu\w+|insir\w+|remov\w+|delet\w+|apag\w+|exclu\w+|mov\w+|reorden\w+|ordem|nova pagina|nova secao|outra secao|add (a )?section|remove (a )?section|new page)\b/;

const SECTION_NOUN_RE = /\b(secao|secoes|section|sections|bloco|blocos|pagina|paginas|page|pages)\b/;

/** Pedidos que redefinem a direção visual do site inteiro. */
const GLOBAL_RE =
  /\b(todo o site|site inteiro|site todo|geral|em tudo|tudo|whole site|entire site|todo el sitio|identidade visual|design do site|estetica|estilo do site|tema)\b/;

const GLOBAL_STYLE_RE =
  /\b(premium|minimalist\w*|minimalista|luxuos\w*|sofisticad\w*|agressiv\w*|aggressive|editorial|brutal\w*|corporativ\w*|moderno|modern|elegante|clean|ousad\w*|bold look|refinad\w*)\b/;

const CONTENT_RE =
  /\b(texto|textos|titulo|subtitulo|descricao|copy|palavra|frase|preco|precos|valor|ortografi\w*|escrit\w*|nome|telefone|email|endereco|horario|content|wording|spelling)\b/;

const REGENERATE_RE = /\b(regener\w+|reescrev\w+|refaz\w+|refaca|refazer|rewrite|regenerate|melhor\w+ o texto)\b/;

/** Classificação determinística da intenção da edição. */
export function classifyEditIntent(prompt: string): EditIntent {
  const flat = deburr(prompt);
  const signals: string[] = [];
  const dimensions: VisualDimension[] = [];

  for (const rule of DIMENSION_RULES) {
    const m = rule.re.exec(flat);
    if (m) {
      dimensions.push(rule.dimension);
      signals.push(`${rule.dimension}:${m[0]}`);
    }
  }

  const structural = STRUCTURAL_RE.test(flat) && SECTION_NOUN_RE.test(flat);
  if (structural) {
    signals.push("structural");
    return { type: "STRUCTURAL", dimensions, signals, global: false };
  }

  const globalStyle = GLOBAL_STYLE_RE.exec(flat);
  const globalScope = GLOBAL_RE.exec(flat);
  const contentOnly = CONTENT_RE.test(flat);

  // Regeneração puramente textual NUNCA é visual.
  if (REGENERATE_RE.test(flat) && contentOnly && dimensions.length === 0) {
    signals.push("regeneration:content");
    return { type: "CONTENT_ONLY", dimensions: [], signals, global: false };
  }

  if (globalStyle || (globalScope && dimensions.length > 0)) {
    if (globalStyle) signals.push(`global-style:${globalStyle[0]}`);
    if (globalScope) signals.push(`global-scope:${globalScope[0]}`);
    return { type: "VISUAL_GLOBAL", dimensions, signals, global: true };
  }

  // Tipografia global: trocar a fonte redefine a identidade do site.
  if (dimensions.includes("typography") && !contentOnly) {
    return { type: "VISUAL_GLOBAL", dimensions, signals, global: true };
  }

  if (dimensions.length > 0) {
    return { type: "VISUAL_LOCAL", dimensions, signals, global: false };
  }

  return { type: "CONTENT_ONLY", dimensions: [], signals: signals.length ? signals : ["content"], global: false };
}

/** true quando a edição pode alterar aparência (exige plano canônico). */
export function isVisualIntent(intent: EditIntent): boolean {
  return intent.type === "VISUAL_LOCAL" || intent.type === "VISUAL_GLOBAL";
}
