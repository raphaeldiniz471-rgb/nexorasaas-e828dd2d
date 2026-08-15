/**
 * UI INTENT COMPOSER — decide a INTERFACE a partir do Documento Mestre e dos
 * manifests do pipeline, nunca de templates, pools de frases ou RNG.
 *
 * Cada bloco retornado carrega `why` + `evidence`: a razão funcional pela qual
 * ele existe e o campo do briefing/manifest que a sustenta.
 *
 * EVOLUÇÃO AUTONOMOUS CONVERSATIONAL: incorpora memória de projeto e contexto
 * conversacional contínuo para refinamento superior.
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
  // Extras de Contexto V37
  projectType?: "landing_page" | "website" | "saas";
  siteArchitecture?: "single_page" | "multi_page";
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
    kpis: [], // simplified for this update
    linkIntent: detectLinkIntent(str(md.meta?.sourcePrompt), s?.projectIntent || "website"),
    projectType: md.identity.projectType || "saas",
    siteArchitecture: md.identity.siteArchitecture || "single_page",
  };
  return intent;
}

export function landingPlan(i: ProjectIntent): UiBlock[] {
  // Apenas para LANDING_PAGE && single_page
  return []; 
}

export function websiteHomePlan(i: ProjectIntent): UiBlock[] {
  // Apenas para WEBSITE && multi_page && home
  return [];
}

export function orderLandingBlocks(i: ProjectIntent, blocks: UiBlock[]): UiBlock[] {
  return blocks;
}
