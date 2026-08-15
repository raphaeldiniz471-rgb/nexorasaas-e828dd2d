/**
 * UI INTENT COMPOSER — V23 (BUSINESS NATIVE EXPERIENCE SOVEREIGNTY)
 *
 * Business -> Experience -> Structure -> Geometry -> UI
 */
import { detectLinkIntent, type LinkIntent } from "./link-intent-contract";
import { type CreativeConstraints, CARD_FAMILY } from "./creative-constraints";
import { type CompositionStrategy, COMPOSITION_FAMILIES } from "./composition-strategies-v14";
import { ContentArchitectureEngine, ContentArchitecture, ContentSection as V17ContentSection } from "./content-architecture-engine-v17.server";
import { CreativeThesis } from "./creative-thesis-engine-v15.server";
import { BusinessArchitecture } from "./business-fit-architect-v15.server";
import { BusinessContentGeneratorV17, BusinessContent } from "./business-content-generator-v17.server";
import { BusinessContentArchitectureGenerator } from "./business-content-architecture.server";
import { deriveExperience } from "./experience-architecture-v23.server";
import { deriveGeometry } from "./geometric-composition-v23.server";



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
/**
 * LANDING PLAN V17 — Content-Driven Section Generation.
 * Substitui o modelo de sequência fixa por arquitetura de conteúdo narrativa.
 */
export function landingPlan(
  i: ProjectIntent, 
  thesis?: CreativeThesis, 
  business?: BusinessArchitecture
): UiBlock[] {
  // V23 — BUSINESS-NATIVE EXPERIENCE SOVEREIGNTY
  const nativeArch = BusinessContentArchitectureGenerator.generate(i);
  const exp = deriveExperience(nativeArch.businessModel);
  const geom = deriveGeometry(exp);
  
  // Fallback para motores legados se necessário, mas prioridade total ao V19
  const architecture = thesis && business 
    ? ContentArchitectureEngine.generate(i, thesis, business)
    : null;
    
  const contents = thesis && architecture
    ? BusinessContentGeneratorV17.generate(i, architecture, thesis)
    : null;

  return nativeArch.sections.map(section => {
    const content = contents?.find(c => c.sectionId === section.sectionId);
    
    // Mapeamento dinâmico baseado na V23 Experience Architecture
    let kind = "hero";
    const role = section.narrativeRole.toUpperCase();
    
    if (role === "HERO" || role === "VALUE" || role === "AWARENESS" || role === "ATMOSPHERE" || role === "AUTHORITY") kind = "hero";
    else if (role === "PROBLEM" || role === "RISK" || role === "BENEFITS") kind = "benefits";
    else if (role === "SOLUTION" || role === "DEMONSTRATION" || role === "MECHANISM" || role === "SIGNATURE EXPERIENCE" || role === "EXPERTISE") kind = "features";
    else if (role === "PROOF" || role === "TRUST" || role === "EXPERIENCE" || role === "CREDENTIALS") kind = "testimonials";
    else if (role === "ACTION" || role === "RESERVATION" || role === "TRIAL" || role === "CONSULTATION") kind = "cta";
    else if (role === "MENU" || role === "DISCOVERY" || role === "CATEGORIES") kind = "cards";
    else if (role === "LOCATION") kind = "map";

    return {
      kind,
      title: content?.headline || section.businessPurpose,
      why: `V23_SOVEREIGNTY: ${section.businessPurpose} | Role: ${section.narrativeRole}`,
      evidence: [
        { field: "narrativeRole", value: section.narrativeRole },
        { field: "emotionalGoal", value: section.emotionalObjective }
      ],
      items: section.informationRequired,
      props: {
        body: content?.body,
        cta: content?.cta,
        v23: {
          purpose: section.businessPurpose,
          emotionalObjective: section.emotionalObjective,
          conversionWeight: section.conversionContribution,
          geometry: geom
        }
      }
    };
  });
}


/**
 * ORDER LANDING BLOCKS V2 — Pattern Selection & Contextual Priority.
 */
export function orderLandingBlocks(i: ProjectIntent, blocks: UiBlock[], si?: StructuralIntent): UiBlock[] {
  // Na V17, a ordem já é determinada pela ContentArchitectureEngine.sort()
  // Mantemos a assinatura para compatibilidade, mas retornamos o array original.
  return blocks;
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
