/**
 * UI INTENT COMPOSER — decide a INTERFACE a partir do Documento Mestre e dos
 * manifests do pipeline, nunca de templates, pools de frases ou RNG.
 */
import { detectLinkIntent, type LinkIntent } from "./link-intent-contract";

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
  pageBlueprints?: Array<{ slug: string; name: string; pageType: string; sections: string[]; primaryGoal: string }>;
  currentPage?: string;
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
    modules: (md.features?.modules ?? []).filter(Boolean),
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

export function ctaCopy(i: ProjectIntent): { primary: string; secondary: string; title: string } {
  // V37_FINAL: Intent-based CTAs
  const isPremium = i.positioning === "luxury" || i.positioning === "premium";
  return { 
    primary: isPremium ? "Descobrir experiência" : "Começar agora", 
    secondary: isPremium ? "Conhecer manifesto" : "Saber mais", 
    title: isPremium ? "Inicie sua jornada exclusiva" : "Pronto para começar?" 
  };
}


export function faqFromIntent(i: ProjectIntent): string[] | undefined {
  return ["Como funciona?"];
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
  const ev = [{ field: "siteArchitectureContract.pageBlueprints", value: slug }];
  const blocks: UiBlock[] = [{
    kind: "hero",
    title: bp?.name || HEADING[pageType] || i.name,
    why: `abertura da página ${slug} (${pageType})`,
    evidence: ev,
  }];

  for (const sec of (bp?.sections || ["content"])) {
    if (sec === "hero" || sec === "cta") continue;
    blocks.push({
      kind: sec,
      title: HEADING[sec] || HEADING[pageType] || "Conteúdo",
      why: `seção derivada do blueprint (${pageType})`,
      evidence: ev,
    });
  }

  // CTA condicional: jornada e tipo de página decidem, não um default global.
  if (CTA_PAGES.includes(pageType) && i.linkIntent?.intentDetected !== false) {
    blocks.push({
      kind: "cta",
      title: bp?.primaryGoal && bp.primaryGoal !== "informação" ? bp.primaryGoal : "Fale conosco",
      why: "conversão coerente com a jornada da página",
      evidence: ev,
    });
  }
  return blocks;
}

export function composeSiteArchitecture(i: ProjectIntent): UiBlock[] {
  const wt = i.websiteType || (i.projectType === "landing_page" ? "landing" : "custom");
  const page = i.currentPage || "home";

  if (wt === "landing") return landingPlan({ ...i, websiteType: "landing", currentPage: "home" });
  if (page !== "home") return composePageByBlueprint(i, page);
  if (wt === "dashboard") return composePageByBlueprint(i, "home");
  return websiteHomePlan(i);
}

export function landingPlan(i: ProjectIntent): UiBlock[] {
  // Roteamento arquitetural: landingPlan só compõe quando o site É uma landing.
  const wt = i.websiteType;
  if (wt && wt !== "landing") return composeSiteArchitecture(i);

  // WEBSITE HOME PROTECTION (Regra 4)
  if (i.projectType === "website" && i.siteArchitecture === "multi_page" && (i.currentPage === "home" || !i.currentPage)) {
    return websiteHomePlan(i);
  }


  // Multi-page internal page logic (V37.1)
  if (i.projectType === "website" && i.currentPage && i.currentPage !== "home") {
    return [
      {
        kind: "hero",
        title: i.name,
        why: "cabeçalho da página interna",
        evidence: [{ field: "identity.name", value: i.name }]
      },
      {
        kind: "features",
        title: "Conteúdo",
        why: "seção principal de conteúdo",
        evidence: [{ field: "identity.currentPage", value: i.currentPage }]
      },
      {
        kind: "cta",
        title: "Entre em contato",
        why: "conversão secundária",
        evidence: [{ field: "identity.goal", value: i.goal }]
      }
    ];
  }
  
  const blocks: UiBlock[] = [];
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
  
  blocks.push({
    kind: "cta",
    title: "Comece agora",
    why: "conversão concentrada",
    evidence: [{ field: "identity.goal", value: i.goal }]
  });
  
  return blocks;
}

export function websiteHomePlan(i: ProjectIntent): UiBlock[] {
  const blocks: UiBlock[] = [];
  
  // Decisão de NARRATIVA para Home de Website (V37 - Regra 4)
  // HOME ≠ LANDING PAGE (compositionMode = WEBSITE_EXPLORATION via page-composition-engine)
  blocks.push({
    kind: "hero",
    title: i.mainOffer || i.name,
    why: "promessa central do website",
    evidence: [{ field: "identity.mainOffer", value: i.mainOffer || "" }]
  });

  if (i.valueProposition) {
    blocks.push({
      kind: "benefits",
      title: i.valueProposition,
      why: "proposta de valor institucional",
      evidence: [{ field: "identity.valueProposition", value: i.valueProposition }]
    });
  }

  // Bloco de Descoberta (Serviços/Páginas)
  blocks.push({
    kind: "features",
    title: "Explore nossos serviços",
    why: "direcionamento para páginas internas",
    evidence: [{ field: "identity.projectType", value: "website" }],
    items: i.modules.length ? i.modules : ["Serviços", "Sobre nós", "Diferenciais", "Contato"]
  });

  if (i.differentiators?.length) {
    blocks.push({
      kind: "cards",
      title: "Por que a " + (i.name || "nossa marca") + "?",
      why: "autoridade e diferenciais",
      evidence: i.differentiators.map(d => ({ field: "identity.differentiators", value: d })),
      items: i.differentiators
    });
  }

  blocks.push({
    kind: "cta",
    title: "Conheça mais",
    why: "conversão de exploração",
    evidence: [{ field: "identity.goal", value: i.goal }]
  });
  
  return blocks;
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
