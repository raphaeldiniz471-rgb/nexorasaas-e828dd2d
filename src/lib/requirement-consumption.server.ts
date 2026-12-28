/**
 * NEXORA V2.2 — REQUIREMENT CONSUMPTION LAYER
 *
 * requirements[] deixa de ser write-only. Esta camada traduz requisitos em
 * decisões executáveis de composição:
 *   requirements[] → prohibitions → scoping (global/página) → composer → validation
 *
 * Autoridade: USER REQUIREMENTS > NICHE TEMPLATE > NEXORA INTELLIGENCE > DEFAULTS.
 */
import type { Requirement, RequirementStatus } from "./requirement-extraction.server";

export type ComponentKind =
  | "hero" | "cta" | "pricing" | "blog" | "testimonials" | "form"
  | "gallery" | "newsletter" | "faq" | "team";

export type ProhibitionScope = { component: ComponentKind; pages: "all" | string[]; requirementId: string; traditionalOnly?: boolean };

export type ArchitectureConflict = {
  id: string;
  type: "page_conflict" | "component_conflict" | "count_conflict";
  source: "niche_template" | "nexora_intelligence" | "defaults";
  userRequirement: string;
  systemSuggestion: string;
  resolution: string;
  resolutionReason: string;
  status: "resolved_user_priority" | "suggestion_only" | "open";
};

const deaccent = (t: string) =>
  String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const NEG = /\b(nao|nunca|jamais|sem|evite|evitar|nada de|proibido|dispenso|nem|remova|retire)\b/;

const COMPONENT_TERMS: Array<{ component: ComponentKind; terms: string[] }> = [
  { component: "hero", terms: ["hero", "banner principal", "primeira dobra"] },
  { component: "cta", terms: ["cta", "call to action", "chamada para acao", "botao de conversao"] },
  { component: "pricing", terms: ["pricing", "precos", "planos", "tabela de precos"] },
  { component: "blog", terms: ["blog", "artigos", "noticias"] },
  { component: "testimonials", terms: ["depoimentos", "testimonials", "avaliacoes de clientes"] },
  { component: "form", terms: ["formulario", "form de contato"] },
  { component: "gallery", terms: ["galeria", "carrossel de fotos"] },
  { component: "newsletter", terms: ["newsletter", "captura de email"] },
  { component: "faq", terms: ["faq", "perguntas frequentes"] },
  { component: "team", terms: ["equipe", "time"] },
];

const PAGE_HINTS: Array<{ slug: string; terms: string[] }> = [
  { slug: "home", terms: ["home", "pagina inicial", "inicio"] },
  { slug: "contato", terms: ["contato", "fale conosco"] },
  { slug: "sobre", terms: ["sobre", "quem somos"] },
  { slug: "servicos", terms: ["servicos"] },
  { slug: "precos", terms: ["precos", "planos"] },
  { slug: "portfolio", terms: ["portfolio", "projetos"] },
  { slug: "equipe", terms: ["equipe", "time"] },
];

function sentences(prompt: string): string[] {
  return String(prompt || "")
    .split(/(?<=[.!?;:\n])/g)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Detecta proibições executáveis de componentes a partir do prompt integral. */
export function extractComponentProhibitions(sourcePrompt: string): ProhibitionScope[] {
  const out: ProhibitionScope[] = [];
  let n = 0;
  for (const sentence of sentences(sourcePrompt)) {
    const flat = deaccent(sentence);
    for (const c of COMPONENT_TERMS) {
      for (const term of c.terms) {
        const idx = flat.indexOf(term);
        if (idx < 0) continue;
        const before = flat.slice(0, idx);
        if (!NEG.test(before)) continue;
        const traditionalOnly =
          c.component === "hero" && /\b(tradicional|comum|generico|padrao|classico|convencional)\b/.test(flat.slice(idx));
        const pages = scopePagesFromSentence(flat);
        out.push({ component: c.component, pages, requirementId: `PR${String(++n).padStart(3, "0")}`, traditionalOnly });
        break;
      }
    }
  }
  return out;
}

function scopePagesFromSentence(flat: string): "all" | string[] {
  const hits = PAGE_HINTS.filter((p) => p.terms.some((t) => flat.includes(t))).map((p) => p.slug);
  return hits.length ? hits : "all";
}

/**
 * Escopo positivo: "O CTA principal deve aparecer somente na página Contato."
 * Retorna restrições do tipo "componente X permitido apenas nas páginas Y".
 */
export function extractExclusiveScopes(sourcePrompt: string): Array<{ component: ComponentKind; onlyPages: string[] }> {
  const out: Array<{ component: ComponentKind; onlyPages: string[] }> = [];
  for (const sentence of sentences(sourcePrompt)) {
    const flat = deaccent(sentence);
    if (!/\b(somente|apenas|exclusivamente|so)\b/.test(flat)) continue;
    for (const c of COMPONENT_TERMS) {
      if (!c.terms.some((t) => flat.includes(t))) continue;
      const pages = PAGE_HINTS.filter((p) => p.terms.some((t) => flat.includes(t))).map((p) => p.slug);
      if (pages.length) out.push({ component: c.component, onlyPages: pages });
    }
  }
  return out;
}

export type RequirementRuntime = {
  prohibitions: ProhibitionScope[];
  exclusives: Array<{ component: ComponentKind; onlyPages: string[] }>;
  global: Requirement[];
  byPage: Record<string, Requirement[]>;
};

/** Divide requisitos entre globais e específicos por página. */
export function scopeRequirements(
  requirements: Requirement[],
  pageSlugs: string[],
  sourcePrompt: string,
): RequirementRuntime {
  const byPage: Record<string, Requirement[]> = {};
  for (const slug of pageSlugs) byPage[slug] = [];
  const global: Requirement[] = [];

  for (const r of requirements) {
    const flat = deaccent(r.text);
    const targeted = pageSlugs.filter((slug) => {
      const hint = PAGE_HINTS.find((p) => p.slug === slug);
      const terms = hint?.terms ?? [slug];
      return terms.some((t) => flat.includes(deaccent(t)));
    });
    if (targeted.length) targeted.forEach((slug) => byPage[slug].push(r));
    else global.push(r);
  }

  return {
    prohibitions: extractComponentProhibitions(sourcePrompt),
    exclusives: extractExclusiveScopes(sourcePrompt),
    global,
    byPage,
  };
}

/** Verificação executável usada pelo composer ANTES de criar cada bloco. */
export function isComponentProhibited(
  component: string,
  runtime: RequirementRuntime | null | undefined,
  page = "home",
): { prohibited: boolean; traditionalOnly: boolean; reason?: string } {
  if (!runtime) return { prohibited: false, traditionalOnly: false };
  const kind = normalizeComponent(component);

  for (const p of runtime.prohibitions) {
    if (p.component !== kind) continue;
    if (p.pages !== "all" && !p.pages.includes(page)) continue;
    return {
      prohibited: !p.traditionalOnly,
      traditionalOnly: !!p.traditionalOnly,
      reason: `requisito ${p.requirementId} proíbe ${kind}${p.traditionalOnly ? " tradicional" : ""}`,
    };
  }

  for (const e of runtime.exclusives) {
    if (e.component !== kind) continue;
    if (!e.onlyPages.includes(page)) {
      return { prohibited: true, traditionalOnly: false, reason: `${kind} restrito às páginas ${e.onlyPages.join(", ")}` };
    }
  }

  return { prohibited: false, traditionalOnly: false };
}

function normalizeComponent(component: string): ComponentKind | string {
  const c = deaccent(component);
  if (c.includes("hero")) return "hero";
  if (c.includes("cta")) return "cta";
  if (c.includes("pric") || c.includes("preco") || c.includes("plano")) return "pricing";
  if (c.includes("blog") || c.includes("post")) return "blog";
  if (c.includes("testimon") || c.includes("depoiment")) return "testimonials";
  if (c.includes("form")) return "form";
  if (c.includes("galer") || c.includes("gallery")) return "gallery";
  if (c.includes("newsletter")) return "newsletter";
  if (c.includes("faq")) return "faq";
  if (c.includes("team") || c.includes("equipe")) return "team";
  return c;
}

/** Atualiza status seguindo o pipeline real (nunca marca "implemented" por atacado). */
export function advanceRequirementStatus(
  requirements: Requirement[],
  transitions: Record<string, RequirementStatus>,
): Requirement[] {
  return requirements.map((r) => (transitions[r.id] ? { ...r, status: transitions[r.id] } : r));
}

export const RequirementConsumption = {
  extractComponentProhibitions,
  extractExclusiveScopes,
  scopeRequirements,
  isComponentProhibited,
  advanceRequirementStatus,
};
