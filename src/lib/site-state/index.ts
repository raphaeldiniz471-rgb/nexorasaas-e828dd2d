// NEXORA SITE STATE — fonte única de verdade estruturada do AI Builder.
// HTML/CSS é saída do renderer; decisões (marca, cores, tema, seções, conteúdo)
// vivem aqui, em camadas, com precedência absoluta do usuário.
import { extractBrandIdentity } from "../brand-identity";
import { detectColorIntent } from "../color-intent";
import { resolveProjectPalette, type PaletteLayer } from "./palette";
export * from "./palette";

export const SITE_STATE_VERSION = 1;

/** Ordem oficial de precedência (menor índice vence). */
export const PRECEDENCE = ["user", "project", "persisted", "ai", "niche", "default"] as const;
export type Source = (typeof PRECEDENCE)[number];

export type Resolved<T> = { value: T; source: Source; locked: boolean };

export type SiteNode = { id: string; kind: "text" | "media" | "cta" | "item"; value: string };
export type SiteSection = { id: string; type: string; order: number; locked?: boolean; nodes: SiteNode[] };

export type SiteLayer = {
  brand_name?: string;
  description?: string;
  niche?: string;
  primary_color?: string;
  accent_color?: string;
  theme_mode?: "light" | "dark";
  background_color?: string;
  minimal?: boolean;
  font_heading?: string;
  font_body?: string;
  sections?: string[];
  locked_sections?: string[];
  node_overrides?: Record<string, string>;
};

export type SiteState = {
  version: number;
  system_defaults: SiteLayer;
  ai_generated_state: SiteLayer;
  user_explicit_overrides: SiteLayer;
  project_settings: SiteLayer;
  tree: SiteSection[];
  responsive: { mobileTextFirst: boolean; container: string };
  updated_at: string;
};

export const SYSTEM_DEFAULTS: SiteLayer = { theme_mode: "light", sections: ["hero", "features", "about", "cta", "footer"] };

export function emptySiteState(): SiteState {
  return {
    version: SITE_STATE_VERSION,
    system_defaults: { ...SYSTEM_DEFAULTS },
    ai_generated_state: {},
    user_explicit_overrides: {},
    project_settings: {},
    tree: [],
    responsive: { mobileTextFirst: true, container: "min(1200px, calc(100vw - 3rem))" },
    updated_at: new Date().toISOString(),
  };
}

/** Normaliza qualquer JSON persistido (inclusive nulo/legado) para SiteState válido. */
export function normalizeSiteState(raw: unknown): SiteState {
  const base = emptySiteState();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<SiteState>;
  return {
    ...base,
    ...r,
    version: SITE_STATE_VERSION,
    system_defaults: { ...base.system_defaults, ...(r.system_defaults ?? {}) },
    ai_generated_state: { ...(r.ai_generated_state ?? {}) },
    user_explicit_overrides: { ...(r.user_explicit_overrides ?? {}) },
    project_settings: { ...(r.project_settings ?? {}) },
    tree: Array.isArray(r.tree) ? r.tree : [],
  };
}

/** Autoridade central: resolve um campo pela hierarquia oficial. */
export function resolveField<K extends keyof SiteLayer>(
  state: SiteState,
  key: K,
  extra: { ai?: SiteLayer[K]; niche?: SiteLayer[K] } = {},
): Resolved<SiteLayer[K]> | null {
  const layers: Array<[Source, SiteLayer[K] | undefined]> = [
    ["user", state.user_explicit_overrides[key]],
    ["project", state.project_settings[key]],
    ["persisted", state.ai_generated_state[key]],
    ["ai", extra.ai],
    ["niche", extra.niche],
    ["default", state.system_defaults[key]],
  ];
  for (const [source, value] of layers) {
    if (value !== undefined && value !== null && value !== "") return { value, source, locked: source === "user" };
  }
  return null;
}

/** Extrai SOMENTE o que o usuário declarou explicitamente no prompt. */
export function extractExplicitIntents(prompt: string): SiteLayer {
  const out: SiteLayer = {};
  const text = String(prompt || "");
  const identity = extractBrandIdentity(text);
  if (identity.explicit && identity.name) out.brand_name = identity.name.trim().slice(0, 48);
  const color = detectColorIntent(text);
  if (color) {
    // Cor nova do usuário substitui a cor anterior; tom ("azul escuro") já vem em `primary`.
    out.primary_color = color.primary;
    if (color.accent2) out.accent_color = color.accent2;
    if (color.explicitMood) out.theme_mode = color.mood;
    if (color.background) out.background_color = color.background;
    if (color.minimal) out.minimal = true;
  }
  return out;
}

/** Paleta efetiva do projeto (Design System canônico) a partir do estado. */
export function resolveSitePalette(state: SiteState, fallback: { ai?: PaletteLayer | null; niche?: PaletteLayer | null } = {}) {
  const pl = (l: SiteLayer): PaletteLayer => ({
    primary_color: l.primary_color, accent_color: l.accent_color, theme_mode: l.theme_mode,
    background_color: l.background_color, minimal: l.minimal,
  });
  return resolveProjectPalette({
    userOverrides: pl(state.user_explicit_overrides),
    projectState: pl(state.project_settings),
    persisted: pl(state.ai_generated_state),
    aiInference: fallback.ai,
    nicheFallback: fallback.niche,
  });
}

/** Aplica um novo pedido ao estado existente sem apagar decisões não relacionadas. */
export function applyPromptToState(state: SiteState, prompt: string, ctx: { projectName?: string | null; generic?: boolean } = {}): SiteState {
  const explicit = extractExplicitIntents(prompt);
  const next = normalizeSiteState(state);
  // Nova cor explícita sem fundo/acento explícitos não herda fundo/acento da cor anterior.
  const prev = { ...next.user_explicit_overrides };
  if (explicit.primary_color) {
    if (!explicit.accent_color) delete prev.accent_color;
    if (!explicit.background_color) delete prev.background_color;
    if (!explicit.minimal) delete prev.minimal;
  }
  next.user_explicit_overrides = { ...prev, ...explicit };
  if (ctx.projectName && !ctx.generic) next.project_settings = { ...next.project_settings, brand_name: ctx.projectName };
  const sec = detectAddedSection(prompt);
  if (sec) {
    const list = resolveField(next, "sections")?.value ?? [];
    if (!list.includes(sec)) next.ai_generated_state.sections = [...list.filter((s) => s !== "footer"), sec, ...(list.includes("footer") ? ["footer"] : [])];
  }
  next.updated_at = new Date().toISOString();
  return next;
}

const SECTION_WORDS: Record<string, RegExp> = {
  contact: /contato|fale conosco/i, testimonials: /depoimento/i, pricing: /pre[çc]o|plano/i,
  faq: /\bfaq\b|perguntas frequentes/i, gallery: /galeria|portf[óo]lio/i, team: /equipe|time\b/i,
};
export function detectAddedSection(prompt: string): string | null {
  if (!/\b(adicion|inclu|cri|coloc|acrescent)\w*\b.*\bse[çc][ãa]o\b|\bse[çc][ãa]o\b.*\b(de|com)\b/i.test(prompt)) return null;
  for (const [id, rx] of Object.entries(SECTION_WORDS)) if (rx.test(prompt)) return id;
  return null;
}

/** Marca efetiva + se está travada (explícita do usuário/projeto). */
export function effectiveBrand(state: SiteState): { name: string | null; locked: boolean } {
  const r = resolveField(state, "brand_name");
  return { name: (r?.value as string) ?? null, locked: !!r && (r.source === "user" || r.source === "project") };
}

/** Registra o que a IA gerou (camada inferior; nunca vence overrides). */
export function recordAiState(state: SiteState, layer: SiteLayer, html?: string): SiteState {
  const next = normalizeSiteState(state);
  next.ai_generated_state = { ...next.ai_generated_state, ...stripUndefined(layer) };
  if (html) next.tree = hydrateTreeFromHtml(html);
  next.updated_at = new Date().toISOString();
  return next;
}

function stripUndefined<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== "")) as T;
}

const TYPE_RX: Array<[string, RegExp]> = [
  ["hero", /hero|banner|inicio|home/], ["features", /feature|servi|benef|recurso/], ["about", /sobre|about/],
  ["testimonials", /depoi|testimon|review/], ["pricing", /pre[cç]o|pricing|plano/], ["contact", /contato|contact/],
  ["faq", /faq|pergunta/], ["gallery", /galeria|gallery|portf/], ["cta", /cta|chamada/], ["footer", /footer|rodape/],
];
function typeOf(sig: string, tag: string): string {
  if (tag === "footer") return "footer";
  for (const [t, rx] of TYPE_RX) if (rx.test(sig)) return t;
  return "section";
}
const strip = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

/**
 * Compatibilidade/migração: reconstrói a árvore de seções com IDs estáveis a
 * partir de HTML legado. Só leitura do HTML — nunca decide marca ou cores.
 */
export function hydrateTreeFromHtml(html: string): SiteSection[] {
  const out: SiteSection[] = [];
  const seen: Record<string, number> = {};
  const rx = /<(section|header|footer)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(String(html || ""))) && out.length < 40) {
    const [, tag, attrs, body] = m;
    const sig = `${attrs.match(/id="([^"]+)"/)?.[1] ?? ""} ${attrs.match(/class="([^"]+)"/)?.[1] ?? ""}`.toLowerCase();
    const type = typeOf(sig, tag.toLowerCase());
    seen[type] = (seen[type] ?? 0) + 1;
    const id = seen[type] > 1 ? `${type}-${seen[type]}` : type;
    const nodes: SiteNode[] = [];
    const title = body.match(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/i)?.[1];
    if (title) nodes.push({ id: `${id}.title`, kind: "text", value: strip(title).slice(0, 200) });
    const desc = body.match(/<p[^>]*>([\s\S]*?)<\/p>/i)?.[1];
    if (desc) nodes.push({ id: `${id}.description`, kind: "text", value: strip(desc).slice(0, 400) });
    const cta = body.match(/<a[^>]*>([\s\S]*?)<\/a>/i)?.[1];
    if (cta && strip(cta)) nodes.push({ id: `${id}.primaryCta`, kind: "cta", value: strip(cta).slice(0, 80) });
    const img = body.match(/<img[^>]*src="([^"]+)"/i)?.[1];
    if (img) nodes.push({ id: `${id}.media`, kind: "media", value: img });
    const items = body.match(/<h3[^>]*>[\s\S]*?<\/h3>/gi) ?? [];
    items.slice(0, 12).forEach((h, i) => nodes.push({ id: `${id}.item.${i + 1}`, kind: "item", value: strip(h).slice(0, 120) }));
    out.push({ id, type, order: out.length, nodes });
  }
  return out;
}

/** Diretiva textual para o gerador: decisões travadas que NÃO podem mudar. */
export function stateDirective(state: SiteState): string {
  const lines: string[] = [];
  const brand = effectiveBrand(state);
  if (brand.name) lines.push(`- Nome da marca: "${brand.name}"${brand.locked ? " (DEFINIDO PELO USUÁRIO — use exatamente, nunca troque)" : ""}`);
  const color = resolveField(state, "primary_color");
  if (color) lines.push(`- Cor primária: ${color.value}${color.locked ? " (definida pelo usuário — obrigatória em botões/destaques)" : ""}`);
  const theme = resolveField(state, "theme_mode");
  if (theme?.locked) lines.push(`- Tema: ${theme.value} (definido pelo usuário)`);
  const secs = resolveField(state, "sections");
  if (secs && state.tree.length) lines.push(`- Seções existentes a preservar: ${(secs.value as string[]).join(", ")}`);
  if (!lines.length) return "";
  return `\n\nSITE STATE (fonte de verdade — prioridade absoluta sobre nicho/defaults):\n${lines.join("\n")}`;
}
