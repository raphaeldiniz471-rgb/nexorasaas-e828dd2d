/**
 * UI INTENT COMPOSER — V17 (Content Architecture & Narrative Sovereignty)
 *
 * O briefing determina a narrativa, que determina a estrutura.
 */
import { detectLinkIntent, type LinkIntent } from "./link-intent-contract";
import { type CreativeConstraints, CARD_FAMILY } from "./creative-constraints";
import { type CompositionStrategy, COMPOSITION_FAMILIES } from "./composition-strategies-v14";
import { ContentArchitectureEngine, ContentArchitecture, ContentSection as V17ContentSection } from "./content-architecture-engine-v17.server";
import { CreativeThesis } from "./creative-thesis-engine-v15.server";
import { BusinessArchitecture } from "./business-fit-architect-v15.server";
import { BusinessContentGeneratorV17, BusinessContent } from "./business-content-generator-v17.server";


export type UiEvidence = { field: string; value: string };

export type ProjectIntent = {
  language?: string;
  theme?: string;
  sourcePrompt: string;
  name: string;
  slogan: string;
  goal: string;
  problem: string;
  audience: string;
  description: string;
  business: string;
  niche: string;
  modules: string[];
  automations: string[];
  ai: string[];
  integrations: string[];
  roles: string[];
  dashboards: string[];
  landingEnabled: boolean;
  landingElements: string[];
  styles: string[];
  palette: string;
  typography: string;
  entities: string[];
  kpis: string[];
  linkIntent: LinkIntent;
  category: string;
  constraints?: CreativeConstraints;
  composition?: CompositionStrategy;
};

export type UiBlock = {
  kind: string;
  title: string;
  why: string;
  evidence: UiEvidence[];
  items?: string[];
  props?: Record<string, unknown>;
  composition?: Partial<CompositionStrategy>;
};

export type StructuralIntent = {
  pagePurpose: "service_authority" | "product_led" | "conversion_led" | "storytelling" | "editorial" | "portfolio" | "catalog" | "local_business" | "restaurant" | "fitness" | "saas" | "corporate" | "creative" | "booking" | "marketplace" | "bento";
  informationDensity: "low" | "medium" | "high";
  storytellingNeed: "none" | "minimal" | "extensive";
  socialProofImportance: "low" | "medium" | "high";
  conversionPriority: "immediate" | "consultative" | "deferred";
  trustLevel: "standard" | "high";
  processImportance: "low" | "medium" | "high";
  strategy: CompositionStrategy;
};


const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
export const capUp = (t: string) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
export const stripDot = (t: string) => t.replace(/[.!?]+\s*$/, "");
export function joinPt(items: string[], max = 3): string {
  const l = items.slice(0, max).map((x) => x.toLowerCase().trim()).filter(Boolean);
  if (!l.length) return "";
  if (l.length === 1) return l[0];
  return `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}`;
}

/** Extrai a intenção real do projeto (Documento Mestre + manifests do spec). */
export function buildProjectIntent(spec: unknown): ProjectIntent | null {
  const s = spec as {
    projectIntent?: string;
    intention?: { intent?: string; goal?: string; audience?: string; business?: string; summary?: string; niche?: string };
    masterDocument?: {
      identity?: Record<string, unknown>;
      features?: { modules?: string[]; custom?: string };
      rules?: { automations?: string[]; ai?: string[] };
      integrations?: Array<{ service?: string }>;
      users?: { profiles?: Array<string | { name?: string; role?: string }> };
      dashboards?: Array<string | { name?: string; role?: string }>;
      landing?: { enabled?: boolean; elements?: string[] };
      branding?: { styles?: string[]; palette?: string; typography?: string };
      meta?: { sourcePrompt?: string | null };
    };
    entities?: Array<{ name: string }>;
    frontend?: { dashboards?: Array<{ widgets?: Array<{ kind: string; label?: string }> }> };
    productBlueprint?: { essentialModules?: Array<{ decision: string }> };
  } | null;

  const md = s?.masterDocument;
  if (!md?.identity) return null;
  const id = md.identity as Record<string, unknown>;
  const nameOf = (v: string | { name?: string; role?: string }) =>
    typeof v === "string" ? v : str(v?.name) || str(v?.role);

  const intent: ProjectIntent = {
    sourcePrompt: str(md.meta?.sourcePrompt),
    name: str(id.name),
    slogan: str(id.slogan) === "IA_GERA" ? "" : str(id.slogan),
    goal: str(id.goal),
    problem: str(id.problem),
    audience: str(id.audience),
    description: str(id.description),
    business: str(id.business),
    niche: str(id.niche) || str(id.type),
    category: str(s?.projectIntent || s?.intention?.intent || "website"),
    modules: (s?.productBlueprint?.essentialModules?.length
      ? s.productBlueprint.essentialModules.map((m) => m.decision)
      : (md.features?.modules ?? [])).filter(Boolean),
    automations: (md.rules?.automations ?? []).filter(Boolean),
    ai: (md.rules?.ai ?? []).filter(Boolean),
    integrations: (md.integrations ?? []).map((i) => str(i.service)).filter(Boolean),
    roles: (md.users?.profiles ?? []).map(nameOf).filter(Boolean),
    dashboards: (md.dashboards ?? []).map(nameOf).filter(Boolean),
    landingEnabled: md.landing?.enabled ?? (s?.intention?.intent === "application" || (s as any).projectIntent === "application" ? false : true),
    landingElements: (md.landing?.elements ?? []).filter(Boolean),
    styles: (md.branding?.styles ?? []).filter(Boolean),
    palette: str(md.branding?.palette),
    typography: str(md.branding?.typography),
    entities: (s?.entities ?? []).map((e) => e.name).filter(Boolean),
    kpis: (s?.frontend?.dashboards ?? [])
      .flatMap((d) => d.widgets ?? [])
      .filter((w) => w.kind === "kpi")
      .map((w) => str(w.label))
      .filter(Boolean),
    linkIntent: detectLinkIntent(str(md.meta?.sourcePrompt), s?.projectIntent || (s as any).projectIntent || "website"),
    constraints: (s as any).constraints,
  };

  const substance = [intent.goal, intent.problem, intent.description].filter(Boolean).length
    + (intent.modules.length ? 1 : 0);
  return substance >= 2 ? intent : null;
}

/** Derive strategy-based structural intent from Master Document data. */
/**
 * V16 — BUSINESS-MODEL COMPOSITION DERIVATION
 * A estratégia é derivada do briefing (posicionamento, público, objetivo, personalidade),
 * não do nicho. O nicho é apenas prior fraco.
 */
function applyBriefingSignals(base: CompositionStrategy, ctx: string, i: ProjectIntent): CompositionStrategy {
  const s: CompositionStrategy = { ...base };
  const has = (...k: string[]) => k.some((w) => ctx.includes(w));
  const applied: string[] = [];

  if (has("luxo", "luxury", "sofisticad", "alta gastronomia", "alto padrão", "premium", "boutique", "curadoria", "exclusiv")) {
    s.layoutMode = "editorial"; s.containerModel = "narrow"; s.gridModel = "1_column";
    s.densityModel = "low"; s.rhythmModel = "slow"; s.whitespaceModel = "spacious";
    s.heroComposition = "statement"; s.alignmentModel = "left"; s.typographyGeometry = "display_dominant";
    s.sectionComposition = "large_numbered"; s.mobileComposition = "typography_first";
    applied.push("LUX");
  }
  if (has("rápido", "rapida", "delivery", "popular", "barato", "low cost", "sem fiador", "jovem", "self-serve", "playful")) {
    s.layoutMode = "product_led"; s.containerModel = "wide"; s.gridModel = "3_column";
    s.densityModel = "high"; s.rhythmModel = "fast"; s.whitespaceModel = "compact";
    s.heroComposition = "split"; s.alignmentModel = "left"; s.sectionComposition = "horizontal_rail";
    s.mobileComposition = "horizontal_scroll";
    applied.push("VELOCITY");
  }
  if (has("familiar", "tradicional", "caseira", "acolhi", "infantil", "bairro")) {
    s.layoutMode = "storytelling"; s.containerModel = "standard"; s.gridModel = "2_column";
    s.densityModel = "medium"; s.rhythmModel = "balanced"; s.heroComposition = "centered";
    s.alignmentModel = "center"; s.visualFlow = "linear"; s.sectionComposition = "split";
    applied.push("HERITAGE");
  }
  if (has("visual", "imersiv", "galeria", "fashion", "sensorial", "festival", "revista", "moda")) {
    s.layoutMode = "immersive"; s.containerModel = "full_bleed"; s.gridModel = "freeform";
    s.heroComposition = "immersive"; s.imageComposition = "full_bleed"; s.visualFlow = "curated_scatter";
    s.mobileComposition = "full_bleed";
    applied.push("VISUAL");
  }
  if (has("minimalista", "sem cards", "não quero cards") || i.constraints?.density === "low") {
    s.densityModel = "low"; s.gridModel = "1_column"; s.sectionComposition = "typography";
    s.whitespaceModel = "spacious"; s.layoutMode = s.layoutMode === "immersive" ? "immersive" : "minimal";
    applied.push("MINIMAL");
  }
  if (has("catálogo", "catalogo", "técnico", "tecnico", "enterprise", "compliance", "auditoria", "relatórios", "transparência")) {
    s.layoutMode = "dense_information"; s.containerModel = "wide"; s.gridModel = "4_column";
    s.densityModel = "high"; s.rhythmModel = "dynamic"; s.whitespaceModel = "compact";
    s.sectionComposition = "list"; s.typographyGeometry = "body_centric";
    applied.push("DENSE");
  }
  if (has("storytelling", "doaç", "impacto", "missão", "não quero uma landing")) {
    s.layoutMode = "storytelling"; s.gridModel = "asymmetric_grid"; s.containerModel = "asymmetric";
    s.visualFlow = "staircase"; s.heroComposition = "editorial"; s.alignmentModel = "asymmetric";
    applied.push("NARRATIVE");
  }
  if (has("produto como protagonista", "showroom", "assinatura", "loja")) {
    s.layoutMode = "image_first"; s.heroComposition = "product_showcase"; s.imageComposition = "product_stage";
    s.gridModel = "masonry"; s.containerModel = "fluid";
    applied.push("PRODUCT_STAGE");
  }
  if (has("corporativ", "empresa", "contratos", "b2b")) {
    s.alignmentModel = "left"; s.containerModel = s.containerModel === "narrow" ? "standard" : s.containerModel;
    s.sectionComposition = s.sectionComposition === "typography" ? "split" : s.sectionComposition;
    s.rhythmModel = "balanced";
    applied.push("B2B");
  }

  s.id = applied.length ? `${base.id}::${applied.join("+")}` : base.id;
  return s;
}

export function deriveStructuralIntent(i: ProjectIntent): StructuralIntent {
  const ctx = `${i.goal} ${i.problem} ${i.business} ${i.niche} ${i.category} ${i.sourcePrompt}`.toLowerCase();
  
  let pagePurpose: StructuralIntent["pagePurpose"] = "saas";
  let strategy: CompositionStrategy = COMPOSITION_FAMILIES.PRODUCT_LED;

  if (ctx.includes("advogado") || ctx.includes("jurídico") || ctx.includes("lawyer")) {
    pagePurpose = "service_authority";
    strategy = COMPOSITION_FAMILIES.EDITORIAL;
  }
  else if (ctx.includes("restaurante") || ctx.includes("comida") || ctx.includes("restaurant")) {
    pagePurpose = "restaurant";
    strategy = COMPOSITION_FAMILIES.IMMERSIVE;
  }
  else if (ctx.includes("academia") || ctx.includes("gym") || ctx.includes("fitness")) {
    pagePurpose = "fitness";
    strategy = COMPOSITION_FAMILIES.PRODUCT_LED;
  }
  else if (ctx.includes("fotógraf") || ctx.includes("artista") || ctx.includes("portfolio")) {
    pagePurpose = "portfolio";
    strategy = COMPOSITION_FAMILIES.EDITORIAL;
  }
  else if (ctx.includes("marketplace")) {
    pagePurpose = "marketplace";
    strategy = COMPOSITION_FAMILIES.PRODUCT_LED;
  }
  else if (i.category === "saas") {
    pagePurpose = "saas";
    strategy = COMPOSITION_FAMILIES.PRODUCT_LED;
  }
  else {
    pagePurpose = "product_led";
    strategy = COMPOSITION_FAMILIES.PRODUCT_LED;
  }

  // Override by User Constraints if present
  if (i.constraints?.preferredPatterns?.includes("editorial")) {
    strategy = COMPOSITION_FAMILIES.EDITORIAL;
  }

  // V16: o briefing tem autoridade sobre o prior de nicho
  strategy = applyBriefingSignals(strategy, ctx, i);


  return {
    pagePurpose,
    informationDensity: i.modules.length > 5 ? "high" : "medium",
    storytellingNeed: i.problem ? "extensive" : "minimal",
    socialProofImportance: (i.audience || i.integrations.length > 0) ? "high" : "medium",
    conversionPriority: (i.goal.includes("venda") || ctx.includes("preço") || ctx.includes("plano")) ? "immediate" : "consultative",
    trustLevel: (pagePurpose === "service_authority" || (pagePurpose as string) === "corporate") ? "high" : "standard",
    processImportance: (i.automations.length > 0 || pagePurpose === "saas") ? "high" : "medium",
    strategy,
  };
}


/** Headline = objetivo do negócio; fallback = problema; fallback = slogan. */
export function heroCopy(i: ProjectIntent): { headline: string; sub: string; evidence: UiEvidence[] } {
  const ev: UiEvidence[] = [];
  let headline = "";
  if (i.goal) { headline = `${capUp(stripDot(i.goal))}.`; ev.push({ field: "identity.goal", value: i.goal }); }
  else if (i.problem) { headline = `${capUp(stripDot(i.problem))}? Resolvido.`; ev.push({ field: "identity.problem", value: i.problem }); }
  else if (i.slogan) { headline = `${capUp(stripDot(i.slogan))}.`; ev.push({ field: "identity.slogan", value: i.slogan }); }

  const parts: string[] = [];
  if (i.problem && i.goal) { parts.push(`${capUp(stripDot(i.problem))}.`); ev.push({ field: "identity.problem", value: i.problem }); }
  else if (i.description) { parts.push(`${capUp(stripDot(i.description))}.`); ev.push({ field: "identity.description", value: i.description }); }
  if (i.modules.length) {
    parts.push(`${i.name || "A plataforma"} reúne ${joinPt(i.modules, 3)} em um único painel${i.audience ? ` para ${i.audience.toLowerCase()}` : ""}.`);
    ev.push({ field: "features.modules", value: i.modules.slice(0, 3).join(", ") });
  }
  return { headline, sub: parts.filter(Boolean).join(" "), evidence: ev };
}

export function ctaCopy(i: ProjectIntent): { primary: string; secondary: string; title: string } {
  const primary = i.name ? `Começar com ${i.name}` : i.goal ? `Quero ${stripDot(i.goal).toLowerCase()}` : "Criar conta";
  const title = i.goal
    ? `Comece hoje a ${stripDot(i.goal).toLowerCase()}`
    : i.problem
      ? `Pare de ${stripDot(i.problem).toLowerCase()}`
      : i.name
        ? `${i.name} pronto para usar`
        : "Comece agora";
  const secondary = i.audience ? "Já tenho conta" : "Entrar";
  return { primary, secondary, title };
}

/**
 * LANDING PLAN V2 — Section Eligibility and Pattern Selection.
 */
export function landingPlan(i: ProjectIntent): UiBlock[] {
  const constraints = i.constraints || {};
  const isCardProhibited = constraints.prohibitedComponents?.some(c => CARD_FAMILY.includes(c));
  
  const si = deriveStructuralIntent(i);
  const blocks: UiBlock[] = [];
  const add = (b: UiBlock) => blocks.push(b);
  const cta = ctaCopy(i);

  // 1. SECTION ELIGIBILITY (Baseada na estratégia do StructuralIntent)
  
  // Benefits/Problem - Suprimido em portfolios visuais puros ou se cards forem proibidos e não houver alternativa
  if (i.problem && si.pagePurpose !== "portfolio") {
    const kind = isCardProhibited ? "editorial-text" : "benefits";
    add({
      kind,
      title: i.audience ? `O que muda na rotina de ${i.audience.toLowerCase()}` : `O fim de ${stripDot(i.problem).toLowerCase()}`,
      why: "problema principal declarado precisa de endereçamento antes da solução",
      evidence: [{ field: "identity.problem", value: i.problem }],
      items: i.modules.length ? i.modules.slice(0, 6).map((m) => `${capUp(m)} sem retrabalho`) : undefined,
    });
  }

  // Features - Suprimido em restaurantes (usa cardápio/cards no lugar)
  if (i.modules.length && si.pagePurpose !== "restaurant") {
    const kind = isCardProhibited ? "editorial-grid" : "features";
    add({
      kind,
      title: i.modules.length > 3 ? `${i.modules.length} módulos que sustentam a operação` : `${joinPt(i.modules, 3)} em um só lugar`,
      why: "cada módulo escolhido na entrevista precisa estar visível na oferta",
      evidence: i.modules.map((m) => ({ field: "features.modules", value: m })),
      items: i.modules.map((m) => `Módulo de ${m.toLowerCase()}`),
    });
  }

  // Process/How-it-works - Relevante para SaaS e Serviços complexos
  if ((i.modules.length >= 2 || i.automations.length) && si.processImportance !== "low") {
    add({
      kind: "how-it-works",
      title: i.goal ? `Como ${stripDot(i.goal).toLowerCase()} na prática` : "O fluxo operacional, ponta a ponta",
      why: "fluxo operacional derivado da sequência de módulos/automações",
      evidence: i.modules.slice(0, 3).map(m => ({ field: "features.modules", value: m })),
      items: (i.modules.length >= 2 ? i.modules.slice(0, 4) : i.automations.slice(0, 4)).map((m, idx) => `${idx + 1}. ${capUp(m)}`),
    });
  }

  // Visual/Catalog - Específico para restaurantes e portfolios
  if (si.pagePurpose === "restaurant" || si.pagePurpose === "portfolio") {
    if (!isCardProhibited) {
      add({
        kind: "cards",
        title: si.pagePurpose === "restaurant" ? "Pratos e Experiência" : "Projetos Selecionados",
        why: "negócios visuais exigem vitrine de conteúdo",
        evidence: [{ field: "pagePurpose", value: si.pagePurpose }],
      });
    } else {
      add({
        kind: "gallery",
        title: si.pagePurpose === "restaurant" ? "Nossa Cozinha" : "Galeria de Projetos",
        why: "alternativa a cards em contextos visuais",
        evidence: [{ field: "pagePurpose", value: si.pagePurpose }],
      });
    }
  }

  // Integrations - Apenas se existirem
  if (i.integrations.length) {
    add({
      kind: "integrations",
      title: `Conecta com ${joinPt(i.integrations, 3)}`,
      why: "integrações selecionadas na entrevista",
      evidence: i.integrations.map((s) => ({ field: "integrations", value: s })),
      items: i.integrations.map((s) => `Integração com ${s}`),
    });
  }

  // Social Proof - Relevância aumentada em Trust alto
  if (i.audience || si.socialProofImportance === "high") {
    const kind = isCardProhibited ? "editorial-testimonials" : "testimonials";
    add({
      kind,
      title: `Quem já usa: ${i.audience?.toLowerCase() || "Nossos clientes"}`,
      why: "público-alvo declarado sustenta a prova social",
      evidence: [{ field: "identity.audience", value: i.audience || "global" }],
    });
  }

  // Pricing - Condicional a intenção de venda/business model
  const wantsPricing = /assinatura|mensal|plano|saas|recorr|pre[çc]o/i.test(`${i.business} ${i.landingElements.join(" ")} ${i.sourcePrompt}`);
  if (wantsPricing || si.pagePurpose === "saas") {
    const kind = isCardProhibited ? "pricing-table" : "pricing";
    add({
      kind,
      title: i.business ? `Planos para ${stripDot(i.business).toLowerCase()}` : "Planos e preços",
      why: "modelo de cobrança declarado ou inerente ao SaaS",
      evidence: [{ field: "business", value: i.business || "saas" }],
    });
  }

  // FAQ - Suprimido em landing minimalistas/portfolios
  if (si.storytellingNeed === "extensive" || si.pagePurpose === "saas") {
    add({
      kind: "faq",
      title: "Dúvidas antes de começar",
      why: "objeções precisam de resposta antes da conversão",
      evidence: [{ field: "storytellingNeed", value: si.storytellingNeed }],
      items: faqFromIntent(i),
    });
  }

  // Final CTA - Apenas se houver intenção de link
  if (i.linkIntent.intentDetected) {
    add({
      kind: "cta",
      title: cta.title,
      why: "conversão para o objetivo declarado via intenção de link",
      evidence: [{ field: "identity.goal", value: i.goal || i.name }],
    });
  }

  return orderLandingBlocks(i, blocks, si);
}

/**
 * ORDER LANDING BLOCKS V2 — Pattern Selection & Contextual Priority.
 */
export function orderLandingBlocks(i: ProjectIntent, blocks: UiBlock[], si?: StructuralIntent): UiBlock[] {
  const currentSi = si || deriveStructuralIntent(i);
  const strategy = currentSi.strategy;
  
  // 1. Definição de Pesos Base baseados na CompositionStrategy
  const baseWeights: Record<string, number> = {
    benefits: strategy.layoutMode === 'editorial' ? 150 : 100,
    "editorial-text": strategy.layoutMode === 'editorial' ? 50 : 100,
    features: strategy.layoutMode === 'product_led' ? 120 : 200,
    "editorial-grid": strategy.layoutMode === 'editorial' ? 120 : 200,
    cards: strategy.layoutMode === 'immersive' ? 50 : 250,
    gallery: strategy.layoutMode === 'immersive' ? 80 : 250,
    "how-it-works": strategy.rhythmModel === 'slow' ? 300 : 200,
    timeline: 400,
    integrations: 500,
    metrics: strategy.densityModel === 'high' ? 300 : 600,
    stats: 700,
    testimonials: strategy.alignmentModel === 'center' ? 150 : 800,
    "editorial-testimonials": strategy.layoutMode === 'editorial' ? 150 : 800,
    pricing: strategy.densityModel === 'high' ? 400 : 900,
    "pricing-table": strategy.densityModel === 'high' ? 450 : 900,
    faq: 950,
    cta: 999,
  };

  const weight: Record<string, number> = { ...baseWeights };

  // 2. PATTERN SELECTION E CREATIVE SOVEREIGNTY
  const constraints = i.constraints || {};
  
  // Respeito absoluto a restrições do usuário
  if (constraints.prohibitedPatterns?.includes("traditional_landing")) {
    weight.features += 500;
    weight.benefits += 400;
  }

  // 3. CONTEXTUAL PRIORITY (Composition-Aware)
  if (strategy.densityModel === 'low') {
    // Aumenta o gap entre as seções para forçar o ritmo
  }

  // 4. SHUFFLE DETERMINÍSTICO (Removido o jitter aleatório em favor da estratégia)
  const h32 = (s: string) => {
    let h = 2166136261 >>> 0;
    for (let j = 0; j < s.length; j++) { h ^= s.charCodeAt(j); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };
  const seed = h32(i.sourcePrompt);

  return blocks
    .map((b, idx) => {
      // Injeção da geometria da estratégia no bloco
      b.composition = {
        layoutMode: strategy.layoutMode,
        containerModel: strategy.containerModel,
        gridModel: strategy.gridModel,
        alignmentModel: strategy.alignmentModel,
      };
      
      return { b, w: (weight[b.kind] ?? 500) + ((seed + idx) % 10) };
    })
    .sort((x, y) => x.w - y.w)
    .map((x) => x.b);
}


/** FAQ derivado dos dados do projeto. */
export function faqFromIntent(i: ProjectIntent): string[] | undefined {
  const out: string[] = [];
  if (i.modules.length) out.push(`O ${i.name || "sistema"} cobre ${joinPt(i.modules, 4)}?`);
  if (i.integrations.length) out.push(`Consigo integrar com ${joinPt(i.integrations, 3)}?`);
  if (i.roles.length > 1) out.push(`Cada perfil (${joinPt(i.roles, 3)}) tem acesso separado?`);
  if (i.automations.length) out.push(`As automações (${joinPt(i.automations, 2)}) funcionam sozinhas?`);
  if (i.audience) out.push(`Serve para ${i.audience.toLowerCase()}?`);
  return out.length ? out : undefined;
}

/** CRUD blocks generation helper. */
export function crudBlocks(layout: string, title: string, entity?: string, intent?: ProjectIntent | null): UiBlock[] {
  const blocks: UiBlock[] = [];
  if (layout === "agenda" || layout === "calendar") {
    blocks.push({ kind: "calendar", title, why: "visualização temporal", evidence: [] });
  } else if (layout === "board") {
    blocks.push({ kind: "kanban", title, why: "fluxo de estágios", evidence: [] });
  } else if (layout === "cards") {
    const constraints = intent?.constraints;
    const isCardProhibited = constraints?.prohibitedComponents?.some(c => CARD_FAMILY.includes(c));
    if (isCardProhibited) {
      blocks.push({ kind: "gallery", title, why: "alternativa a vitrine visual (cards proibidos)", evidence: [] });
    } else {
      blocks.push({ kind: "cards", title, why: "vitrine visual", evidence: [] });
    }
  } else {
    blocks.push({ kind: "table", title, why: "gestão de dados tabular", evidence: [] });
  }
  return blocks;
}

/** Auth props helper. */
export function authProps(i: ProjectIntent | null, slug?: string, title?: string) {
  if (!i) return { title: title || "Entrar", features: [] };
  return {
    title: i.name || title,
    slogan: i.slogan || i.goal,
    features: i.modules.slice(0, 3),
    mode: slug === "signup" ? "signup" : "login"
  };
}

export type CrudLayout =
  | "agenda" | "board" | "map" | "timeline" | "wizard" | "cards" | "table" | "ops";

export function crudLayoutFor(entity: string, i?: ProjectIntent | null): { layout: CrudLayout; why: string } {
  const e = entity.toLowerCase();
  const prompt = (i?.sourcePrompt ?? "").toLowerCase();

  if (prompt.includes("calendário") || prompt.includes("agenda") || /agend|consulta|reserva|sess[aã]o|aula|visita|hor[áa]rio|evento|checkin/.test(e))
    return { layout: "agenda", why: "entidade é temporal: agendamento/ocupação por horário" };
  
  if (prompt.includes("funil") || prompt.includes("quadro") || prompt.includes("pipeline") || /lead|neg[óo]cio|oportunidade|proposta|pipeline|pedido|ordem|ticket|processo|etapa/.test(e))
    return { layout: "board", why: "entidade avança por estágios — quadro é a leitura natural" };
  
  if (prompt.includes("mapa") || prompt.includes("geográfico") || /im[óo]ve|entrega|rota|unidade|filial|endere[çc]o|local/.test(e))
    return { layout: "map", why: "entidade tem dimensão geográfica" };
  
  if (prompt.includes("catálogo") || prompt.includes("vitrine") || /produto|card[áa]pio|prato|servi[çc]o|pe[çc]a|item|cat[áa]logo|foto/.test(e))
    return { layout: "cards", why: "entidade é vitrine/catálogo visual — distribuição natural integrada ao conteúdo" };
  
  if (prompt.includes("histórico") || prompt.includes("linha do tempo") || /prontu[áa]rio|hist[óo]ric|evolu|vacina|log|auditor|manuten/.test(e))
    return { layout: "timeline", why: "entidade é cronológica e acumulativa" };
  
  if (prompt.includes("passo a passo") || prompt.includes("etapas") || /matr[íi]cula|contrato|cadastro|onboarding|admiss|inscri/.test(e))
    return { layout: "wizard", why: "entidade nasce de um processo em etapas" };
    
  return { layout: "table", why: "padrão para entidade de gestão" };
}
