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
  /** ORIGINAL_USER_PROMPT — prompt integral do usuário. */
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
      branding?: { styles?: string[]; palette?: string; typography?: string; personality?: string[]; tone?: string };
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
    // Fonte oficial = SaaS Blueprint Manifest (decisões já justificadas pelo
    // Product Reasoning Engine). Documento Mestre só quando não há blueprint.
    modules: (s?.productBlueprint?.essentialModules?.length
      ? s.productBlueprint.essentialModules.map((m) => m.decision)
      : (md.features?.modules ?? [])).filter(Boolean),

    automations: (md.rules?.automations ?? []).filter(Boolean),
    ai: (md.rules?.ai ?? []).filter(Boolean),
    integrations: (md.integrations ?? []).map((i) => str(i.service)).filter(Boolean),
    roles: (md.users?.profiles ?? []).map(nameOf).filter(Boolean),
    dashboards: (md.dashboards ?? []).map(nameOf).filter(Boolean),
    // NEXORA P5 — APPLICATION é funcional por padrão.
    // NEXORA P6 — WEBSITE STRICTURE: Para sites puros, se não houver substância (apenas nome/nicho), 
    // a landing nasce compacta para evitar "alucinação de seções".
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
    positioning: str(id.positioning),
    sophistication: str(id.sophistication),
    mainOffer: str(id.mainOffer),
    differentiators: (id.differentiators as string[]) || [],
    valueProposition: str(id.valueProposition),
    customerPains: (id.customerPains as string[]) || [],
    customerDesires: (id.customerDesires as string[]) || [],
    objections: (id.objections as string[]) || [],
    awarenessStage: str(id.awarenessStage),
    personality: (md.branding?.personality as string[]) || [],
    tone: str(md.branding?.tone),
  };

  const substance = [intent.goal, intent.problem, intent.description].filter(Boolean).length
    + (intent.modules.length ? 1 : 0);
  return substance >= 2 ? intent : null;
}

/** 
 * Headline = objetivo do negócio focado em RESULTADO; 
 * Fallback = descrição contextualizada;
 * Fallback = slogan premium.
 */
export function heroCopy(i: ProjectIntent): { headline: string; sub: string; evidence: UiEvidence[] } {
  const ev: UiEvidence[] = [];
  let headline = "";
  
  // NEXORA PREMIUM: Evitar frases genéricas. Usar verbos de ação e benefício real.
  if (i.mainOffer) {
    headline = capUp(stripDot(i.mainOffer));
    ev.push({ field: "identity.mainOffer", value: i.mainOffer });
  } else if (i.valueProposition) {
    headline = capUp(stripDot(i.valueProposition));
    ev.push({ field: "identity.valueProposition", value: i.valueProposition });
  } else if (i.goal) {
    const g = stripDot(i.goal).toLowerCase();
    headline = g.includes("gerenci") || g.includes("gestã") 
      ? `Eleve sua ${i.niche || "operação"} ao próximo nível.`
      : `${capUp(stripDot(i.goal))}.`;
    ev.push({ field: "identity.goal", value: i.goal });
  } else if (i.problem) {
    headline = `Diga adeus à ${stripDot(i.problem).toLowerCase()}.`;
    ev.push({ field: "identity.problem", value: i.problem });
  } else if (i.slogan) {
    headline = `${capUp(stripDot(i.slogan))}.`;
    ev.push({ field: "identity.slogan", value: i.slogan });
  } else {
    headline = `${i.name || "NEXORA"} — Inteligência aplicada ao seu negócio.`;
  }

  const parts: string[] = [];
  if (i.description) {
    parts.push(`${capUp(stripDot(i.description))}.`);
    ev.push({ field: "identity.description", value: i.description });
  }
  
  if (i.modules.length) {
    const modIntro = i.business ? `A solução completa para ${i.business.toLowerCase()}` : `Tudo o que você precisa`;
    parts.push(`${modIntro}: ${joinPt(i.modules, 3)} integrados em uma única plataforma premium.`);
    ev.push({ field: "features.modules", value: i.modules.slice(0, 3).join(", ") });
  }

  return { headline, sub: parts.filter(Boolean).join(" "), evidence: ev };
}

export function ctaCopy(i: ProjectIntent): { primary: string; secondary: string; title: string } {
  const niche = (i.niche || "").toLowerCase();
  
  // CTA PREMIUM: Contextualizado por nicho
  let primary = "Começar agora";
  if (niche.includes("barbearia") || niche.includes("salao")) primary = "Agendar Horário";
  else if (niche.includes("clinica") || niche.includes("medico")) primary = "Marcar Consulta";
  else if (niche.includes("curso") || niche.includes("escola")) primary = "Começar a Aprender";
  else if (niche.includes("restaurante")) primary = "Ver Cardápio";
  else if (niche.includes("academia")) primary = "Treinar Agora";
  else if (i.name) primary = `Testar ${i.name}`;

  const title = i.goal
    ? `Pronto para ${stripDot(i.goal).toLowerCase()}?`
    : i.name ? `Sua jornada com ${i.name} começa aqui.` : "Comece sua transformação hoje.";

  const secondary = "Saber mais";
  return { primary, secondary, title };
}


/**
 * LANDING DINÂMICA — a narrativa nasce da substância do projeto. Cada bloco
 * só entra quando existe evidência no Documento Mestre. A ordem segue o peso
 * narrativo (problema → solução → operação → prova → conversão), não um
 * template fixo de 9 seções.
 */
export function landingPlan(i: ProjectIntent): UiBlock[] {
  const blocks: UiBlock[] = [];
  const add = (b: UiBlock) => blocks.push(b);
  const cta = ctaCopy(i);

  if (i.customerPains?.length) {
    add({
      kind: "benefits",
      title: i.audience
        ? `O que muda na rotina de ${i.audience.toLowerCase()}`
        : `O fim de ${i.customerPains[0].toLowerCase()}`,
      why: "dores específicas do cliente declaradas no DNA precisam de alívio imediato",
      evidence: [{ field: "identity.customerPains", value: i.customerPains[0] }],
      items: i.customerPains.map((p) => capUp(p)),
    });
  } else if (i.problem) {
    add({
      kind: "benefits",
      title: i.audience
        ? `O que muda na rotina de ${i.audience.toLowerCase()}`
        : `O fim de ${stripDot(i.problem).toLowerCase()}`,
      why: "problema principal declarado na entrevista precisa ser endereçado antes da solução",
      evidence: [{ field: "identity.problem", value: i.problem }],
      items: i.modules.length
        ? i.modules.slice(0, 6).map((m) => `${capUp(m)} sem retrabalho nem planilha paralela`)
        : undefined,
    });
  }

  if (i.modules.length) {
    add({
      kind: "features",
      title: i.modules.length > 3
        ? `${i.modules.length} módulos que sustentam a operação`
        : `${joinPt(i.modules, 3)} em um só lugar`,
      why: "cada módulo escolhido na entrevista precisa estar visível na oferta",
      evidence: i.modules.map((m) => ({ field: "features.modules", value: m })),
      items: i.modules.map((m) => `Módulo de ${m.toLowerCase()}`),
    });
  }

  if (i.modules.length >= 2 || i.automations.length) {
    add({
      kind: "how-it-works",
      title: i.goal ? `Como ${stripDot(i.goal).toLowerCase()} na prática` : "O fluxo operacional, ponta a ponta",
      why: "fluxo operacional derivado da sequência de módulos/automações declaradas",
      evidence: [
        ...i.modules.slice(0, 4).map((m) => ({ field: "features.modules", value: m })),
        ...i.automations.slice(0, 2).map((a) => ({ field: "rules.automations", value: a })),
      ],
      items: (i.modules.length >= 2 ? i.modules.slice(0, 4) : i.automations.slice(0, 4))
        .map((m, idx) => `${idx + 1}. ${capUp(m)}`),
    });
  }

  if (i.automations.length) {
    add({
      kind: "timeline",
      title: `Automações que trabalham por você`,
      why: "automações declaradas justificam demonstrar o processo automatizado",
      evidence: i.automations.map((a) => ({ field: "rules.automations", value: a })),
      items: i.automations.map((a) => capUp(a)),
    });
  }

  if (i.ai.length) {
    add({
      kind: "cards",
      title: "Inteligência aplicada ao seu negócio",
      why: "recursos de IA pedidos na entrevista",
      evidence: i.ai.map((a) => ({ field: "rules.ai", value: a })),
      items: i.ai.map((a) => capUp(a)),
    });
  }

  if (i.integrations.length) {
    add({
      kind: "integrations",
      title: `Conecta com ${joinPt(i.integrations, 3)}`,
      why: "integrações selecionadas na entrevista",
      evidence: i.integrations.map((s) => ({ field: "integrations", value: s })),
      items: i.integrations.map((s) => `Integração com ${s}`),
    });
  }

  if (i.kpis.length) {
    add({
      kind: "metrics",
      title: "Os números que você passa a acompanhar",
      why: "KPIs materializados pelo Frontend Manifest",
      evidence: i.kpis.map((k) => ({ field: "frontend.dashboards.widgets.kpi", value: k })),
      items: i.kpis.slice(0, 6),
    });
  }

  if (i.roles.length > 1) {
    add({
      kind: "stats",
      title: `Acesso separado para ${joinPt(i.roles, 3)}`,
      why: "múltiplos perfis exigem explicar permissões e segurança de acesso",
      evidence: i.roles.map((r) => ({ field: "users.profiles", value: r })),
      items: i.roles.map((r) => `${capUp(r)} com permissões próprias`),
    });
  }

  if (i.audience) {
    add({
      kind: "testimonials",
      title: `Quem já usa: ${i.audience.toLowerCase()}`,
      why: "público-alvo declarado sustenta a prova social",
      evidence: [{ field: "identity.audience", value: i.audience }],
    });
  }

  const wantsPricing = /assinatura|mensal|plano|saas|recorr/i.test(`${i.business} ${i.landingElements.join(" ")}`)
    || i.landingElements.some((e) => /pre[çc]o|plano|pricing/i.test(e));
  add({
    kind: "pricing",
    title: i.business
      ? `Planos para ${stripDot(i.business).toLowerCase()}`
      : i.audience ? `Planos para ${i.audience.toLowerCase()}` : "Planos e preços",
    why: wantsPricing
      ? "modelo de cobrança/planos declarado na entrevista"
      : "produto entregue como SaaS por assinatura (camada MARKETING do contrato)",
    evidence: [{ field: i.business ? "identity.business" : "landing.model", value: i.business || "saas" }],
  });

  add({
    kind: "faq",
    title: i.audience ? `Dúvidas de ${i.audience.toLowerCase()}` : "Dúvidas antes de começar",
    why: "objeções do público declarado precisam de resposta antes da conversão",
    evidence: [{ field: "identity.audience", value: i.audience || i.niche }],
    items: faqFromIntent(i),
  });

  if (i.linkIntent.intentDetected) {
    add({
      kind: "cta",
      title: cta.title,
      why: "conversão para o objetivo declarado do negócio via intenção explícita de link",
      evidence: [{ field: "identity.goal", value: i.goal || i.name }],
    });
  }

  return orderLandingBlocks(i, blocks);
}

/**
 * Ordem da landing derivada do contexto do cliente — não é um template fixo.
 * O peso de cada bloco vem do que a entrevista enfatiza (dor, automações,
 * perfis, métricas, integrações, prova social). Conversão fica sempre no fim.
 */
/**
 * Ordem da landing derivada do contexto do cliente — não é um template fixo.
 * NEXORA PREMIUM: O ritmo narrativo agora é controlado pela substância do Business DNA.
 */
export function orderLandingBlocks(i: ProjectIntent, blocks: UiBlock[]): UiBlock[] {
  const ctx = `${i.goal ?? ""} ${i.problem ?? ""} ${i.business ?? ""} ${i.niche ?? ""} ${i.modules.join(" ")}`.toLowerCase();
  const has = (re: RegExp) => re.test(ctx);

  const weight: Record<string, number> = {
    benefits: 10,
    features: 20,
    "how-it-works": 30,
    timeline: 40,
    cards: 50,
    integrations: 60,
    metrics: 70,
    stats: 80,
    testimonials: 90,
    pricing: 900,
    faq: 950,
    cta: 999,
  };

  // NEXORA PREMIUM: Narrativa adaptativa baseada em prioridades estratégicas
  if (i.awarenessStage === "unaware" || i.awarenessStage === "problem") {
    weight.benefits = 5; // Focar em benefícios/problema primeiro
    weight.testimonials = 15;
  } else if (i.awarenessStage === "most_aware") {
    weight.pricing = 15; // Direto ao ponto
    weight.cta = 20;
  }

  if (has(/control|acompanh|evolu|indicador|m[ée]trica|desempenho|faturament|caixa/)) {
    weight.metrics = 15; // Mover métricas para o topo se for o foco principal
    weight.benefits = 25;
  }
  
  if (i.automations.length >= 2 || has(/autom|alerta|intelig[êe]ncia|ia\b|ai\b/)) {
    weight.cards = 22; // Mostrar inteligência/IA logo após benefícios
    weight.timeline = 35;
  }

  if (has(/agenda|pedido|reserva|check-in|venda/)) weight["how-it-works"] = 28;
  if (has(/plano|assinatura|recorr/)) weight.pricing = 400; // Trazer pricing antes se for SaaS puro

  return blocks
    .map((b, idx) => ({ b, idx, w: (weight[b.kind] ?? 500) + idx * 0.01 }))
    .sort((x, y) => x.w - y.w)
    .map((x) => x.b);
}



/** FAQ derivado dos dados do projeto — nunca banco de perguntas genérico. */
export function faqFromIntent(i: ProjectIntent): string[] | undefined {
  const out: string[] = [];
  if (i.modules.length) out.push(`O ${i.name || "sistema"} cobre ${joinPt(i.modules, 4)}?`);
  if (i.integrations.length) out.push(`Consigo integrar com ${joinPt(i.integrations, 3)}?`);
  if (i.roles.length > 1) out.push(`Cada perfil (${joinPt(i.roles, 3)}) tem acesso separado?`);
  if (i.automations.length) out.push(`As automações (${joinPt(i.automations, 2)}) funcionam sozinhas?`);
  if (i.audience) out.push(`Serve para ${i.audience.toLowerCase()}?`);
  return out.length ? out : undefined;
}

/**
 * CRUD DIRIGIDO PELA ENTIDADE — a estrutura da tela varia conforme a natureza
 * do dado (agenda, quadro, mapa, galeria, timeline, wizard, tabela), derivada
 * do nome da entidade e dos módulos do Documento Mestre.
 */
export type CrudLayout =
  | "agenda" | "board" | "map" | "timeline" | "wizard" | "cards" | "table" | "ops";

export function crudLayoutFor(entity: string, i?: ProjectIntent | null): { layout: CrudLayout; why: string } {
  const v = `${entity} ${(i?.modules ?? []).join(" ")}`.toLowerCase();
  const e = entity.toLowerCase();
  const prompt = (i?.sourcePrompt ?? "").toLowerCase();

  // SOBERANIA DO PROMPT: Decisão direta baseada em termos literais do usuário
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
  
  if (prompt.includes("pessoas") || prompt.includes("clientes") || /aluno|paciente|cliente|pet|tutor|h[óo]spede|colaborador|funcion[áa]rio|usu[áa]rio|membro/.test(e))
    return { layout: "cards", why: "entidade é pessoa: ficha e panorama antes da tabela" };
  
  if (prompt.includes("financeiro") || prompt.includes("fluxo") || /fatura|pagamento|lan[çc]amento|conta|financ|receita|despesa|estoque|invent/.test(v))
    return { layout: "table", why: "entidade financeira/contábil exige precisão tabular e filtros" };

  // APPLICATION_FRONTEND_REFERENCE: Inspiração para interfaces funcionais em Applications
  if (i?.sourcePrompt?.includes("APPLICATION")) {
    if (/tarefa|pend[êe]ncia|to-do|task/.test(e)) return { layout: "board", why: "tasks em application seguem o padrão de board/lista funcional da referência" };
    if (/resumo|dashboard|overview/.test(e)) return { layout: "ops", why: "dashboard funcional focado em operação (Summary/KPIs)" };
  }


    return { layout: "ops", why: "entidade é operacional-financeira: números antes da lista" };
  
  return { layout: "table", why: "entidade tabular sem semântica especializada" };

}

/** Sections do CRUD conforme o layout escolhido para a entidade. */
export function crudBlocks(
  layout: CrudLayout,
  title: string,
  entity: string | undefined,
  i?: ProjectIntent | null,
): UiBlock[] {
  const why = `estrutura derivada da natureza da entidade "${entity ?? title}"`;
  const ev: UiEvidence[] = [{ field: "entities", value: entity ?? title }];
  const B = (kind: string, t: string, data = true): UiBlock => ({
    kind, title: t, why, evidence: ev, ...(data && entity ? { props: { data: entity } } : {}),
  });
  const newLabel = `Novo ${title.toLowerCase()}`;
  switch (layout) {
    case "agenda":
      return [B("page-header", title), B("calendar", `Agenda de ${title.toLowerCase()}`), B("form", newLabel), B("table", `${title} confirmados`)];
    case "board":
      return [B("page-header", title), B("kanban", `Fluxo de ${title.toLowerCase()}`), B("filters", "Refinar visão", false), B("form", newLabel)];
    case "map":
      return [B("page-header", title), B("map", `Distribuição de ${title.toLowerCase()}`), B("cards", `${title} em destaque`), B("table", title)];
    case "timeline":
      return [B("page-header", title), B("timeline", `Histórico de ${title.toLowerCase()}`), B("table", `Registros de ${title.toLowerCase()}`), B("form", newLabel)];
    case "wizard":
      return [B("page-header", title), B("wizard", `Cadastro de ${title.toLowerCase()} em etapas`), B("table", `${title} em andamento`)];
    case "cards":
      return [B("page-header", title), B("cards", `Panorama de ${title.toLowerCase()}`), B("advanced-table", title), B("form", newLabel)];
    case "ops":
      return [B("page-header", title), B("metrics", `Resumo de ${title.toLowerCase()}`), B("advanced-table", title), B("filters", "Período e status", false)];
    default:
      return [
        B("page-header", title),
        B("filters", i?.roles.length ? "Filtros por perfil e período" : "Filtros", false),
        B("advanced-table", title),
        B("form", newLabel),
      ];
  }
}

/** Microcopy de autenticação a partir do branding/público do projeto. */
export function authProps(i: ProjectIntent | null, slug: string, title: string): Record<string, unknown> {
  if (!i) return { variant: slug || title };
  const isSignup = /signup|cadastro|criar/.test(slug);
  const isReset = /recuperar|reset|senha/.test(slug);
  return {
    variant: `${i.styles.join("-") || "brand"}|${slug || title}`,
    brand: i.name,
    tagline: i.slogan || i.goal,
    audience: i.audience,
    styles: i.styles,
    palette: i.palette,
    typography: i.typography,
    headline: isReset
      ? "Recupere seu acesso"
      : isSignup
        ? (i.audience ? `Crie sua conta — feito para ${i.audience.toLowerCase()}` : `Crie sua conta no ${i.name || "sistema"}`)
        : (i.name ? `Entrar no ${i.name}` : "Entrar"),
    support: i.modules.length ? `Acesso a ${joinPt(i.modules, 3)}` : i.description,
    why: "experiência de autenticação derivada de branding, público e módulos do Documento Mestre",
  };
}

/** Estado vazio contextual — nunca "Nenhum registro encontrado". */
export function emptyCopy(i: ProjectIntent | null, entity: string): string {
  const e = entity.toLowerCase();
  if (!i) return `Nenhum ${e} por aqui ainda.`;
  return `Nenhum ${e} cadastrado ainda${i.audience ? ` — comece pelo primeiro registro de ${i.audience.toLowerCase()}` : ""}.`;
}
