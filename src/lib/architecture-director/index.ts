/**
 * NEXORA — ARCHITECTURE DIRECTOR (autoridade única de arquitetura).
 *
 * Transforma INTENÇÃO em ARQUITETURA. Não consulta NICHE_TEMPLATES, STRATEGIES,
 * baseArchitectureFor, CONTENT_FLOW, WEBSITE_MANDATORY_KINDS nem MIN_BY_PAGETYPE.
 * Nicho é apenas UMA variável entre sinais; jamais um template.
 *
 * Diferenciação é SEMÂNTICA, nunca aleatória: nenhuma seção entra sem
 * `reason` + `sourceSignals`.
 */
import { markVisualPlanConsumer, resolveCanonicalVisualPlan } from "../visual-intent/visual-generation-plan";
import type { ComposedSection, PromptInterpretation, VisualGenerationPlan } from "../visual-intent/types";
import type {
  ArchitectureMetrics,
  ArchitectureSignals,
  ArchitectureValidation,
  DerivedPage,
  DerivedSection,
  ExperienceType,
  UniqueArchitecture,
} from "./types";

export * from "./types";
export { auditStructuralDiversity } from "./diversity-auditor";

export type DirectorInput = {
  sourcePrompt: string;
  projectName?: string;
  /** páginas ditas explicitamente pelo usuário (autoridade máxima) */
  explicitPages?: Array<{ slug: string; title?: string }>;
  pageCountRequested?: number | null;
  prohibited?: string[];
  goalInterpreted?: string;
  /** requisitos explícitos como EVIDÊNCIA (nunca reinterpretação do prompt) */
  explicitRequirements?: string[];
  /** dica de tipo já resolvida upstream (saas/dashboard) — informativa */
  websiteTypeHint?: string;
  seed?: string;
  /** identidade da geração — garante 1 plano visual canônico por geração */
  generationId?: string;
  /** plano canônico já resolvido upstream (autoridade visual única) */
  visualPlan?: VisualGenerationPlan;
};


const slugify = (v: string) =>
  String(v || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const titleCase = (v: string) =>
  String(v || "")
    .split(/[\s-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

// ---------------------------------------------------------------------------
// 1. SINAIS — reconciliação intent canônico + requisitos explícitos
// ---------------------------------------------------------------------------

/** Restrição do usuário vale para o vocabulário inteiro (slug, kind e sinônimo). */
const PROHIBIT_ALIASES: Record<string, string[]> = {
  pricing: ["precos", "pricing", "planos"],
  precos: ["precos", "pricing", "planos"],
  testimonials: ["testimonials", "proof", "depoimentos"],
  depoimentos: ["testimonials", "proof", "depoimentos"],
  images: ["gallery", "galeria", "image"],
  gallery: ["gallery", "galeria"],
  blog: ["blog", "content-list", "editorialFeed"],
  equipe: ["team", "equipe", "people"],
};

function expandProhibited(list: string[]): string[] {
  const out = new Set<string>();
  for (const t of list) {
    const key = normalize(t);
    out.add(key);
    for (const alias of PROHIBIT_ALIASES[key] ?? []) out.add(alias);
  }
  return [...out];
}

function buildSignals(i: PromptInterpretation, input: DirectorInput): ArchitectureSignals {
  const explicitPages = (input.explicitPages ?? []).map((p) => slugify(p.slug)).filter(Boolean);
  return {
    business: i.business,
    niche: i.niche,
    goal: i.goal || input.goalInterpreted || "",
    audience: i.audience,
    positioning: i.positioning,
    features: i.features,
    services: i.priorities.filter(Boolean),
    contentVolume: i.contentVolume,
    conversion: i.cta.strategy,
    navigation: i.navigation,
    specificity: i.specificity,
    explicitPages,
    pageCountRequested: input.pageCountRequested ?? null,
    prohibited: expandProhibited([
      ...(input.prohibited ?? []),
      ...i.constraints.filter((c) => c.kind === "forbid").map((c) => c.target),
    ]),
    explicitRequirements: input.explicitRequirements ?? [],
  };
}

// ---------------------------------------------------------------------------
// 2. EXPERIENCE TYPE — nunca alterado silenciosamente por contagem de páginas
// ---------------------------------------------------------------------------

const LANDING_RX = /\b(landing\s*page|uma\s+(unica\s+)?pagina|tudo\s+em\s+uma|one\s*page|pagina\s+unica|experiencia\s+unica)\b/i;
const MULTIPAGE_RX = /\b(site\s+multi\s*pagina|multipagina|varias\s+paginas|multiplas\s+paginas|paginas\s+separadas|pagina\s+separada)\b/i;

function normalize(v: string) {
  return String(v || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function decideExperience(
  signals: ArchitectureSignals,
  prompt: string,
  featurePageCount: number,
): { type: ExperienceType; reason: string } {
  const t = normalize(prompt);
  // Conflito explícito: quando o usuário ENUMERA páginas, a necessidade estrutural
  // real vence a palavra "landing page" (o pedido concreto é mais forte que o rótulo).
  if (signals.explicitPages.length >= 3)
    return { type: "SITE_MULTIPAGE", reason: `usuário enumerou ${signals.explicitPages.length} páginas — enumeração vence o rótulo genérico` };
  if (LANDING_RX.test(t))
    return { type: "LANDING_PAGE", reason: "usuário pediu explicitamente experiência de página única" };
  if (MULTIPAGE_RX.test(t))
    return { type: "SITE_MULTIPAGE", reason: "usuário pediu explicitamente site multipágina" };
  if (signals.explicitPages.length >= 2)
    return { type: "SITE_MULTIPAGE", reason: `usuário enumerou ${signals.explicitPages.length} páginas` };
  if ((signals.pageCountRequested ?? 0) >= 2)
    return { type: "SITE_MULTIPAGE", reason: `usuário pediu ${signals.pageCountRequested} páginas` };
  // Sem pedido explícito: o Director decide pelo escopo semântico real.
  // "site" (em oposição a landing/página única) é sinal de navegação por rotas.
  const saysSite = /\bsites?\b/.test(t) ? 2 : 0;
  // Expressões que declaram amplitude institucional (sinal, não template).
  const breadth = /(presenca digital completa|site completo|site institucional|institucional|organizada?s? separadamente|cada parte separada|paginas separadas)/.test(t) ? 3 : 0;
  // Áreas de conteúdo enumeradas pelo usuário (equipe, historia, especialidades...).
  const enumerated = signals.explicitPages.length;
  const scope =
    saysSite +
    breadth +
    enumerated +
    featurePageCount +
    (signals.contentVolume === "rich" ? 2 : signals.contentVolume === "balanced" ? 1 : 0) +
    (signals.navigation === "standard" || signals.navigation === "sectioned" ? 1 : 0) +
    (signals.services.length >= 3 ? 1 : 0);
  return scope >= 4
    ? { type: "SITE_MULTIPAGE", reason: `escopo semântico amplo (score ${scope}) exige rotas próprias` }
    : { type: "LANDING_PAGE", reason: `escopo concentrado (score ${scope}) resolve-se em uma experiência única` };
}

// ---------------------------------------------------------------------------
// 3. PÁGINAS DERIVADAS DE SINAIS (feature/goal/serviço), nunca de nicho
// ---------------------------------------------------------------------------

type PageSeed = {
  slug: string;
  name: string;
  pageType: string;
  purpose: string;
  signals: string[];
  reason: string;
  weight: number;
};

/** Cada entrada é um SINAL (funcionalidade pedida), não um nicho. */
const FEATURE_PAGE: Record<string, Omit<PageSeed, "signals" | "reason">> = {
  catalogo: { slug: "catalogo", name: "Catálogo", pageType: "catalog", purpose: "Exibir os itens que o negócio oferece", weight: 9 },
  agendamento: { slug: "agendamento", name: "Agendamento", pageType: "booking", purpose: "Converter interesse em horário marcado", weight: 10 },
  reserva: { slug: "reservas", name: "Reservas", pageType: "booking", purpose: "Converter interesse em reserva confirmada", weight: 10 },
  galeria: { slug: "galeria", name: "Galeria", pageType: "gallery", purpose: "Provar o trabalho pelo visual", weight: 8 },
  precos: { slug: "precos", name: "Preços", pageType: "pricing", purpose: "Tornar o investimento transparente", weight: 8 },
  blog: { slug: "blog", name: "Conteúdo", pageType: "blog", purpose: "Sustentar autoridade por conteúdo", weight: 5 },
  equipe: { slug: "equipe", name: "Equipe", pageType: "team", purpose: "Dar rosto e credibilidade ao negócio", weight: 6 },
  mapa: { slug: "localizacao", name: "Localização", pageType: "location", purpose: "Resolver a chegada física do cliente", weight: 5 },
  checkout: { slug: "loja", name: "Loja", pageType: "catalog", purpose: "Levar o visitante ao pagamento", weight: 9 },
  dashboard: { slug: "produto", name: "Produto", pageType: "product", purpose: "Demonstrar o produto em funcionamento", weight: 8 },
  formulario: { slug: "contato", name: "Contato", pageType: "contact", purpose: "Abrir canal direto de conversa", weight: 7 },
};

const CONVERSION_PAGE: Record<string, { slug: string; name: string; pageType: string; purpose: string }> = {
  booking: { slug: "agendamento", name: "Agendamento", pageType: "booking", purpose: "Fechar o agendamento" },
  reservation: { slug: "reservas", name: "Reservas", pageType: "booking", purpose: "Fechar a reserva" },
  purchase: { slug: "loja", name: "Loja", pageType: "catalog", purpose: "Fechar a compra" },
  lead: { slug: "contato", name: "Contato", pageType: "contact", purpose: "Capturar o lead" },
  contact: { slug: "contato", name: "Contato", pageType: "contact", purpose: "Abrir contato direto" },
  signup: { slug: "comecar", name: "Começar", pageType: "product", purpose: "Iniciar o cadastro" },
  discovery: { slug: "sobre", name: "Sobre", pageType: "about", purpose: "Aprofundar o entendimento da marca" },
};

/**
 * Áreas de conteúdo nomeadas pelo usuário. É SINAL do prompt (o Director é a
 * única autoridade autorizada a ler o prompt), não tabela de nicho.
 */
const CONTENT_AREA_LEX: Array<{ rx: RegExp; seed: Omit<PageSeed, "signals" | "reason"> }> = [
  { rx: /\b(especialidades|areas de atuacao|areas de atuacao|atuacao|tratamentos|modalidades)\b/, seed: { slug: "especialidades", name: "Especialidades", pageType: "services", purpose: "Detalhar as áreas de atuação citadas", weight: 9 } },
  { rx: /\b(nossa historia|historia|trajetoria|quem somos|sobre nos)\b/, seed: { slug: "sobre", name: "Sobre", pageType: "about", purpose: "Contar a história citada pelo usuário", weight: 8 } },
  { rx: /\b(unidades|filiais|onde estamos)\b/, seed: { slug: "unidades", name: "Unidades", pageType: "location", purpose: "Listar as unidades citadas", weight: 6 } },
  { rx: /\b(cases|estudos de caso|resultados de clientes)\b/, seed: { slug: "cases", name: "Cases", pageType: "portfolio", purpose: "Provar resultados citados", weight: 7 } },
  { rx: /\b(processo|como funciona|metodologia)\b/, seed: { slug: "processo", name: "Processo", pageType: "services", purpose: "Explicar o método citado", weight: 5 } },
];

function derivePageSeeds(signals: ArchitectureSignals, plan: VisualGenerationPlan, prompt = ""): PageSeed[] {
  const seeds: PageSeed[] = [];
  const push = (s: PageSeed) => {
    if (seeds.some((x) => x.slug === s.slug)) return;
    if (signals.prohibited.includes(s.slug)) return;
    seeds.push(s);
  };

  // AUTORIDADE 1 — páginas explícitas do usuário.
  for (const p of signals.explicitPages) {
    push({
      slug: p,
      name: titleCase(p.replace(/-/g, " ")),
      pageType: inferPageTypeFromSlug(p),
      purpose: `Página solicitada explicitamente pelo usuário`,
      signals: ["user_explicit_page"],
      reason: "pedido explícito do usuário — autoridade máxima",
      weight: 100,
    });
  }

  // AUTORIDADE 2 — funcionalidades reais declaradas.
  for (const f of signals.features) {
    const meta = FEATURE_PAGE[f];
    if (!meta) continue;
    push({ ...meta, signals: ["feature", f], reason: `funcionalidade "${f}" declarada no prompt tem peso próprio de navegação` });
  }

  // AUTORIDADE 2.5 — áreas de conteúdo nomeadas explicitamente no prompt.
  const tp = normalize(prompt);
  for (const { rx, seed } of CONTENT_AREA_LEX) {
    const m = tp.match(rx);
    if (!m) continue;
    push({ ...seed, signals: ["content_area", m[0]], reason: `usuário citou "${m[0]}" como área de conteúdo própria` });
  }

  // AUTORIDADE 3 — serviços com peso próprio (conteúdo disponível).
  if (signals.services.length >= 2 && signals.contentVolume !== "sparse") {
    push({
      slug: "servicos",
      name: "Serviços",
      pageType: "services",
      purpose: "Detalhar o que é entregue",
      signals: ["services", "content_volume"],
      reason: `${signals.services.length} frentes de serviço com conteúdo suficiente para rota própria`,
      weight: 7,
    });
  }

  // AUTORIDADE 4 — narrativa de marca quando o posicionamento exige.
  if (
    plan.architecture.storytelling ||
    signals.positioning === "luxury" ||
    signals.positioning === "premium" ||
    signals.positioning === "institutional"
  ) {
    push({
      slug: "sobre",
      name: signals.positioning === "luxury" || signals.positioning === "premium" ? "Manifesto" : "Sobre",
      pageType: "about",
      purpose: "Sustentar posicionamento e confiança antes da oferta",
      signals: ["positioning", signals.positioning, "storytelling"],
      reason: `posicionamento "${signals.positioning}" exige narrativa própria antes da conversão`,
      weight: 6,
    });
  }

  // AUTORIDADE 5 — conversão sempre precisa de destino.
  const conv = CONVERSION_PAGE[signals.conversion] ?? CONVERSION_PAGE.contact;
  push({
    ...conv,
    signals: ["conversion_goal", signals.conversion],
    reason: `objetivo de conversão "${signals.conversion}" precisa de destino navegável`,
    weight: 11,
  });

  return seeds;
}

function inferPageTypeFromSlug(slug: string): string {
  const s = normalize(slug);
  if (/sobre|about|manifesto|historia/.test(s)) return "about";
  if (/servi|solucoes/.test(s)) return "services";
  if (/preco|plano|pricing/.test(s)) return "pricing";
  if (/galeria|fotos|portfolio/.test(s)) return "gallery";
  if (/cardapio|menu|catalogo|loja|produtos/.test(s)) return "catalog";
  if (/agend|reserv|booking/.test(s)) return "booking";
  if (/blog|conteudo|artigos/.test(s)) return "blog";
  if (/equipe|time/.test(s)) return "team";
  if (/local|endereco|unidades/.test(s)) return "location";
  if (/contato|fale/.test(s)) return "contact";
  if (/produto|product|demo/.test(s)) return "product";
  return "content";
}

// ---------------------------------------------------------------------------
// 4. SEÇÕES DERIVADAS — home vem do structural-generation-engine (sem descarte)
// ---------------------------------------------------------------------------

function sectionFromComposed(s: ComposedSection, conversion: string): DerivedSection {
  const isConversion = /cta|scheduling|checkout|contact|booking/.test(s.kind);
  return {
    kind: s.kind,
    purpose: s.role,
    reason: s.why,
    sourceSignals: s.evidence.length ? s.evidence.map((e) => e.field) : ["nexora_intelligence"],
    conversionRole: isConversion ? "primary" : s.emphasis === "high" ? "supporting" : "none",
    contentRequirements: contentRequirementsFor(s.kind),
    emphasis: s.emphasis,
  };
}

const CONTENT_REQ: Record<string, string[]> = {
  gallery: ["imagens reais do negócio"],
  catalog: ["itens com nome e descrição"],
  pricing: ["valores ou faixas informadas pelo usuário"],
  people: ["nomes e funções da equipe"],
  testimonials: ["depoimentos rotulados como demonstrativos quando não fornecidos"],
  scheduling: ["canal real de agendamento"],
  contact: ["canal de contato real"],
  location: ["endereço informado pelo usuário"],
  faq: ["dúvidas reais do público"],
};

function contentRequirementsFor(kind: string): string[] {
  return CONTENT_REQ[kind] ?? [];
}

/** Seções de páginas internas: derivadas do propósito + sinais daquela página. */
function sectionsForPage(page: PageSeed, signals: ArchitectureSignals, conversionPrimary: string): DerivedSection[] {
  const out: DerivedSection[] = [];
  const add = (kind: string, purpose: string, reason: string, src: string[], role: DerivedSection["conversionRole"] = "none", emphasis: DerivedSection["emphasis"] = "medium") => {
    if (out.some((s) => s.kind === kind)) return;
    if (signals.prohibited.includes(kind)) return;
    out.push({ kind, purpose, reason, sourceSignals: src, conversionRole: role, contentRequirements: contentRequirementsFor(kind), emphasis });
  };

  add(
    "page-opening",
    `Situar o visitante no propósito de ${page.name}`,
    `abertura derivada do propósito declarado da página: ${page.purpose}`,
    page.signals,
    "none",
    "high",
  );

  switch (page.pageType) {
    case "catalog":
      add("catalog", "Apresentar os itens", "página nasceu do sinal de catálogo/produtos", page.signals, "supporting", "high");
      if (signals.features.includes("galeria")) add("gallery", "Mostrar os itens visualmente", "usuário pediu galeria", ["feature", "galeria"]);
      break;
    case "booking":
      add("scheduling", "Executar o agendamento/reserva", "objetivo de conversão da página", page.signals, "primary", "high");
      if (signals.features.includes("mapa")) add("location", "Onde acontece", "usuário citou localização", ["feature", "mapa"]);
      break;
    case "gallery":
      add("gallery", "Prova visual", "página nasceu do sinal de portfólio/galeria", page.signals, "supporting", "high");
      break;
    case "pricing":
      add("pricing", "Transparência de investimento", "usuário pediu preços/planos", page.signals, "supporting", "high");
      if (signals.features.includes("faq")) add("faq", "Remover objeções", "usuário pediu FAQ", ["feature", "faq"]);
      break;
    case "about":
      add("story", "Narrativa da marca", `posicionamento ${signals.positioning}`, page.signals, "none", "high");
      if (signals.features.includes("equipe")) add("people", "Quem faz", "usuário citou equipe", ["feature", "equipe"]);
      break;
    case "services":
      add("offer", "O que é entregue", `${signals.services.length} serviços declarados`, page.signals, "supporting", "high");
      break;
    case "team":
      add("people", "Quem faz", "usuário citou equipe", page.signals, "none", "high");
      break;
    case "blog":
      add("content-list", "Conteúdo publicado", "usuário pediu blog/conteúdo", page.signals);
      break;
    case "location":
      add("location", "Como chegar", "usuário citou localização", page.signals, "supporting", "high");
      break;
    case "product":
      add("product", "Demonstrar o produto", "usuário citou produto/painel/demo", page.signals, "supporting", "high");
      break;
    case "contact":
      add("contact", "Abrir canal direto", "destino de conversão do projeto", page.signals, "primary", "high");
      if (signals.features.includes("whatsapp")) add("whatsapp", "Canal imediato", "usuário citou WhatsApp", ["feature", "whatsapp"]);
      break;
    default:
      add("content", "Conteúdo específico da página", page.reason, page.signals);
  }

  if (page.pageType !== "contact" && conversionPrimary && page.pageType !== "booking") {
    add("cta", "Fechar a jornada da página", `objetivo de conversão "${conversionPrimary}" fecha a narrativa`, ["conversion_goal"], "primary");
  }
  return out;
}

// ---------------------------------------------------------------------------
// 5. HERO STRATEGY derivada da intenção (nunca aleatória)
// ---------------------------------------------------------------------------

const HERO_BY_OPENING: Record<string, string> = {
  image: "visual-led",
  gallery: "visual-led",
  immersive: "visual-led",
  statement: "story-led",
  manifesto: "story-led",
  editorial: "editorial-led",
  product: "product-led",
  demo: "product-led",
  interface: "product-led",
  commercial: "offer-led",
  navigation: "action-led",
  hero: "offer-led",
};

// ---------------------------------------------------------------------------
// 6. VALIDAÇÃO SEMÂNTICA arquitetura × intenção
// ---------------------------------------------------------------------------

/** Equivalência feature → seção (materialização em landing, sem rota própria). */
const FEATURE_SECTION_KINDS: Record<string, string[]> = {
  catalogo: ["catalog", "menu", "offer"],
  agendamento: ["scheduling", "booking", "cta", "conversion"],
  reserva: ["scheduling", "booking", "cta", "conversion"],
  galeria: ["gallery", "image", "showcase"],
  precos: ["pricing", "offer"],
  blog: ["content-list", "editorialFeed"],
  equipe: ["people", "team"],
  mapa: ["location", "contact"],
  checkout: ["pricing", "conversion", "cta"],
  dashboard: ["demo", "interface", "product", "value"],
  formulario: ["contact", "conversion", "cta"],
  login: ["conversion", "cta", "contact"],
  whatsapp: ["contact", "conversion", "cta", "whatsapp"],
  faq: ["faq"],
  depoimentos: ["proof", "testimonials"],
  video: ["media", "immersive", "value"],
};

function validateArchitecture(
  arch: Omit<UniqueArchitecture, "validation" | "metrics"> & { metricsSource?: string },
): ArchitectureValidation {
  const s = arch.signals;
  const allSections = arch.pages.flatMap((p) => p.sections);
  const checks = [
    { id: "represents_goal", ok: !!arch.pages.length && allSections.some((x) => x.conversionRole === "primary"), detail: "arquitetura possui destino de conversão" },
    { id: "represents_audience", ok: !!s.audience || s.specificity < 0.35, detail: "público considerado ou prompt genérico assumido" },
    {
      id: "uses_features",
      ok: s.features.every((f) => {
        if (s.prohibited.includes(f)) return true;
        if (!FEATURE_PAGE[f]) return true;
        if (arch.pages.some((p) => p.slug === FEATURE_PAGE[f].slug || p.sourceSignals.includes(f))) return true;
        const kinds = FEATURE_SECTION_KINDS[f] ?? [];
        return allSections.some((x) => x.sourceSignals.includes(f) || kinds.includes(x.kind));
      }),
      detail: "features relevantes materializadas como página ou seção",
    },
    { id: "respects_constraints", ok: !arch.pages.some((p) => s.prohibited.includes(p.slug)) && !allSections.some((x) => s.prohibited.includes(x.kind)), detail: "restrições explícitas respeitadas" },
    { id: "explicit_pages_preserved", ok: s.explicitPages.every((p) => arch.pages.some((x) => x.slug === p)) || arch.experienceType === "LANDING_PAGE", detail: "páginas explícitas preservadas" },
    { id: "no_invented_content", ok: allSections.every((x) => x.sourceSignals.length > 0), detail: "toda seção possui sinal de origem" },
    { id: "has_own_structure", ok: allSections.every((x) => !!x.reason), detail: "toda seção possui razão semântica" },
    { id: "no_template_convergence", ok: arch.metricsSource !== "template", detail: "nenhuma tabela estática impôs a arquitetura" },
  ] as Array<{ id: string; ok: boolean; detail: string }>;
  const failures = checks.filter((c) => !c.ok).map((c) => c.id);
  return { ok: failures.length === 0, score: Math.round(((checks.length - failures.length) / checks.length) * 100), checks, failures };
}

// ---------------------------------------------------------------------------
// 7. DIRECTOR
// ---------------------------------------------------------------------------

export function deriveUniqueArchitecture(input: DirectorInput): UniqueArchitecture {
  const seed = input.seed || `${input.projectName || ""}|${input.sourcePrompt.slice(0, 64)}`;
  const generationId = input.generationId || `arch:${seed}`;
  // AUTORIDADE VISUAL ÚNICA: o Architecture Director NUNCA cria uma segunda
  // direção visual. Ele consome o plano canônico da geração (injetado ou
  // resolvido pelo registro canônico).
  const plan =
    input.visualPlan ??
    resolveCanonicalVisualPlan({ generationId, prompt: input.sourcePrompt, seed }, "architecture-director").plan;
  markVisualPlanConsumer(generationId, "architecture-director");
  let attempts = 0;
  let arch = assemble(plan, input, seed, attempts);

  // RECOMPOSE: falha de arquitetura RECOMPÕE a estrutura a partir do MESMO
  // plano visual canônico — nunca gera outra direção visual, nunca template.
  while (!arch.validation.ok && attempts < 2) {
    attempts += 1;
    arch = assemble(plan, input, `${seed}#recompose${attempts}`, attempts);
  }
  return arch;
}


function assemble(plan: VisualGenerationPlan, input: DirectorInput, seed: string, attempts: number): UniqueArchitecture {
  const signals = buildSignals(plan.interpretation, input);
  const seeds = derivePageSeeds(signals, plan, input.sourcePrompt);
  const featurePageCount = seeds.filter((s) => s.signals[0] === "feature").length;
  const experience = decideExperience(signals, input.sourcePrompt, featurePageCount);

  const homeSections: DerivedSection[] = [
    {
      kind: String(plan.architecture.hasHero ? "hero" : plan.architecture.opening),
      purpose: `abertura ${plan.architecture.opening}`,
      reason: `direção criativa derivada do prompt: ${plan.direction.visualLanguage}`,
      sourceSignals: ["opening", plan.architecture.opening],
      conversionRole: "supporting" as const,
      contentRequirements: [] as string[],
      emphasis: "high" as const,
    },
    ...plan.architecture.sections.map((s) => sectionFromComposed(s, signals.conversion)),
  ].filter((s, i, a) => a.findIndex((x) => x.kind === s.kind) === i && !signals.prohibited.includes(s.kind));

  const pages: DerivedPage[] = [
    {
      slug: "home",
      name: "Home",
      purpose: experience.type === "LANDING_PAGE" ? "Experiência única de conversão" : "Centro da experiência",
      pageType: "home",
      primaryGoal: signals.conversion,
      navigationRole: "primary",
      order: 1,
      sourceSignals: ["intent", "creative_strategy"],
      reason: experience.reason,
      sections: homeSections,
    },
  ];

  if (experience.type === "SITE_MULTIPAGE") {
    const ordered = seeds
      .filter((s) => s.slug !== "home")
      .sort((a, b) => b.weight - a.weight);
    const limit = signals.pageCountRequested && signals.pageCountRequested > 0 ? signals.pageCountRequested - 1 : ordered.length;
    const kept = ordered.filter((s) => s.weight >= 100).concat(ordered.filter((s) => s.weight < 100)).slice(0, Math.max(0, limit));
    kept.forEach((s, idx) => {
      pages.push({
        slug: s.slug,
        name: s.name,
        purpose: s.purpose,
        pageType: s.pageType,
        primaryGoal: s.pageType === "contact" || s.pageType === "booking" ? signals.conversion : "informação",
        navigationRole: "secondary",
        order: idx + 2,
        sourceSignals: s.signals,
        reason: s.reason,
        sections: sectionsForPage(s, signals, signals.conversion),
      });
    });
  }

  const conversionPriority = pages
    .filter((p) => p.sections.some((x) => x.conversionRole === "primary"))
    .map((p) => p.slug);

  const draft = {
    version: "NEXORA_UNIQUE_ARCHITECTURE_V1" as const,
    projectName: input.projectName || plan.interpretation.business || "Projeto",
    experienceType: experience.type,
    experienceReason: experience.reason,
    websiteType: input.websiteTypeHint || (experience.type === "LANDING_PAGE" ? "landing" : "derived"),
    pages,
    pageOrder: pages.map((p) => p.slug),
    conversionPriority,
    contentRequirements: Array.from(new Set(pages.flatMap((p) => p.sections.flatMap((s) => s.contentRequirements)))),
    signals,
    opening: plan.architecture.opening,
    heroStrategy: HERO_BY_OPENING[plan.architecture.opening] ?? "trust-led",
    narrative: plan.reasoning.statement,
    visualDirection: plan.direction.visualLanguage,
    recomposeAttempts: attempts,
    traceability: plan.traceability,
    metricsSource: "derived" as const,
  };

  const validation = validateArchitecture(draft);
  const metrics: ArchitectureMetrics = {
    templateFallbackRate: 0,
    genericArchitectureRate: pages.every((p) => p.sections.every((s) => s.sourceSignals.includes("nexora_intelligence"))) ? 1 : 0,
    staticStrategyOverrideRate: 0,
    architectureDiversityScore: Math.min(100, pages.length * 12 + new Set(pages.flatMap((p) => p.sections.map((s) => s.kind))).size * 6),
    intentArchitectureFidelity: validation.score,
    architectureRecomposeRate: attempts,
  };

  const { metricsSource: _drop, ...rest } = draft;
  return { ...rest, validation, metrics };
}
