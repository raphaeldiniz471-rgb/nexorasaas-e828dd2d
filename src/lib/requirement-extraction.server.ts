/**
 * NEXORA — MASTER DOCUMENT + ARCHITECTURE ENGINE V1
 * Requirement Extraction Layer (USER PROMPT → REQUIREMENTS → MASTER DOCUMENT).
 *
 * Autoridade: USER REQUIREMENTS > NICHE KNOWLEDGE > DESIGN INTELLIGENCE > DEFAULTS.
 * Nunca usa `prompt.includes()` isolado como classificador: toda detecção é
 * sensível a contexto e polaridade (negação por sentença).
 */

export type RequirementType =
  | "business" | "content" | "page" | "navigation" | "design" | "brand"
  | "feature" | "technical" | "conversion" | "ux" | "responsive"
  | "reference" | "constraint" | "architecture" | "other";

export type RequirementPolarity = "positive" | "negative";
export type RequirementPriority = "critical" | "high" | "medium" | "low";
export type RequirementStatus =
  | "pending" | "planned" | "implemented" | "validated" | "conflict" | "unsupported";

export type Requirement = {
  id: string;
  text: string;
  type: RequirementType;
  polarity: RequirementPolarity;
  priority: RequirementPriority;
  source: "user_prompt" | "wizard_answers" | "inference";
  status: RequirementStatus;
  confidence: number;
};

export type WebsiteType =
  | "landing" | "institutional" | "corporate" | "restaurant" | "portfolio"
  | "catalog" | "ecommerce" | "blog" | "services" | "saas" | "dashboard" | "custom";

export type PageBlueprint = {
  id: string;
  slug: string;
  name: string;
  purpose: string;
  pageType: string;
  priority: number;
  sections: string[];
  navigationRole: "primary" | "secondary" | "utility";
  primaryGoal: string;
  requirements: string[];
};

export type ArchitectureConflictRecord = {
  id: string;
  type: "page_conflict" | "component_conflict" | "count_conflict";
  source: "niche_template" | "nexora_intelligence" | "defaults";
  userRequirement: string;
  systemSuggestion: string;
  resolution: string;
  resolutionReason: string;
  status: "resolved_user_priority" | "suggestion_only" | "open";
};

export type SiteArchitectureContract = {
  websiteType: WebsiteType;
  goal: { original: string; interpreted: string };
  pageCount: number;
  navigation: { global: boolean; footer: boolean };
  journey: string[];
  pageBlueprints: PageBlueprint[];
  prohibited: string[];
  source: "explicit_user" | "inferred_context" | "neutral_fallback";
  architectureConflicts: ArchitectureConflictRecord[];
};

export type ExtractionResult = {
  requirements: Requirement[];
  websiteType: WebsiteType;
  explicitPages: Array<{ slug: string; title: string }>;
  pageCountRequested: number | null;
  prohibited: string[];
  goalOriginal: string;
};

const NEG = /\b(n[ãa]o|nunca|jamais|sem|evite|evitar|nada de|exceto|menos|proibido|dispenso|nem)\b/i;

const deaccent = (t: string) =>
  t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function sentences(prompt: string): string[] {
  return prompt
    .split(/(?<=[.!?;:\n])|\s+(?:mas|porém|porem|contudo|entretanto|todavia)\s+/gi)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Polaridade contextual: a negação só vale se aparecer ANTES do termo na sentença. */
function polarityFor(sentence: string, termIndex: number): RequirementPolarity {
  const before = sentence.slice(0, termIndex);
  return NEG.test(before) ? "negative" : "positive";
}

type Signal = { type: WebsiteType; terms: string[] };

const SIGNALS: Signal[] = [
  { type: "landing", terms: ["landing page", "landing", "pagina de vendas", "one page", "pagina unica", "single page"] },
  { type: "institutional", terms: ["site institucional", "institucional", "site completo", "site profissional", "apresentar minha empresa"] },
  { type: "corporate", terms: ["corporativo", "site corporativo", "empresa de grande porte"] },
  { type: "restaurant", terms: ["restaurante", "cardapio", "menu do restaurante", "bistro", "pizzaria", "hamburgueria", "reservas de mesa"] },
  { type: "portfolio", terms: ["portfolio", "portifolio", "meus trabalhos", "meus projetos", "galeria de projetos"] },
  { type: "catalog", terms: ["catalogo", "catalogo de produtos", "vitrine"] },
  { type: "ecommerce", terms: ["ecommerce", "e-commerce", "loja virtual", "loja online", "carrinho de compras", "checkout"] },
  { type: "blog", terms: ["blog", "revista", "portal de noticias", "artigos"] },
  { type: "services", terms: ["site de servicos", "prestacao de servicos", "agendamento", "orcamento online"] },
  { type: "saas", terms: ["saas", "plataforma", "sistema de gestao", "software como servico", "assinatura mensal", "multi-tenant"] },
  { type: "dashboard", terms: ["dashboard", "painel administrativo", "painel de controle", "bi interno"] },
];

const PAGE_DICT: Array<{ slug: string; title: string; terms: string[]; pageType: string }> = [
  { slug: "home", title: "Home", terms: ["home", "inicio", "pagina inicial"], pageType: "home" },
  { slug: "sobre", title: "Sobre", terms: ["sobre", "quem somos", "nossa historia", "about"], pageType: "about" },
  { slug: "servicos", title: "Serviços", terms: ["servicos", "services", "o que fazemos"], pageType: "services" },
  { slug: "galeria", title: "Galeria", terms: ["galeria", "fotos"], pageType: "gallery" },
  { slug: "portfolio", title: "Portfólio", terms: ["portfolio", "portifolio", "projetos", "cases"], pageType: "portfolio" },
  { slug: "cardapio", title: "Cardápio", terms: ["cardapio", "menu"], pageType: "menu" },
  { slug: "reservas", title: "Reservas", terms: ["reservas", "reserva"], pageType: "booking" },
  { slug: "agendamento", title: "Agendamento", terms: ["agendamento", "pagina de agendamento"], pageType: "booking" },
  { slug: "precos", title: "Preços", terms: ["precos", "planos", "pricing", "assinatura"], pageType: "pricing" },
  { slug: "recursos", title: "Recursos", terms: ["recursos", "features", "funcionalidades"], pageType: "features" },
  { slug: "integracoes", title: "Integrações", terms: ["integracoes", "integrations"], pageType: "integrations" },
  { slug: "produto", title: "Produto", terms: ["pagina de produto", "produto"], pageType: "product" },
  { slug: "login", title: "Login", terms: ["login", "entrar", "acesso"], pageType: "auth" },
  { slug: "blog", title: "Blog", terms: ["blog", "artigos", "noticias"], pageType: "blog" },
  { slug: "catalogo", title: "Catálogo", terms: ["catalogo", "produtos"], pageType: "catalog" },
  { slug: "equipe", title: "Equipe", terms: ["equipe", "time", "especialistas"], pageType: "team" },
  { slug: "localizacao", title: "Localização", terms: ["localizacao", "onde estamos", "como chegar"], pageType: "location" },
  { slug: "contato", title: "Contato", terms: ["contato", "fale conosco", "contact"], pageType: "contact" },
];

const NUM_WORDS: Record<string, number> = {
  uma: 1, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10,
};

let seq = 0;
const nextId = () => `R${String(++seq).padStart(3, "0")}`;

function req(
  text: string,
  type: RequirementType,
  polarity: RequirementPolarity,
  priority: RequirementPriority,
  confidence = 0.8,
  source: Requirement["source"] = "user_prompt",
): Requirement {
  return { id: nextId(), text, type, polarity, priority, source, status: "pending", confidence };
}

/** Camada 1 — extração de requisitos rastreáveis a partir do prompt integral. */
export function extractRequirements(sourcePrompt: string): ExtractionResult {
  seq = 0;
  const raw = String(sourcePrompt || "");
  const requirements: Requirement[] = [];
  const prohibited: string[] = [];
  const scores = new Map<WebsiteType, number>();
  const sents = sentences(raw);

  for (const sentence of sents) {
    const flat = deaccent(sentence);
    for (const sig of SIGNALS) {
      for (const term of sig.terms) {
        const idx = flat.indexOf(term);
        if (idx < 0) continue;
        const pol = polarityFor(flat, idx);
        if (pol === "negative") {
          prohibited.push(sig.type);
          requirements.push(req(
            `O projeto não deve utilizar arquitetura de ${sig.type}.`,
            "architecture", "negative", "critical", 0.95,
          ));
          scores.set(sig.type, (scores.get(sig.type) ?? 0) - 100);
        } else {
          const weight = term.length > 8 ? 3 : 2;
          scores.set(sig.type, (scores.get(sig.type) ?? 0) + weight);
          requirements.push(req(
            `O projeto deve possuir arquitetura de ${sig.type}.`,
            "architecture", "positive", "high", 0.8,
          ));
        }
        break;
      }
    }
  }

  // Páginas explícitas
  const explicitPages: Array<{ slug: string; title: string }> = [];
  const flatAll = deaccent(raw);
  for (const p of PAGE_DICT) {
    for (const term of p.terms) {
      const idx = flatAll.indexOf(term);
      if (idx < 0) continue;
      if (polarityFor(flatAll.slice(Math.max(0, idx - 90), idx + term.length), Math.min(idx, 90)) === "negative") {
        requirements.push(req(`O site não deve conter a página ${p.title}.`, "page", "negative", "high", 0.7));
        break;
      }
      if (!explicitPages.find((x) => x.slug === p.slug)) {
        explicitPages.push({ slug: p.slug, title: p.title });
        // V2.2 — página explicitada pelo usuário é USER_EXPLICIT_PAGE e crítica.
        requirements.push(req(`USER_EXPLICIT_PAGE: o site deve conter a página "${p.title}".`, "page", "positive", "critical", 0.95));
      }
      break;
    }
  }

  // Quantidade de páginas
  let pageCountRequested: number | null = null;
  const numMatch = flatAll.match(/(\d{1,2}|duas|tres|quatro|cinco|seis|sete|oito|nove|dez)\s+paginas\b/);
  if (numMatch) {
    const v = /^\d+$/.test(numMatch[1]) ? parseInt(numMatch[1], 10) : NUM_WORDS[numMatch[1]];
    if (v && v > 0) {
      pageCountRequested = v;
      requirements.push(req(`O projeto deve possuir ${v} páginas.`, "page", "positive", "high", 0.9));
    }
  }

  // Outros requisitos textuais preservados (nada é descartado)
  const KEY: Array<[RegExp, RequirementType, RequirementPriority]> = [
    [/\b(cor|cores|paleta|azul|verde|preto|dourado|vermelho|roxo|bege)\b/i, "design", "medium"],
    [/\b(fonte|tipografia|serif|sans)\b/i, "design", "medium"],
    [/\b(cta|bot[ãa]o|whatsapp|orçamento|or[çc]amento|agendar)\b/i, "conversion", "high"],
    [/(responsiv\w*|mobile|celular|smartphone)/i, "responsive", "high"],
    [/\b(seo|performance|acessibilidade|integra[çc][ãa]o|api|supabase|pagamento)\b/i, "technical", "high"],
    [/\b(parecido com|inspirado|refer[êe]ncia|estilo do)\b/i, "reference", "medium"],
    [/(p[úu]blico|clientes?|audi[êe]ncia|neg[óo]cio|empresa|institucional|marca|servi[çc]os?)/i, "business", "medium"],
  ];
  for (const sentence of sents) {
    if (sentence.length < 6) continue;
    for (const [rx, type, prio] of KEY) {
      const m = sentence.match(rx);
      if (!m) continue;
      const idx = deaccent(sentence).indexOf(deaccent(m[0]));
      requirements.push(req(sentence.trim(), type, polarityFor(deaccent(sentence), idx), prio, 0.6));
    }
  }

  // Decisão de arquitetura (contexto + polaridade, nunca palavra isolada)
  let websiteType: WebsiteType = "custom";
  let best = 0;
  for (const [type, score] of scores) {
    if (prohibited.includes(type)) continue;
    if (score > best) { best = score; websiteType = type; }
  }
  // Sinal estrutural: várias páginas pedidas ⇒ nunca landing
  if ((explicitPages.length >= 3 || (pageCountRequested ?? 0) >= 3) && websiteType === "landing") {
    websiteType = "institutional";
  }
  if (websiteType === "custom" && explicitPages.length >= 3) websiteType = "institutional";

  return { requirements, websiteType, explicitPages, pageCountRequested, prohibited, goalOriginal: raw.trim() };
}

const SECTIONS_BY_PAGETYPE: Record<string, string[]> = {
  home: ["hero", "benefits", "features", "testimonials", "cta"],
  about: ["hero", "story", "values", "team", "gallery"],
  services: ["hero", "services", "process", "faq"],
  gallery: ["hero", "gallery", "captions"],
  portfolio: ["hero", "projects", "case-detail", "contact-link"],
  menu: ["hero", "menu", "highlights", "gallery"],
  booking: ["hero", "booking-form", "hours", "location"],
  pricing: ["hero", "pricing", "faq", "cta"],
  features: ["hero", "features", "screenshots", "benefits"],
  integrations: ["hero", "integrations", "docs-link"],
  product: ["hero", "product-value", "features", "cta"],
  auth: ["auth-form"],
  blog: ["hero", "post-list"],
  catalog: ["hero", "catalog", "filters"],
  team: ["hero", "team", "credentials"],
  location: ["hero", "map", "hours", "contact"],
  contact: ["hero", "contact-form", "channels", "map"],
};

/** Páginas padrão por tipo de site — usadas apenas quando o usuário não especificou. */
const DEFAULT_PAGES: Record<WebsiteType, string[]> = {
  landing: ["home"],
  institutional: ["home", "sobre", "servicos", "galeria", "contato"],
  corporate: ["home", "sobre", "servicos", "equipe", "contato"],
  restaurant: ["home", "cardapio", "reservas", "sobre", "localizacao"],
  portfolio: ["home", "portfolio", "sobre", "contato"],
  catalog: ["home", "catalogo", "sobre", "contato"],
  ecommerce: ["home", "catalogo", "produto", "contato"],
  blog: ["home", "blog", "sobre", "contato"],
  services: ["home", "servicos", "agendamento", "contato"],
  saas: ["home", "recursos", "precos", "integracoes", "login"],
  dashboard: ["home"],
  custom: ["home", "sobre", "contato"],
};

/** CTA comercial só onde a jornada pede. */
export function pageWantsCta(pageType: string): boolean {
  return ["home", "services", "pricing", "product", "booking", "contact", "catalog", "features"].includes(pageType);
}

/** Camada 2 — contrato de arquitetura derivado dos requisitos. */
export function buildSiteArchitecture(
  extraction: ExtractionResult,
  ctx: { goalInterpreted?: string; nichePages?: Array<{ slug: string; title: string; purpose?: string; primaryCTA?: string }> } = {},
): SiteArchitectureContract {
  const wt = extraction.websiteType;
  const explicit = extraction.explicitPages;
  const conflicts: ArchitectureConflictRecord[] = [];
  let slugs: string[];
  let source: SiteArchitectureContract["source"];
  const want = extraction.pageCountRequested;

  if (explicit.length >= 2) {
    // AUTORIDADE V2.2: páginas explícitas do usuário são preservadas integralmente.
    slugs = explicit.map((p) => p.slug);
    if (!slugs.includes("home")) slugs.unshift("home");
    source = "explicit_user";

    const suggestions = (ctx.nichePages ?? []).map((p) => p.slug).filter((s) => !slugs.includes(s));
    for (const sug of suggestions) {
      const hardLimit = !!want && slugs.length >= want;
      const title = ctx.nichePages?.find((p) => p.slug === sug)?.title || sug;
      conflicts.push({
        id: `C${String(conflicts.length + 1).padStart(3, "0")}`,
        type: "page_conflict",
        source: "niche_template",
        userRequirement: `Páginas explícitas: ${slugs.join(", ")}`,
        systemSuggestion: `Página ${title}`,
        resolution: hardLimit
          ? `Manter páginas do usuário; ${title} registrada como sugestão`
          : `Preservar páginas do usuário e adicionar ${title} como página complementar`,
        resolutionReason: hardLimit
          ? `Restrição explícita de ${want} páginas — sugestão do nicho não pode substituir página do usuário`
          : "Nicho pode enriquecer, nunca substituir",
        status: hardLimit ? "suggestion_only" : "resolved_user_priority",
      });
      if (!hardLimit) slugs.push(sug);
    }
  } else if (ctx.nichePages?.length && wt !== "landing") {
    slugs = ctx.nichePages.map((p) => p.slug);
    source = "inferred_context";
  } else {
    slugs = DEFAULT_PAGES[wt] ?? DEFAULT_PAGES.custom;
    source = wt === "custom" ? "neutral_fallback" : "inferred_context";
  }

  // Páginas explicitamente proibidas nunca entram (nem por sugestão de nicho).
  const bannedPages = extraction.requirements
    .filter((r) => r.type === "page" && r.polarity === "negative")
    .map((r) => PAGE_DICT.find((p) => deaccent(r.text).includes(deaccent(p.title)))?.slug)
    .filter(Boolean) as string[];
  if (bannedPages.length) slugs = slugs.filter((s) => !bannedPages.includes(s) || explicit.some((e) => e.slug === s));

  // Quantidade explícita de páginas é soberana (sem cortar páginas do usuário)
  if (want && want > 0) {
    if (slugs.length > want) {
      const explicitSlugs = new Set(explicit.map((p) => p.slug).concat("home"));
      const keep = slugs.filter((s) => explicitSlugs.has(s)).slice(0, want);
      const filler = slugs.filter((s) => !explicitSlugs.has(s));
      const dropped = slugs.filter((s) => !keep.includes(s));
      if (dropped.length) {
        conflicts.push({
          id: `C${String(conflicts.length + 1).padStart(3, "0")}`,
          type: "count_conflict",
          source: "nexora_intelligence",
          userRequirement: `Exatamente ${want} páginas`,
          systemSuggestion: `Páginas adicionais: ${dropped.join(", ")}`,
          resolution: `Manter ${keep.join(", ")} e registrar o restante como sugestão`,
          resolutionReason: "Limite explícito de páginas definido pelo usuário",
          status: "suggestion_only",
        });
      }
      while (keep.length < want && filler.length) keep.push(filler.shift() as string);
      slugs = keep;
    }
    while (slugs.length < want) {
      const pool = (DEFAULT_PAGES[wt] ?? []).concat(DEFAULT_PAGES.institutional).filter((s) => !slugs.includes(s));
      if (!pool.length) break;
      slugs.push(pool[0]);
    }
  }
  slugs = Array.from(new Set(slugs));

  const reqIds = extraction.requirements.map((r) => r.id);
  const pageBlueprints: PageBlueprint[] = slugs.map((slug, i) => {
    const dict = PAGE_DICT.find((p) => p.slug === slug);
    const nicheP = ctx.nichePages?.find((p) => p.slug === slug);
    const pageType = dict?.pageType ?? (i === 0 ? "home" : "content");
    return {
      id: `P${String(i + 1).padStart(2, "0")}`,
      slug,
      name: nicheP?.title || dict?.title || slug,
      purpose: nicheP?.purpose || `Página ${dict?.title || slug} do site`,
      pageType,
      priority: i + 1,
      sections: SECTIONS_BY_PAGETYPE[pageType] ?? ["hero", "content"],
      navigationRole: i === 0 ? "primary" : (pageType === "auth" ? "utility" : "secondary"),
      primaryGoal: nicheP?.primaryCTA || (pageWantsCta(pageType) ? "conversão" : "informação"),
      requirements: extraction.requirements
        .filter((r) => {
          const t = deaccent(r.text);
          const named = t.includes(deaccent(dict?.title || slug));
          const criticalGlobal = r.priority === "critical" && r.type !== "page";
          return named || criticalGlobal;
        })
        .map((r) => r.id),
    };
  });

  return {
    websiteType: wt,
    goal: { original: extraction.goalOriginal, interpreted: ctx.goalInterpreted || extraction.goalOriginal },
    pageCount: pageBlueprints.length,
    navigation: { global: pageBlueprints.length > 1, footer: true },
    journey: pageBlueprints.map((p) => p.slug),
    pageBlueprints,
    prohibited: Array.from(new Set(extraction.prohibited)),
    source,
    architectureConflicts: conflicts,
  };
}

/** Camada 3 — Requirement Coverage Gate (inteligente, não exige 100% cego). */
export function auditRequirementCoverage(
  requirements: Requirement[],
  arch: SiteArchitectureContract,
): { ok: boolean; blocking: Requirement[]; report: Requirement[] } {
  const report = requirements.map((r) => {
    const copy = { ...r };
    if (r.polarity === "negative") {
      const violated = r.type === "architecture" && deaccent(r.text).includes(arch.websiteType);
      copy.status = violated ? "conflict" : "validated";
      return copy;
    }
    if (r.type === "page") {
      const matched = arch.pageBlueprints.some((p) => deaccent(r.text).includes(deaccent(p.name)));
      copy.status = matched ? "planned" : (r.priority === "low" ? "unsupported" : "pending");
      return copy;
    }
    if (r.type === "architecture") {
      copy.status = deaccent(r.text).includes(arch.websiteType) ? "planned" : "pending";
      return copy;
    }
    copy.status = r.priority === "low" ? "unsupported" : "planned";
    return copy;
  });

  const blocking = report.filter(
    (r) => r.status === "conflict" || (r.status === "pending" && r.priority === "critical"),
  );
  return { ok: blocking.length === 0, blocking, report };
}

/** Compatibilidade — projetos legados sem requirements/websiteType/pageBlueprints. */
export function normalizeLegacyArchitecture(md: any): any {
  if (!md?.identity) return md;
  if (md.siteArchitectureContract && md.identity.websiteType && Array.isArray(md.requirements)) return md;

  const prompt = String(md.meta?.sourcePrompt || md.identity.description || md.identity.goal || "");
  const extraction = extractRequirements(prompt);
  const legacyPages = md.identity?.siteMap?.pages?.map((p: any) => ({
    slug: p.slug, title: p.title, purpose: p.purpose, primaryCTA: p.primaryCTA,
  }));

  let wt: WebsiteType = md.identity.websiteType || extraction.websiteType;
  if (wt === "custom") {
    const pt = md.identity.projectType;
    if (pt === "landing_page") wt = "landing";
    else if (pt === "saas") wt = "saas";
    else if (pt === "website") wt = legacyPages?.length ? "institutional" : "custom";
  }

  const arch = buildSiteArchitecture({ ...extraction, websiteType: wt }, {
    goalInterpreted: md.identity.goal || "",
    nichePages: legacyPages,
  });

  return {
    ...md,
    identity: { ...md.identity, websiteType: wt },
    requirements: md.requirements ?? extraction.requirements,
    siteArchitectureContract: md.siteArchitectureContract ?? arch,
  };
}

export const RequirementEngine = {
  extractRequirements,
  buildSiteArchitecture,
  auditRequirementCoverage,
  normalizeLegacyArchitecture,
  pageWantsCta,
};
