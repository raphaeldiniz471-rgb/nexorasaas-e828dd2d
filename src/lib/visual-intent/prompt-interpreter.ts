/**
 * NEXORA — PROMPT INTERPRETER (semântico, determinístico).
 *
 * Transforma texto livre em INTENÇÃO estruturada. Não usa nicho como template:
 * o nicho é apenas mais uma variável. Cada leitura carrega evidência (trecho real
 * do prompt) — sem evidência, a decisão não existe.
 */
import type {
  ColorMode,
  ConversionStrategy,
  DensityLevel,
  Evidence,
  MotionLevel,
  NavigationStrategy,
  OpeningKind,
  PositioningLevel,
  PromptInterpretation,
  UserConstraint,
} from "./types";
import {
  extractEntities,
  extractStructureIntent,
  negativeText,
  positiveText,
  segmentPrompt,
} from "./semantic-extraction";
import { extractVisualConstraints, type VisualConstraints } from "./visual-constraints";

/** Seção canônica → feature equivalente no FEATURE_LEX. */
const SECTION_TO_FEATURE: Record<string, string> = {
  social_proof: "depoimentos",
  faq: "faq",
  pricing: "precos",
  gallery: "galeria",
  team: "equipe",
  location: "mapa",
  scheduling: "agendamento",
  catalog: "catalogo",
  contact: "formulario",
  blog: "blog",
};

const norm = (s: string) =>
  (s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** Extrai a frase que contém o termo (evidência real, nunca inventada). */
function sentenceWith(prompt: string, term: string): string {
  const parts = prompt.split(/(?<=[.!?\n])\s+/);
  const t = norm(term);
  const hit = parts.find((p) => norm(p).includes(t));
  // INTEGRIDADE DO PROMPT: a evidência nunca é cortada.
  return (hit ?? prompt).trim();
}

type Lexicon = Record<string, string[]>;

const STYLE_LEX: Lexicon = {
  minimalista: ["minimalista", "minimalist", "clean", "limpo", "enxuto", "sem poluicao"],
  editorial: ["editorial", "revista", "magazine", "tipografico", "typographic"],
  futurista: ["futurista", "futuristic", "sci-fi", "tecnologico", "tech", "neon", "cyber"],
  cinematografico: ["cinematografico", "cinematic", "cinema", "filmico"],
  brutalista: ["brutalista", "brutalist", "raw", "cru"],
  luxuoso: ["luxuoso", "luxo", "luxury", "sofisticado", "elegante", "premium", "exclusivo"],
  organico: ["organico", "natural", "artesanal", "handmade", "rustico", "botanico"],
  divertido: ["divertido", "playful", "colorido", "vibrante", "alegre", "jovem"],
  corporativo: ["corporativo", "corporate", "institucional", "serio", "formal"],
  retro: ["retro", "vintage", "anos 80", "anos 90", "nostalgico"],
  imersivo: ["imersivo", "immersive", "experiencia sensorial", "3d", "parallax"],
  artistico: ["artistico", "autoral", "galeria", "curadoria", "expositivo"],
};

const EMOTION_LEX: Lexicon = {
  confianca: ["confianca", "seguranca", "credibilidade", "solido"],
  desejo: ["desejo", "desejavel", "irresistivel", "encantar"],
  calma: ["calma", "tranquilo", "sereno", "leve", "respiro"],
  energia: ["energia", "energetico", "impacto", "potente", "forte"],
  urgencia: ["urgencia", "agora", "imediato", "escassez", "ultimas vagas"],
  aspiracao: ["aspiracional", "status", "prestigio", "topo"],
  acolhimento: ["acolhedor", "humano", "proximo", "familiar", "afetivo"],
};

const ATMOSPHERE_LEX: Lexicon = {
  escuro: ["escuro", "dark", "noturno", "preto", "black"],
  claro: ["claro", "light", "branco", "white", "arejado"],
  quente: ["quente", "warm", "aconchegante", "terroso"],
  frio: ["frio", "cool", "gelado", "azulado"],
  denso: ["denso", "intenso", "carregado"],
  amplo: ["amplo", "espacoso", "respiro", "whitespace", "espaco em branco"],
};

const COLOR_WORDS: Record<string, string> = {
  preto: "#0B0B0C",
  black: "#0B0B0C",
  branco: "#FFFFFF",
  white: "#FFFFFF",
  azul: "#1D4ED8",
  blue: "#1D4ED8",
  verde: "#0F9D58",
  green: "#0F9D58",
  vermelho: "#DC2626",
  red: "#DC2626",
  laranja: "#EA580C",
  orange: "#EA580C",
  amarelo: "#F5B301",
  yellow: "#F5B301",
  roxo: "#7C3AED",
  purple: "#7C3AED",
  rosa: "#DB2777",
  pink: "#DB2777",
  dourado: "#C9A227",
  gold: "#C9A227",
  bege: "#E8DCC8",
  marrom: "#6B4A2F",
  cinza: "#6B7280",
  turquesa: "#0EA5A5",
  bordo: "#7B1E2B",
};

const FEATURE_LEX: Lexicon = {
  agendamento: ["agendamento", "agendar", "booking", "marcar horario", "consulta"],
  reserva: ["reserva", "reservar", "mesa", "hospedagem"],
  catalogo: ["catalogo", "produtos", "loja", "menu", "cardapio"],
  checkout: ["checkout", "comprar", "pagamento", "carrinho", "assinar"],
  galeria: ["galeria", "portfolio", "fotos", "trabalhos", "projetos"],
  formulario: ["formulario", "form", "contato", "orcamento", "cotacao"],
  whatsapp: ["whatsapp", "wpp", "zap"],
  blog: ["blog", "artigos", "conteudo", "noticias"],
  depoimentos: ["depoimento", "testemunho", "review", "avaliacao", "prova social"],
  precos: ["preco", "precos", "planos", "pricing", "tabela de valores"],
  faq: ["faq", "duvidas", "perguntas frequentes"],
  equipe: ["equipe", "time", "profissionais", "sobre nos", "quem somos"],
  mapa: ["mapa", "localizacao", "endereco", "onde estamos"],
  video: ["video", "youtube", "reels", "demo em video"],
  dashboard: ["dashboard", "painel", "metricas"],
  login: ["login", "area do cliente", "cadastro", "conta"],
};

const INTERACTION_LEX: Lexicon = {
  hover: ["hover", "passar o mouse"],
  scrollReveal: ["scroll", "aparecer ao rolar", "reveal", "fade"],
  parallax: ["parallax", "profundidade"],
  carousel: ["carrossel", "carousel", "slider"],
  accordion: ["acordeao", "accordion", "expandir"],
  tabs: ["abas", "tabs"],
  modal: ["modal", "popup", "lightbox"],
  sticky: ["fixo", "sticky", "grudado"],
  cursor: ["cursor customizado", "cursor"],
  filtro: ["filtro", "filtrar", "busca"],
};

const OPENING_LEX: Array<[OpeningKind, string[]]> = [
  ["gallery", ["comece com fotos", "abra com galeria", "galeria no topo", "mosaico de fotos"]],
  ["statement", ["frase de impacto", "manifesto curto", "so uma frase", "abra com uma frase"]],
  ["manifesto", ["manifesto", "posicionamento no topo"]],
  ["product", ["produto no topo", "destaque o produto", "mostre o produto primeiro"]],
  ["demo", ["demo", "demonstracao", "veja funcionando", "print do sistema", "screenshot do app"]],
  ["editorial", ["capa de revista", "editorial no topo", "abertura editorial"]],
  ["interface", ["interface do sistema", "mockup do painel", "tela do app"]],
  ["immersive", ["video de fundo", "imersivo no topo", "tela cheia", "fullscreen"]],
  ["navigation", ["comece pelo menu", "navegacao no topo como destaque", "indice"]],
  ["commercial", ["oferta no topo", "promocao no topo", "preco no topo"]],
];

function matchLex(text: string, lex: Lexicon): string[] {
  const out: string[] = [];
  for (const [key, terms] of Object.entries(lex)) {
    if (terms.some((t) => text.includes(t))) out.push(key);
  }
  return out;
}

function firstTerm(text: string, terms: string[]): string | null {
  return terms.find((t) => text.includes(t)) ?? null;
}

function extractConstraints(prompt: string, t: string): UserConstraint[] {
  const out: UserConstraint[] = [];
  const forbid = (target: string, terms: string[]) => {
    const hit = firstTerm(t, terms);
    if (hit) out.push({ kind: "forbid", target, quote: sentenceWith(prompt, hit) });
  };
  const require = (target: string, terms: string[]) => {
    const hit = firstTerm(t, terms);
    if (hit) out.push({ kind: "require", target, quote: sentenceWith(prompt, hit) });
  };

  forbid("cards", ["sem cards", "sem cartoes", "nao use cards", "no cards", "sem caixinhas"]);
  forbid("animation", ["sem animacao", "sem animacoes", "nada de animacao", "no animation"]);
  forbid("stock-photos", ["sem fotos de banco", "sem stock", "nao use fotos genericas"]);
  forbid("gradient", ["sem gradiente", "sem degrade", "no gradient"]);
  forbid("dark", ["nao quero escuro", "sem fundo escuro", "nada de dark"]);
  forbid("images", ["sem imagens", "sem fotos", "nada de imagem"]);
  forbid("pricing", ["sem preco", "nao mostrar preco", "sem tabela de precos"]);
  forbid("scroll", ["sem rolagem", "tudo em uma tela", "sem scroll"]);
  require("light", ["fundo branco", "fundo claro", "background branco"]);
  require("dark", ["fundo preto", "fundo escuro", "dark mode", "modo escuro"]);
  require("fullscreen", ["tela cheia", "fullscreen", "100vh"]);
  require("single-page", ["uma unica pagina", "one page", "pagina unica"]);
  require("typography-first", ["so tipografia", "foco na tipografia", "tipografia gigante"]);
  return out;
}

function detectPositioning(t: string): PositioningLevel {
  if (/(luxo|luxury|altissimo padrao|exclusivo|high end|joalheria)/.test(t)) return "luxury";
  if (/(premium|sofisticado|elegante|refinado|alto padrao)/.test(t)) return "premium";
  if (/(popular|barato|acessivel|low cost|economico)/.test(t)) return "accessible";
  if (/(institucional|governo|ong|prefeitura|universidade|corporativo)/.test(t)) return "institutional";
  if (/(loja|servico|clinica|escritorio|profissional)/.test(t)) return "mainstream";
  return "unknown";
}

function detectMotion(t: string, constraints: UserConstraint[], vc?: VisualConstraints): MotionLevel {
  if (vc?.motion.forbidden.includes("motion")) return "none";
  if (constraints.some((c) => c.kind === "forbid" && c.target === "animation")) return "none";
  if (vc?.motion.required.includes("cinematic-motion")) return "cinematic";
  if (vc?.motion.required.includes("strong-motion")) return "expressive";
  if (vc?.motion.required.includes("calm-motion")) return "subtle";
  if (/(cinematografico|cinematic|imersivo|parallax|video de fundo)/.test(t)) return "cinematic";
  if (/(animacao|animado|motion|transicoes|dinamico|interativo)/.test(t)) return "expressive";
  if (/(sobrio|discreto|sutil|minimalista|clean)/.test(t)) return "subtle";
  return "subtle";
}

function detectDensity(t: string, volume: "sparse" | "balanced" | "rich", vc?: VisualConstraints): DensityLevel {
  if (vc?.density.required.includes("dense") || vc?.composition.required.includes("dense-grid")) return "high";
  if (vc?.composition.forbidden.includes("extreme-whitespace") || vc?.density.forbidden.includes("airy")) return "medium";
  if (vc?.composition.required.includes("extreme-whitespace") || vc?.density.required.includes("airy")) return "ultra-low";
  if (/(muito espaco|bastante espaco|espaco negativo|respiro|whitespace|arejado|so o essencial|super clean)/.test(t)) return "ultra-low";
  if (/(minimalista|clean|simples|enxuto)/.test(t)) return "low";
  if (/(completo|detalhado|muita informacao|tudo explicado|denso)/.test(t)) return "high";
  return volume === "rich" ? "high" : volume === "sparse" ? "low" : "medium";
}

function detectNavigation(t: string, constraints: UserConstraint[]): NavigationStrategy {
  if (/(sem menu|sem navegacao)/.test(t)) return "none";
  if (constraints.some((c) => c.kind === "require" && c.target === "single-page")) return "minimal";
  if (/(varias paginas|multipagina|paginas separadas|menu completo|submenu)/.test(t)) return "sectioned";
  if (/(menu simples|menu minimo|so o logo)/.test(t)) return "minimal";
  return "standard";
}

function detectConversion(t: string): ConversionStrategy {
  if (/(agendar|agendamento|marcar horario|consulta)/.test(t)) return "booking";
  if (/(reserva|reservar|mesa)/.test(t)) return "reservation";
  if (/(comprar|compra|checkout|loja|vender produto)/.test(t)) return "purchase";
  if (/(assinar|assinatura|trial|criar conta|cadastro)/.test(t)) return "signup";
  if (/(orcamento|cotacao|lead|captura)/.test(t)) return "lead";
  if (/(whatsapp|contato|falar com|atendimento)/.test(t)) return "contact";
  return "discovery";
}

function extractHexes(prompt: string): string[] {
  return (prompt.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []).map((h) => h.toUpperCase());
}

function extractReferences(prompt: string, t: string): PromptInterpretation["references"] {
  const refs: PromptInterpretation["references"] = [];
  const brandRe =
    /(apple|stripe|linear|notion|airbnb|nike|tesla|spotify|netflix|figma|vercel|shopify|zara|dior|chanel|starbucks|uber|revolut|nubank|ifood)/g;
  const found = new Set(t.match(brandRe) ?? []);
  for (const b of found) refs.push({ kind: "brand", value: b });
  for (const url of prompt.match(/https?:\/\/[^\s"')]+/g) ?? []) refs.push({ kind: "site", value: url });
  if (/(igual ao site|parecido com o site|inspirado no site|estilo do site)/.test(t))
    refs.push({ kind: "aesthetic", value: "referência de site citada pelo usuário" });
  if (/(imagem de referencia|essa imagem|foto de referencia|anexo)/.test(t))
    refs.push({ kind: "image", value: "referência visual anexada" });
  return refs;
}

function shortValue(prompt: string, res: RegExpMatchArray | null): string {
  return (res?.[1] ?? "").trim().replace(/[.,;].*$/, "").slice(0, 90);
}

export function interpretPrompt(rawPrompt: string, context?: string): PromptInterpretation {
  const prompt = (rawPrompt ?? "").trim();
  const full = `${prompt}\n${context ?? ""}`;
  const t = norm(full);
  const evidence: Evidence[] = [];
  const ev = (field: string, term: string) => {
    if (!term) return;
    evidence.push({ field, quote: sentenceWith(prompt || full, term) });
  };

  const visualConstraints = extractVisualConstraints(prompt || full);
  const constraints = extractConstraints(prompt || full, t);
  const styles = matchLex(t, STYLE_LEX);
  const emotions = matchLex(t, EMOTION_LEX);
  const atmosphere = matchLex(t, ATMOSPHERE_LEX);
  const segments = segmentPrompt(prompt || full);
  const posT = `${positiveText(segments)} ${norm(context ?? "")}`;
  const negT = negativeText(segments);
  const entities = extractEntities(prompt || full, segments);
  const structure = extractStructureIntent(segments);
  const forbiddenFeatures = new Set(
    structure.negativeSections.map((k) => SECTION_TO_FEATURE[k]).filter(Boolean) as string[],
  );
  const explicitFeatures = structure.explicitSectionRequests
    .map((k) => SECTION_TO_FEATURE[k])
    .filter(Boolean) as string[];
  const features = [
    ...new Set([...matchLex(posT, FEATURE_LEX).filter((f) => !forbiddenFeatures.has(f)), ...explicitFeatures]),
  ];
  const interactions = matchLex(posT, INTERACTION_LEX);
  const structureHints = structure.positiveStructureHints.slice();

  for (const s of styles) ev("styles", firstTerm(t, STYLE_LEX[s]) ?? s);
  for (const e of emotions) ev("emotions", firstTerm(t, EMOTION_LEX[e]) ?? e);
  for (const f of features) ev("features", firstTerm(t, FEATURE_LEX[f]) ?? f);

  const hexes = extractHexes(prompt || full);
  const colorWords = Object.keys(COLOR_WORDS).filter((w) => new RegExp(`\\b${w}\\b`).test(t));
  const requested = [...hexes, ...colorWords.map((w) => COLOR_WORDS[w])].filter(
    (c, i, a) => a.indexOf(c) === i,
  );
  for (const w of colorWords) ev("colors.requested", w);
  for (const h of hexes) ev("colors.requested", h);

  void negT;
  const forcedDark = constraints.some((c) => c.kind === "require" && c.target === "dark");
  const forcedLight =
    constraints.some((c) => c.kind === "require" && c.target === "light") ||
    constraints.some((c) => c.kind === "forbid" && c.target === "dark");
  const explicitBackground: ColorMode | null = forcedDark ? "dark" : forcedLight ? "light" : null;
  const mode: ColorMode =
    explicitBackground ?? (atmosphere.includes("escuro") ? "dark" : atmosphere.includes("claro") ? "light" : "auto");

  const richByRequest = structure.explicitSectionRequests.length >= 5 || (structure.requestedSectionCount ?? 0) >= 6;
  const volume: PromptInterpretation["contentVolume"] = richByRequest
    ? "rich"
    : /(muito conteudo|completo|detalhado|varias secoes|bastante informacao)/.test(t)
    ? "rich"
    : /(pouco conteudo|curto|direto|so o essencial|uma tela)/.test(t)
      ? "sparse"
      : "balanced";

  const openingHint =
    OPENING_LEX.find(([, terms]) => terms.some((x) => posT.includes(x)))?.[0] ??
    (styles.includes("artistico") || features.includes("galeria") ? null : null);
  if (openingHint) ev("openingHint", OPENING_LEX.find(([k]) => k === openingHint)![1].find((x) => posT.includes(x))!);

  const positioning = detectPositioning(t);
  const motion = detectMotion(posT, constraints, visualConstraints);
  const density = detectDensity(posT, volume, visualConstraints);
  const navigation = detectNavigation(t, constraints);
  const strategy = ((): ConversionStrategy => {
    const g = entities.goal.primary;
    if (g === "scheduling") return "booking";
    if (g === "reservation" || g === "purchase" || g === "signup" || g === "lead" || g === "contact")
      return g as ConversionStrategy;
    return detectConversion(posT);
  })();
  const references = extractReferences(prompt || full, t);

  const typographyRequested =
    shortValue(prompt, full.match(/fonte\s+([A-Za-z0-9 ]{3,30})/i)) ||
    shortValue(prompt, full.match(/tipografia\s+([A-Za-z0-9 ]{3,30})/i)) ||
    null;
  const typographyFeel: PromptInterpretation["typography"]["feel"] = visualConstraints.typography.forbidden.includes("serif")
    ? visualConstraints.typography.required.includes("geometric") || styles.includes("futurista") || styles.includes("brutalista")
      ? "technical"
      : "geometric"
    : visualConstraints.typography.required.includes("serif") || visualConstraints.typography.required.includes("editorial")
    ? "editorial"
    : styles.includes("editorial")
    ? "editorial"
    : styles.includes("futurista") || styles.includes("brutalista")
      ? "technical"
    : styles.includes("organico") || styles.includes("acolhimento")
      ? "humanist"
      : deriveFeelFromContext(t, positioning);


  const imageryForbidden = constraints.some((c) => c.kind === "forbid" && c.target === "images");
  const imagery = {
    requested:
      !imageryForbidden &&
      (features.includes("galeria") ||
        /(foto|fotos|imagem|imagens|banner|visual forte)/.test(t) ||
        ["cinematografico", "imersivo", "artistico", "organico"].some((s) => styles.includes(s))),
    treatment: [
      /(preto e branco|monocromatico|black and white)/.test(t) ? "monocromático" : "",
      /(quente|terroso|analogico)/.test(t) ? "grão quente" : "",
      /(alto contraste|dramatico)/.test(t) ? "alto contraste" : "",
      /(clean|claro|suave)/.test(t) ? "luz natural" : "",
    ].filter(Boolean),
    subjects: [
      /(pessoas|equipe|cliente|atendimento)/.test(t) ? "pessoas reais" : "",
      /(produto|embalagem|peca)/.test(t) ? "produto" : "",
      /(ambiente|espaco|loja|salao|escritorio)/.test(t) ? "ambiente" : "",
      /(comida|prato|drink)/.test(t) ? "gastronomia" : "",
    ].filter(Boolean),
  };

  const goal = entities.goal.label;
  const audience = entities.audience;
  const business = entities.business;
  if (business) ev("business", business);
  if (entities.goal.quote) ev("goal", entities.goal.quote.slice(0, 60));
  for (const k of structure.explicitSectionRequests) ev("explicitSectionRequests", k);

  const cues =
    styles.length +
    emotions.length +
    atmosphere.length +
    features.length +
    interactions.length +
    requested.length +
    references.length +
    constraints.length +
    (openingHint ? 1 : 0);
  const words = (prompt.match(/\S+/g) ?? []).length;
  const specificity = Math.max(0, Math.min(1, cues / 12 * 0.7 + Math.min(words, 120) / 120 * 0.3));

  const sophistication =
    positioning === "luxury" ? 5 : positioning === "premium" ? 4 : positioning === "institutional" ? 3 : styles.includes("divertido") ? 3 : 3;

  const priorities = [
    ...structure.explicitSectionRequests,
    ...constraints.filter((c) => c.kind === "require").map((c) => c.target),
    ...features.slice(0, 4),
  ];

  return {
    sourcePrompt: prompt,
    business,
    niche: business || audience || "",
    goal,
    audience,
    positioning,
    personality: [...new Set([...styles, ...emotions])].slice(0, 8),
    emotions,
    atmosphere,
    styles,
    references,
    contentVolume: volume,
    density,
    sophistication,
    colors: { requested, mode, explicitBackground },
    typography: { requested: typographyRequested, feel: typographyFeel },
    imagery,
    motion,
    interactions,
    navigation,
    structureHints,
    positiveStructureHints: structure.positiveStructureHints,
    negativeStructureHints: structure.negativeStructureHints,
    explicitSectionRequests: structure.explicitSectionRequests,
    requestedSectionCount: structure.requestedSectionCount,
    goalIntent: entities.goal,
    openingHint,
    cta: {
      label: shortValue(prompt, full.match(/bot(?:ao|ão)\s+(?:escrito\s+)?["“]?([^".\n]{2,30})/i)) || null,
      strategy,
    },
    features,
    priorities: [...new Set(priorities)],
    constraints,
    visualConstraints,
    device: /(mobile first|foco em celular|mobile)/.test(t)
      ? "mobile-first"
      : /(desktop first|foco em desktop)/.test(t)
        ? "desktop-first"
        : "responsive",
    specificity,
    evidence,
  };
}

/**
 * TIPOGRAFIA CONTEXTUAL — quando o prompt não declara estilo, a família não pode
 * cair sempre em "geometric" (isso fazia todos os sites nascerem com a mesma cara).
 * O feel passa a nascer do vocabulário real do prompt + posicionamento + hash do texto.
 */
function deriveFeelFromContext(
  text: string,
  positioning: PositioningLevel,
): "editorial" | "geometric" | "humanist" | "technical" {
  const has = (re: RegExp) => re.test(text);
  if (has(/(barbearia|barbeiro|barber|alfaiat|joalher|vinho|vinhos|bistr|gastronom|restaurante|chef|hotel|boutique|arquitet|advocac|advogad|imobili|luxo|premium|atelier|spa|est[eé]tica|casament)/))
    return "editorial";
  if (has(/(saas|software|tecnolog|app|aplicativo|api|dev|startup|cripto|dados|dashboard|automa[cç]|ia\b|intelig[eê]ncia artificial|cyber|seguran[cç]a digital)/))
    return "technical";
  if (has(/(pet|petshop|infantil|crian[cç]a|escola|creche|cl[ií]nica|sa[uú]de|psic|terapia|yoga|nutri|padaria|caf[eé]|ong|comunidade|fam[ií]lia|acolh)/))
    return "humanist";
  if (positioning === "luxury" || positioning === "premium") return "editorial";
  if (positioning === "institutional") return "humanist";
  const pool = ["geometric", "editorial", "humanist", "technical"] as const;
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return pool[h % pool.length];
}
