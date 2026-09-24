/**
 * SOURCE OF TRUTH — o prompt do usuário como CONTRATO IMUTÁVEL.
 *
 * Hierarquia obrigatória (nível inferior nunca sobrescreve superior):
 *  1. userPrompt explícito
 *  2. dados explícitos extraídos do userPrompt
 *  3. decisões estruturais necessárias
 *  4. defaults do sistema
 *  5. presets de nicho
 *  6. conteúdo generativo
 *
 * THE USER PROMPT IS THE CONTRACT.
 */
import { extractRequirements, type UserRequirements } from "./requirements";
import { parsePromptSections } from "./facts-rich";

export type ValueSource = "user" | "inferred" | "default";

export type SotConflict = {
  field: string;
  userValue: string;
  systemValue: string;
  resolution: "USER_WINS";
};

export type ExplicitDesign = {
  /** cor de fundo pedida (hex normalizado) */
  background?: string;
  /** cor de títulos pedida */
  heading?: string;
  /** cor de texto pedida */
  text?: string;
  /** cor de botão/destaque pedida */
  button?: string;
  fontDisplay?: string;
  fontBody?: string;
};

export type SourceOfTruth = {
  version: "NGE_SOT_V1";
  /** texto original, literal, nunca resumido */
  userPrompt: string;
  requirements: UserRequirements;
  explicitRequirements: {
    businessName?: string;
    sections: string[];
    titles: string[];
    subtitles: string[];
    ctas: string[];
    colors: string[];
    fonts: string[];
    styles: string[];
    features: string[];
    businessFacts: string[];
    contactInfo: string[];
    urls: string[];
    whatsappNumbers: string[];
    images: string[];
    goals: string[];
    restrictions: string[];
    structuredBlocks: import("./types").PromptSectionFact[];
  };
  design: ExplicitDesign;
  inferredRequirements: Record<string, string>;
  conflicts: SotConflict[];
};

const NAMED_COLORS: Array<[RegExp, string]> = [
  [/\bpreto|black\b/i, "#000000"],
  [/\bbranco|white\b/i, "#ffffff"],
  [/\bdourad|gold(?:en)?\b/i, "#d4af37"],
  [/\bpratead|prata|silver\b/i, "#c0c0c0"],
  [/\bvermelh|red\b/i, "#e11d1d"],
  [/\blaranja|orange\b/i, "#f97316"],
  [/\bamarel|yellow\b/i, "#facc15"],
  [/\bverde|green\b/i, "#16a34a"],
  [/\bciano|turquesa|teal\b/i, "#0ea5a4"],
  [/\bazul|blue\b/i, "#2563eb"],
  [/\broxo|violeta|purple|lil[áa]s\b/i, "#7c3aed"],
  [/\brosa|pink|magenta\b/i, "#ec4899"],
  [/\bmarrom|brown\b/i, "#7c4a21"],
  [/\bbege|beige|creme\b/i, "#e8dcc8"],
  [/\bcinza|gray|grey\b/i, "#6b7280"],
];

/** Converte "preto", "#000", "#000000" em hex normalizado. */
export function colorToHex(raw: string): string | null {
  const s = raw.trim();
  const hex = s.match(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/);
  if (hex) {
    const h = hex[1]!;
    return `#${h.length === 3 ? h.split("").map((c) => c + c).join("") : h}`.toLowerCase();
  }
  const named = NAMED_COLORS.find(([rx]) => rx.test(s));
  return named ? named[1] : null;
}

function nearestNamed(s: string): string | null {
  let best: { i: number; hex: string } | null = null;
  for (const [rx, hex] of NAMED_COLORS) {
    const i = s.search(new RegExp(rx.source, rx.flags.replace("g", "")));
    if (i >= 0 && (!best || i < best.i)) best = { i, hex };
  }
  return best?.hex ?? null;
}

const ROLE_RX: Array<[keyof ExplicitDesign, RegExp]> = [
  ["background", /\b(?:fundo|background|bg|plano de fundo)\b[^.\n;]{0,40}/gi],
  ["heading", /\b(?:t[íi]tulos?|headings?|h1)\b[^.\n;]{0,40}/gi],
  ["text", /\b(?:textos?|par[áa]grafos?|corpo do texto)\b[^.\n;]{0,40}/gi],
  ["button", /\b(?:bot[õo]es?|bot[ãa]o|cta)\b[^.\n;]{0,40}/gi],
];

const FONT_RX =
  /\b(?:fonte|tipografia|font(?:-family)?)\b[^.\n;]{0,20}?\b(Inter|Poppins|Montserrat|Roboto|Playfair(?: Display)?|Lato|Open Sans|Raleway|Nunito|Oswald|Merriweather|Manrope|Sora|Outfit|DM Sans|Work Sans|Space Grotesk|Figtree|Rubik|Karla|Cormorant(?: Garamond)?|Bebas Neue|Archivo|Syne|Fraunces)\b/gi;

function parseExplicitDesign(prompt: string): ExplicitDesign {
  const out: ExplicitDesign = {};
  for (const [role, rx] of ROLE_RX) {
    for (const m of prompt.match(new RegExp(rx.source, "gi")) ?? []) {
      // Só o trecho ligado a este papel (antes de "e", "com", vírgula): evita pegar a cor de outro elemento.
      const seg = m.split(/\s(?:e|com|mas|and|with)\s|,/i)[0] ?? m;
      const hex = colorToHex(seg.match(/#[0-9a-fA-F]{3,6}\b/)?.[0] ?? "") ?? nearestNamed(seg.replace(/^[^\s]+\s*/, ""));
      if (hex && !out[role]) out[role] = hex;
    }
  }
  const fonts: string[] = [];
  for (const m of prompt.matchAll(FONT_RX)) {
    const f = m[1]!.trim();
    if (!fonts.some((x) => x.toLowerCase() === f.toLowerCase())) fonts.push(f);
  }
  if (fonts[0]) out.fontDisplay = fonts[0];
  if (fonts[1]) out.fontBody = fonts[1];
  return out;
}

const STYLE_RX =
  /\b(minimalista|moderno|cl[áa]ssico|premium|luxo|elegante|clean|ousad[oa]|retr[ôo]|futurista|escuro|dark|claro|colorido|sofisticad[oa]|industrial|org[âa]nico)\b/gi;

/** Constrói o contrato imutável a partir do texto original do usuário. */
export function buildSourceOfTruth(userPrompt: string): SourceOfTruth {
  const prompt = userPrompt ?? "";
  const req = extractRequirements(prompt);
  const design = parseExplicitDesign(prompt);

  const titles = [req.explicit.heroTitle, req.explicit.slogan].filter(Boolean) as string[];
  const subtitles = [req.explicit.heroSubtitle].filter(Boolean) as string[];
  const ctas = [req.explicit.ctaPrimary, req.explicit.ctaSecondary].filter(Boolean) as string[];
  for (const m of prompt.matchAll(
    /\b(?:bot[ãa]o|bot[õo]es|cta|chamada)(?:\s+\w+){0,2}\s*[:\-–]\s*"?([^".\n;]{2,42})"?/gi,
  )) {
    const label = m[1]!.trim();
    if (label && !ctas.some((c) => c.toLowerCase() === label.toLowerCase())) ctas.push(label);
  }
  const styles = Array.from(new Set((prompt.match(STYLE_RX) ?? []).map((s) => s.toLowerCase())));

  return {
    version: "NGE_SOT_V1",
    userPrompt: prompt,
    requirements: req,
    explicitRequirements: {
      ...(req.brandName ? { businessName: req.brandName } : {}),
      sections: req.requestedSections,
      titles,
      subtitles,
      ctas,
      colors: Array.from(new Set([...req.colors, ...Object.values(design).filter((v) => v.startsWith("#"))])),
      fonts: Array.from(new Set([...req.fonts, design.fontDisplay, design.fontBody].filter(Boolean) as string[])),
      styles,
      features: req.services.map((s) => s.name),
      businessFacts: [
        ...(req.location ? [req.location] : []),
        ...req.services.filter((s) => s.price).map((s) => `${s.name}: ${s.price}`),
      ],
      contactInfo: Object.values(req.contacts).filter(Boolean) as string[],
      urls: req.links,
      whatsappNumbers: req.contacts.whatsapp ? [req.contacts.whatsapp] : [],
      images: req.links.filter((l) => /\.(png|jpe?g|webp|avif|svg)(\?|$)/i.test(l)),
      goals: req.goal ? [req.goal] : [],
      restrictions: req.forbiddenSections.map((s) => `sem ${s}`),
      structuredBlocks: parsePromptSections(prompt),
    },
    design,
    inferredRequirements: {},
    conflicts: [],
  };
}

/**
 * Precedência: se o usuário decidiu, o sistema não decide de novo.
 * Registra o conflito e devolve SEMPRE o valor do usuário.
 */
export function resolve<T>(
  sot: SourceOfTruth,
  field: string,
  userValue: T | null | undefined,
  systemValue: T,
): T {
  if (userValue === null || userValue === undefined || userValue === "") {
    sot.inferredRequirements[field] = String(systemValue);
    return systemValue;
  }
  if (String(userValue) !== String(systemValue)) {
    sot.conflicts.push({
      field,
      userValue: String(userValue),
      systemValue: String(systemValue),
      resolution: "USER_WINS",
    });
  }
  return userValue;
}

/** Origem de um valor, para marcação `source:` no briefing. */
export function sourceOf(sot: SourceOfTruth, field: string, userValue: unknown): ValueSource {
  if (userValue !== null && userValue !== undefined && userValue !== "") return "user";
  return field in sot.inferredRequirements ? "inferred" : "default";
}

/** Sinônimos → chave canônica de seção (nunca elimina a intenção). */
const SECTION_SYNONYMS: Array<[string, RegExp]> = [
  ["testimonials", /depoiment|avalia[çc]|reviews?|prova social|o que dizem/i],
  ["gallery", /galeria|portf[óo]lio|nossos trabalhos|fotos/i],
  ["contact", /contato|fale conosco|fale com|formul[áa]rio/i],
  ["services", /servi[çc]os|card[áa]pio|menu|produtos|procedimentos/i],
  ["pricing", /pre[çc]os|valores|planos|tabela/i],
  ["faq", /faq|d[úu]vidas|perguntas/i],
  ["about", /sobre|hist[óo]ria|quem somos/i],
  ["team", /equipe|time|profissionais|chef/i],
  ["process", /processo|como funciona|etapas|passo a passo/i],
  ["location", /localiza[çc]|endere[çc]o|onde|mapa|hor[áa]rio/i],
  ["benefits", /benef[íi]cios|diferenciais|vantagens/i],
  ["blog", /blog|artigos|not[íi]cias/i],
  ["hero", /hero|topo|banner principal/i],
  ["cta", /chamada final|cta/i],
];

export function normalizeSectionKey(label: string): string | null {
  const hit = SECTION_SYNONYMS.find(([, rx]) => rx.test(label));
  return hit ? hit[0] : null;
}
