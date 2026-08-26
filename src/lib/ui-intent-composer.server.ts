/**
 * UI INTENT COMPOSER — decide a INTERFACE a partir do Documento Mestre e dos
 * manifests do pipeline, nunca de templates, pools de frases ou RNG.
 */
import { detectLinkIntent, type LinkIntent } from "./link-intent-contract";
import {
  scopeRequirements,
  isComponentProhibited,
  type RequirementRuntime,
} from "./requirement-consumption.server";
import {
  homeStrategyFor,
  chooseOpening,
  detectGenericHomePattern,
} from "./home-composition-strategy.server";
import { buildDesignDirective, directiveTokens } from "./design-directive.server";
import { planSectionVisuals } from "./section-layout-engine.server";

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
  subnicho?: string;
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
  positioning?: string;
  sophistication?: string;
  mainOffer?: string;
  differentiators?: string[];
  valueProposition?: string;
  customerPains?: string[];
  customerDesires?: string[];
  objections?: string[];
  awarenessStage?: string;
  personality?: string[];
  tone?: string;
  // Contexto V37
  projectType?: "landing_page" | "website" | "saas";
  siteArchitecture?: "single_page" | "multi_page";
  websiteType?: string;
  pageBlueprints?: Array<{ slug: string; name: string; pageType: string; sections: string[]; primaryGoal: string; requirements?: string[] }>;
  currentPage?: string;
  /** V2.2 — requisitos consumidos pelo composer (fonte: Documento Mestre). */
  requirements?: Array<{ id: string; text: string; type: string; polarity: string; priority: string; status: string }>;
  architectureConflicts?: Array<Record<string, unknown>>;
};

export type UiBlock = {
  kind: string;
  title: string;
  why: string;
  evidence: UiEvidence[];
  items?: string[];
  props?: Record<string, unknown>;
  meta?: Record<string, any>;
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

export function buildProjectIntent(spec: unknown): ProjectIntent | null {
  const s = spec as any;
  const md = s?.masterDocument;
  if (!md?.identity) return null;
  const id = md.identity as Record<string, unknown>;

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
    modules: (() => {
      const raw = (md.features?.modules ?? []).filter(Boolean) as string[];
      const bpModules = s?.productBlueprint?.essentialModules as Array<{ module?: string; decision?: string }> | undefined;
      if (!bpModules?.length) return raw;
      const norm = (v: string) => String(v).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
      const allowed = new Set(bpModules.flatMap((m) => [norm(m.module ?? ""), norm(m.decision ?? "")]).filter(Boolean));
      const kept = raw.filter((m) => allowed.has(norm(m)));
      return kept.length ? kept : raw;
    })(),

    automations: (md.rules?.automations ?? []).filter(Boolean),
    ai: (md.rules?.ai ?? []).filter(Boolean),
    integrations: (md.integrations ?? []).map((i: any) => str(i.service)).filter(Boolean),
    roles: (md.users?.profiles ?? []).map((p: any) => (typeof p === "string" ? p : p.name)).filter(Boolean),
    dashboards: (md.dashboards ?? []).map((d: any) => (typeof d === "string" ? d : d.name)).filter(Boolean),
    landingEnabled: md.landing?.enabled ?? true,
    landingElements: (md.landing?.elements ?? []).filter(Boolean),
    styles: (md.branding?.styles ?? []).filter(Boolean),
    palette: str(md.branding?.palette),
    typography: str(md.branding?.typography),
    entities: (s?.entities ?? []).map((e: any) => e.name).filter(Boolean),
    kpis: [],
    linkIntent: detectLinkIntent(str(md.meta?.sourcePrompt), s?.projectIntent || "website"),
    projectType: md.identity.projectType || "saas",
    siteArchitecture: md.identity.siteArchitecture || "single_page",
    websiteType: md.identity.websiteType
      || (md.identity.projectType === "landing_page" ? "landing"
        : md.identity.projectType === "saas" ? "saas"
          : md.identity.projectType === "website" ? "institutional" : "custom"),
    pageBlueprints: md.siteArchitectureContract?.pageBlueprints || [],
    requirements: Array.isArray(md.requirements) ? md.requirements : [],
    architectureConflicts: md.siteArchitectureContract?.architectureConflicts || md.architectureConflicts || [],

    positioning: str(id.positioning) as any,
    sophistication: str(id.sophistication) as any,
    mainOffer: str(id.mainOffer),
    differentiators: (id.differentiators as string[]) || [],
    valueProposition: str(id.valueProposition),
    customerPains: (id.customerPains as string[]) || [],
    customerDesires: (id.customerDesires as string[]) || [],
    objections: (id.objections as string[]) || [],
    awarenessStage: str(id.awarenessStage) as any,
    personality: (md.branding?.personality as string[]) || [],
    tone: str(md.branding?.tone),
  };
  return intent;
}

export function heroCopy(i: ProjectIntent): { headline: string; sub: string; evidence: UiEvidence[] } {
  const ev: UiEvidence[] = [];
  
  // V37_FINAL: GENERIC_COPY Remediation
  // Force deeper semantic extraction from business description if mainOffer is missing.
  let headline = i.mainOffer ? capUp(stripDot(i.mainOffer)) : "";
  if (!headline && i.description) {
     const descWords = i.description.split(" ");
     if (descWords.length > 3) {
        headline = capUp(stripDot(descWords.slice(0, 5).join(" ")));
     }
  }
  if (!headline) headline = i.name || "NEXORA";

  let sub = i.description ? capUp(stripDot(i.description)) : "";
  
  // Anti-Cliché logic
  if (sub.toLowerCase().includes("soluções personalizadas") && i.goal) {
     sub = capUp(stripDot(i.goal));
  }

  return { headline, sub, evidence: ev };
}

/**
 * CTA contextual: nasce da ação real do negócio (agendar, comprar, orçar,
 * testar, falar) e do vocabulário do próprio briefing — nunca de um par fixo.
 */
export function ctaCopy(i: ProjectIntent): { primary: string; secondary: string; title: string } {
  const src = `${i.goal ?? ""} ${i.business ?? ""} ${i.niche ?? ""} ${(i.modules ?? []).join(" ")}`.toLowerCase();
  const has = (re: RegExp) => re.test(src);
  const noun = stripDot(i.goal || i.business || i.niche || "").trim();

  let primary = "Falar com a equipe";
  if (has(/agend|hor[áa]rio|consulta|reserva|marca[çc]/)) primary = "Agendar horário";
  else if (has(/compra|loja|produto|pedido|delivery|card[áa]pio/)) primary = "Ver e comprar";
  else if (has(/or[çc]amento|proposta|obra|projeto|reforma/)) primary = "Pedir orçamento";
  else if (has(/plano|assinatura|saas|plataforma|sistema|teste/)) primary = "Começar teste";
  else if (has(/curso|aula|turma|matr[íi]cula/)) primary = "Garantir vaga";
  else if (has(/visita|im[óo]vel|apartamento|casa/)) primary = "Agendar visita";

  const secondary = i.audience
    ? `Ver como funciona`
    : noun
      ? `Conhecer ${noun.split(" ").slice(0, 3).join(" ").toLowerCase()}`
      : "Saber mais";

  const title = i.goal
    ? capUp(stripDot(i.goal))
    : i.name
      ? `Fale com ${i.name}`
      : "Vamos conversar";

  return { primary, secondary, title };
}

/**
 * FAQ apenas quando o briefing traz dúvida real (preço, prazo, local,
 * atendimento, garantia). Sem informação, nenhuma pergunta é inventada.
 */
export function faqFromIntent(i: ProjectIntent): string[] | undefined {
  const q: string[] = [];
  const any = i as unknown as Record<string, unknown>;
  const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  if (s(any["pricing"]) || s(any["price"])) q.push("Como funcionam os valores?");
  if (s(any["address"]) || s(any["location"])) q.push("Onde vocês atendem?");
  if (s(any["hours"])) q.push("Quais são os horários de atendimento?");
  if ((i.modules ?? []).length) q.push("O que está incluído?");
  if (i.audience) q.push("Para quem é indicado?");
  return q.length ? q : undefined;
}


/**
 * NEXORA V1 — ARCHITECTURE COMPOSER.
 * Seleciona o compositor pelo `websiteType` + tipo da página atual.
 * `landingPlan()` deixa de ser compositor universal.
 */
const HEADING: Record<string, string> = {
  about: "Nossa história", services: "O que fazemos", gallery: "Galeria",
  portfolio: "Projetos", menu: "Cardápio", booking: "Agende seu horário",
  pricing: "Planos e preços", features: "Recursos", integrations: "Integrações",
  product: "O produto", blog: "Publicações", catalog: "Catálogo",
  team: "Nossa equipe", location: "Onde estamos", contact: "Fale conosco",
  auth: "Acesso", content: "Conteúdo",
};

const CTA_PAGES = ["home", "services", "pricing", "product", "booking", "contact", "catalog", "features"];

/** Composição de página interna coerente com sua finalidade (sem CTA universal). */
function composePageByBlueprint(i: ProjectIntent, slug: string): UiBlock[] {
  const bp = (i.pageBlueprints || []).find((p) => p.slug === slug);
  const pageType = bp?.pageType || "content";
  const rt = runtimeFor(i);
  const ev = [{ field: "siteArchitectureContract.pageBlueprints", value: slug }];
  const heroCheck = isComponentProhibited("hero", rt, slug);
  const blocks: UiBlock[] = [];

  if (!heroCheck.prohibited) {
    const opening = heroCheck.traditionalOnly
      ? chooseOpening(i.websiteType, { traditionalHeroProhibited: true }).kind
      : "hero";
    blocks.push({
      kind: opening,
      title: bp?.name || HEADING[pageType] || i.name,
      why: `abertura da página ${slug} (${pageType})`,
      evidence: ev,
    });
  }

  for (const sec of (bp?.sections || ["content"])) {
    if (sec === "hero" || sec === "cta") continue;
    if (isComponentProhibited(sec, rt, slug).prohibited) continue;
    blocks.push({
      kind: sec,
      title: HEADING[sec] || HEADING[pageType] || "Conteúdo",
      why: `seção derivada do blueprint (${pageType})`,
      evidence: ev,
    });
  }

  // CTA condicional: jornada, requisitos e tipo de página decidem — nunca um default global.
  if (CTA_PAGES.includes(pageType) && i.linkIntent?.intentDetected !== false && !isComponentProhibited("cta", rt, slug).prohibited) {
    blocks.push({
      kind: "cta",
      title: bp?.primaryGoal && bp.primaryGoal !== "informação" ? bp.primaryGoal : "Fale conosco",
      why: "conversão coerente com a jornada da página",
      evidence: ev,
    });
  }
  return blocks;
}

/** Runtime de requisitos derivado do Documento Mestre (fonte única). */
function runtimeFor(i: ProjectIntent): RequirementRuntime {
  const slugs = (i.pageBlueprints || []).map((p) => p.slug);
  return scopeRequirements((i.requirements || []) as any, slugs.length ? slugs : ["home"], i.sourcePrompt || "");
}

function allowed(kind: string, rt: RequirementRuntime, page: string): boolean {
  return !isComponentProhibited(kind, rt, page).prohibited;
}

/**
 * V3.0 — aplica a direção visual (forma de cada seção) sobre os blocos já
 * decididos pela arquitetura. Não altera nem reordena a arquitetura: só anexa
 * `meta.design`, consumido pelo renderer e pelo Design Quality Audit.
 */
export function applyDesignDirection(i: ProjectIntent, blocks: UiBlock[]): UiBlock[] {
  const directive = buildDesignDirective({
    sourcePrompt: i.sourcePrompt,
    styles: i.styles,
    niche: i.niche || i.business,
    websiteType: i.websiteType || (i.projectType === "landing_page" ? "landing" : "custom"),
    positioning: i.positioning,
  });
  const visuals = planSectionVisuals(blocks.map((b) => b.kind), directive);
  return blocks.map((b, idx) => ({
    ...b,
    meta: { ...(b.meta || {}), design: visuals[idx], designDirective: { tokens: directiveTokens(directive), directive } },
  }));
}

export function designDirectiveFor(i: ProjectIntent) {
  return buildDesignDirective({
    sourcePrompt: i.sourcePrompt,
    styles: i.styles,
    niche: i.niche || i.business,
    websiteType: i.websiteType || (i.projectType === "landing_page" ? "landing" : "custom"),
    positioning: i.positioning,
  });
}

export function composeSiteArchitecture(i: ProjectIntent): UiBlock[] {
  const wt = i.websiteType || (i.projectType === "landing_page" ? "landing" : "custom");
  const page = i.currentPage || "home";

  const blocks = wt === "landing" && page === "home"
    ? landingPlan({ ...i, websiteType: "landing", currentPage: "home" })
    : page !== "home"
      ? composePageByBlueprint(i, page)
      : wt === "dashboard"
        ? websiteHomePlan({ ...i, websiteType: "dashboard" })
        : websiteHomePlan(i);
  return applyDesignDirection(i, blocks);
}

export function landingPlan(i: ProjectIntent): UiBlock[] {
  // Roteamento arquitetural: landingPlan só compõe quando o site É uma landing.
  const wt = i.websiteType;
  if (wt && wt !== "landing") return composeSiteArchitecture(i);
  if (i.projectType === "website" && (i.currentPage === "home" || !i.currentPage)) return websiteHomePlan(i);
  if (i.projectType === "website" && i.currentPage && i.currentPage !== "home") {
    return composePageByBlueprint(i, i.currentPage);
  }

  const rt = runtimeFor(i);
  const blocks: UiBlock[] = [];
  if (allowed("hero", rt, "home")) {
    blocks.push({
      kind: "hero",
      title: i.mainOffer || i.name,
      why: "abertura de conversão da landing",
      evidence: [{ field: "identity.mainOffer", value: i.mainOffer || "" }],
    });
  }
  if (i.valueProposition) {
    blocks.push({
      kind: "benefits",
      title: i.valueProposition,
      why: "proposta de valor concentrada",
      evidence: [{ field: "identity.valueProposition", value: i.valueProposition }]
    });
  }

  if (i.modules.length) {
    blocks.push({
      kind: "features",
      title: "Recursos",
      why: "oferta concentrada",
      evidence: i.modules.map(m => ({ field: "features.modules", value: m })),
      items: i.modules.map(m => `Recurso ${m}`)
    });
  }

  if (allowed("cta", rt, "home")) {
    blocks.push({
      kind: "cta",
      title: "Comece agora",
      why: "conversão concentrada",
      evidence: [{ field: "identity.goal", value: i.goal }]
    });
  }

  return blocks;
}

const FLOW_TITLES: Record<string, string> = {
  identity: "Quem somos", "company-context": "Nosso contexto", capabilities: "Nossas competências",
  proof: "Provas e resultados", services: "Serviços", "institutional-content": "Informações institucionais",
  contact: "Fale conosco", "brand-positioning": "Posicionamento", "business-areas": "Áreas de atuação",
  scale: "Escala e capacidade", leadership: "Liderança", "institutional-info": "Governança",
  "visual-identity": "A casa", "signature-offerings": "Nossas assinaturas", "menu-highlights": "Destaques do cardápio",
  atmosphere: "Ambiente", experience: "A experiência", "location-reservation": "Reserve sua mesa",
  "creative-identity": "Identidade criativa", "selected-work": "Trabalhos selecionados",
  "project-exploration": "Explorar projetos", process: "Processo", about: "Sobre",
  "product-value": "Valor do produto", "product-experience": "Experiência do produto", workflow: "Fluxo de trabalho",
  integrations: "Integrações", pricing: "Planos", trust: "Segurança e confiança",
  navigation: "Navegação", overview: "Visão geral", data: "Dados", actions: "Ações", status: "Status",
  "contextual-modules": "Módulos", "brand-context": "A marca", categories: "Categorias",
  "featured-products": "Produtos em destaque", "product-discovery": "Descubra produtos",
  "filters-search": "Busca e filtros", "shopping-intent": "Comece a comprar", products: "Produtos",
  offers: "Ofertas", "purchase-path": "Finalize sua compra", "editorial-identity": "Linha editorial",
  "featured-content": "Destaques", "latest-content": "Publicações recentes", "authors-topics": "Autores e temas",
  "service-positioning": "Como atuamos", "service-categories": "Categorias de serviço", expertise: "Especialidade",
  context: "Contexto", benefits: "Benefícios", offer: "Oferta", "cta": "Vamos conversar",
};

const OPENING_WHY: Record<string, string> = {
  "editorial-intro": "abertura editorial (não-hero) definida pela estratégia do tipo de site",
  "split-intro": "abertura dividida entre discurso e prova visual",
  "product-showcase": "abertura demonstrando o produto",
  "visual-statement": "declaração visual como abertura",
  "navigation-led": "abertura conduzida pela navegação",
  "immersive-opening": "abertura imersiva sensorial",
  "content-first": "conteúdo como abertura",
  "contextual-intro": "introdução contextual do negócio",
  hero: "abertura principal",
};

/**
 * V2.2 — HOME orientada por websiteType + requirements + arquitetura + contexto.
 * Não existe mais estrutura universal hero > features > cta.
 */
export function websiteHomePlan(i: ProjectIntent): UiBlock[] {
  const rt = runtimeFor(i);
  const wt = i.websiteType || "custom";
  const heroCheck = isComponentProhibited("hero", rt, "home");
  const strategy = homeStrategyFor(wt);
  const opening = chooseOpening(wt, {
    heroProhibited: heroCheck.prohibited,
    traditionalHeroProhibited: heroCheck.traditionalOnly,
    businessSignal: i.niche,
  });

  const blocks: UiBlock[] = [{
    kind: opening.kind,
    title: i.mainOffer || i.valueProposition || i.name,
    why: OPENING_WHY[opening.kind] || opening.reason,
    evidence: [
      { field: "identity.websiteType", value: wt },
      { field: "composition.opening", value: opening.kind },
    ],
    meta: { openingKind: opening.kind, openingReason: opening.reason },
  }];

  const seen = new Set<string>([opening.kind]);
  for (const step of strategy.flow) {
    if (step === "hero" || seen.has(step)) continue;
    if (!allowed(step, rt, "home")) continue;
    seen.add(step);
    blocks.push({
      kind: step,
      title: FLOW_TITLES[step] || capUp(step.replace(/-/g, " ")),
      why: `etapa da narrativa arquitetural de ${wt}: ${strategy.rationale}`,
      evidence: [{ field: "identity.websiteType", value: wt }],
      items: step === "services" || step === "capabilities" || step === "business-areas"
        ? (i.modules.length ? i.modules : i.differentiators || [])
        : undefined,
    });
  }

  // Blocos derivados do PRODUTO (não do tipo de site): cada negócio revela
  // seções diferentes conforme módulos, automações, IA, papéis e dashboards.
  const productBlocks: Array<{ kind: string; field: string; value: string; items?: string[] }> = [];
  if (i.modules.length) productBlocks.push({ kind: "features", field: "features.modules", value: i.modules.join(", "), items: i.modules });
  if (i.automations.length) productBlocks.push({ kind: "workflow", field: "rules.automations", value: i.automations.join(", "), items: i.automations });
  if (i.ai.length) productBlocks.push({ kind: "ai-assist", field: "rules.ai", value: i.ai.join(", "), items: i.ai });
  if (i.integrations.length) productBlocks.push({ kind: "integrations", field: "integrations", value: i.integrations.join(", "), items: i.integrations });
  if (i.dashboards.length) productBlocks.push({ kind: "insights", field: "dashboards", value: i.dashboards.join(", "), items: i.dashboards });
  if (i.roles.length > 1) productBlocks.push({ kind: "roles", field: "users.profiles", value: i.roles.join(", "), items: i.roles });

  // Ordem determinística por identidade do negócio: evita template fixo.
  const seed = `${i.name}|${i.niche}|${i.audience}`;
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) % 100000;
  const ordered = productBlocks
    .map((b, idx) => ({ b, rank: (h + idx * 7 + b.kind.length * 13) % 97 }))
    .sort((a, z) => a.rank - z.rank)
    .map((x) => x.b);

  // Interleaving determinístico: o bloco do produto entra onde a narrativa
  // daquele negócio pede, não sempre no fim.
  for (const pb of ordered) {
    if (seen.has(pb.kind) || !allowed(pb.kind, rt, "home")) continue;
    seen.add(pb.kind);
    const block: UiBlock = {
      kind: pb.kind,
      title: FLOW_TITLES[pb.kind] || capUp(pb.kind.replace(/-/g, " ")),
      why: `seção exigida pelo próprio produto (${pb.field})`,
      evidence: [{ field: pb.field, value: pb.value }],
      items: pb.items,
    };
    const span = Math.max(1, blocks.length - 1);
    const at = 1 + ((h + pb.kind.length * 17 + (pb.items?.length ?? 0) * 5) % span);
    blocks.splice(at, 0, block);
  }


  // CTA nunca é automático: precisa de intenção e não pode estar restrito a outra página.

  const wantsCta = wt !== "dashboard" && i.linkIntent?.intentDetected !== false;
  if (wantsCta && allowed("cta", rt, "home") && !blocks.some((b) => b.kind === "cta")) {
    blocks.push({
      kind: "cta",
      title: FLOW_TITLES.cta,
      why: "conversão coerente com a jornada da home",
      evidence: [{ field: "identity.goal", value: i.goal }],
    });
  }

  return blocks;
}

/** Gate de validação da Home (detecta, não bloqueia cegamente). */
export function validateHomeComposition(i: ProjectIntent, blocks: UiBlock[]): {
  ok: boolean; issues: string[]; genericPattern: boolean;
} {
  const rt = runtimeFor(i);
  const kinds = blocks.map((b) => b.kind);
  const issues: string[] = [];
  const genericPattern = detectGenericHomePattern(kinds, i.websiteType);
  if (genericPattern) issues.push("generic_home_pattern");
  for (const k of kinds) {
    if (isComponentProhibited(k, rt, "home").prohibited) issues.push(`prohibited_component:${k}`);
  }
  if (!blocks.length) issues.push("empty_composition");
  return { ok: issues.length === 0, issues, genericPattern };
}


export function orderLandingBlocks(i: ProjectIntent, blocks: UiBlock[]): UiBlock[] {
  return blocks;
}

// Compatibilidade
export function authProps(i: ProjectIntent | null, slug: string, title: string) {
  return { title: title || "Acesso", subtitle: "Entre na sua conta" };
}

export function crudLayoutFor(entity: string, intent: ProjectIntent | null) {
  return { layout: "table", why: "padrão tabular" };
}

export function crudBlocks(layout: string, title: string, entity: string, intent: ProjectIntent | null): UiBlock[] {
  return [
    { kind: "page-header", title, why: "cabeçalho da página", evidence: [], props: {} },
    { kind: "table", title: "Registros", why: "tabela de dados", evidence: [], props: {} }
  ];
}
