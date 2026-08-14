/**
 * UI INTENT COMPOSER — V2 (Context-Aware Structural Generation)
 *
 * Eliminação do Planner Collapse (Root Cause D).
 * 
 * Agora utiliza STRUCTURAL_INTENT para derivar a composição
 * sem depender de pesos estáticos universais.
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
  // Metadata for structural intelligence
  category: string;
};

export type UiBlock = {
  kind: string;
  title: string;
  why: string;
  evidence: UiEvidence[];
  items?: string[];
  props?: Record<string, unknown>;
};

export type StructuralIntent = {
  pagePurpose: "service_authority" | "product_led" | "conversion_led" | "storytelling" | "editorial" | "portfolio" | "catalog" | "local_business" | "restaurant" | "fitness" | "saas" | "corporate" | "creative" | "booking" | "marketplace";
  informationDensity: "low" | "medium" | "high";
  storytellingNeed: "none" | "minimal" | "extensive";
  socialProofImportance: "low" | "medium" | "high";
  conversionPriority: "immediate" | "consultative" | "deferred";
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
  };

  const substance = [intent.goal, intent.problem, intent.description].filter(Boolean).length
    + (intent.modules.length ? 1 : 0);
  return substance >= 2 ? intent : null;
}

function deriveStructuralIntent(i: ProjectIntent): StructuralIntent {
  const ctx = `${i.goal} ${i.problem} ${i.business} ${i.niche} ${i.category}`.toLowerCase();
  
  let pagePurpose: StructuralIntent["pagePurpose"] = "saas";
  if (ctx.includes("advogado") || ctx.includes("jurídico")) pagePurpose = "service_authority";
  else if (ctx.includes("restaurante")) pagePurpose = "restaurant";
  else if (ctx.includes("academia")) pagePurpose = "fitness";
  else if (ctx.includes("fotógraf") || ctx.includes("artista")) pagePurpose = "portfolio";
  else if (ctx.includes("marketplace")) pagePurpose = "marketplace";
  else if (i.category === "saas") pagePurpose = "saas";
  else pagePurpose = "product_led";

  return {
    pagePurpose,
    informationDensity: i.modules.length > 5 ? "high" : "medium",
    storytellingNeed: i.problem ? "extensive" : "minimal",
    socialProofImportance: i.audience ? "high" : "medium",
    conversionPriority: i.goal.includes("venda") ? "immediate" : "consultative",
  };
}

export function landingPlan(i: ProjectIntent): UiBlock[] {
  const si = deriveStructuralIntent(i);
  const blocks: UiBlock[] = [];
  const add = (b: UiBlock) => blocks.push(b);

  // Strategy-driven block selection (Section Eligibility)
  if (i.problem && si.pagePurpose !== "portfolio") {
    add({ kind: "benefits", title: "O que resolvemos", why: "Endereçar problema", evidence: [] });
  }
  
  if (i.modules.length > 0 && si.pagePurpose !== "restaurant") {
    add({ kind: "features", title: "Funcionalidades", why: "Mostrar capacidades", evidence: [] });
  }

  if (si.pagePurpose === "restaurant") {
    add({ kind: "cards", title: "Cardápio Destaque", why: "Restaurante precisa de vitrine visual", evidence: [] });
  }

  if (si.socialProofImportance === "high") {
    add({ kind: "testimonials", title: "O que dizem", why: "Prova social", evidence: [] });
  }

  add({ kind: "cta", title: "Começar agora", why: "Conversão final", evidence: [] });

  return orderLandingBlocks(i, blocks, si);
}

export function orderLandingBlocks(i: ProjectIntent, blocks: UiBlock[], si: StructuralIntent): UiBlock[] {
  // Pattern selection based on StructuralIntent (Replaces weighted average)
  return blocks.sort((a, b) => {
    if (si.pagePurpose === "service_authority") {
      if (a.kind === "benefits") return -1;
      if (b.kind === "benefits") return 1;
    }
    return 0;
  });
}

// ... crudLayoutFor e faqFromIntent inalterados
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

export function faqFromIntent(i: ProjectIntent): string[] | undefined {
  const out: string[] = [];
  if (i.modules.length) out.push(`O ${i.name || "sistema"} cobre ${joinPt(i.modules, 4)}?`);
  if (i.integrations.length) out.push(`Consigo integrar com ${joinPt(i.integrations, 3)}?`);
  if (i.roles.length > 1) out.push(`Cada perfil (${joinPt(i.roles, 3)}) tem acesso separado?`);
  if (i.automations.length) out.push(`As automações (${joinPt(i.automations, 2)}) funcionam sozinhas?`);
  if (i.audience) out.push(`Serve para ${i.audience.toLowerCase()}?`);
  return out.length ? out : undefined;
}

export type CrudLayout =
  | "agenda" | "board" | "map" | "timeline" | "wizard" | "cards" | "table" | "ops";

export function crudLayoutFor(entity: string, i?: ProjectIntent | null): { layout: CrudLayout; why: string } {
  const v = `${entity} ${(i?.modules ?? []).join(" ")}`.toLowerCase();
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
