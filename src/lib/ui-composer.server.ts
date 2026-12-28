/**
 * UI COMPOSER — última camada antes do preview.
 * Garante que TODA página tenha seções renderizáveis, e que existam telas
 * essenciais (dashboard, perfil, notificações, configurações, integrações,
 * relatórios). Nenhum projeto chega ao Preview com placeholder.
 *
 * Categorias suportadas: crm, ecommerce, marketplace, erp, financial,
 * dashboard, saas (fallback).
 */
import type { SystemSpec } from "./system-spec.server";
import type { Blueprint, BlueprintPage } from "./system-blueprint.server";
import type { NichePack } from "./niche-library.server";
import type { FrontendDashboardManifest, FrontendManifest } from "./frontend-engine.server";
import type { RoleExperienceManifest } from "./role-experience-engine.server";
import { resolveNicheBlueprint, type NicheBlueprint } from "./saas-niche-blueprints";
import { pickNicheImages } from "./site-image-search.server";
import { generateNicheTestimonials, creationVariationSeed } from "./testimonials-generator";
import { decideArchitecture, architectureTokens, architectureKind, personalizeArchitecture, type Architecture } from "./design-architecture-engine";
import { buildProjectIntent, landingPlan, composeSiteArchitecture, validateHomeComposition, heroCopy, ctaCopy, stripDot, crudLayoutFor, crudBlocks, authProps, joinPt, capUp, type ProjectIntent, type UiBlock } from "./ui-intent-composer.server";
import {
  isMarketingSite,
  isWebsiteContentPage,
  contractForPage,
  fillToMinimum,
  dedupeSingletonSections,
  auditStructuralIntegrity,
  testimonialsTitleFor,
  type WebsitePageContract,
} from "./website-structural-contract.server";

import { matchHeroBackground } from "./hero-backgrounds";
import { runHeroIntelligence, type HeroStrategy } from "./ui/hero-intelligence.server";
import { detectLinkIntent, type LinkIntent } from "./link-intent-contract";


const lc = (s: any) => String(s || "").toLowerCase();
import { auditHeroQuality } from "./ui/hero-quality-auditor.server";
import { runComponentIntelligence, type ComponentStrategy } from "./ui/component-intelligence.server";
import { auditComponentQuality } from "./ui/component-quality-auditor.server";
import { runMotionIntelligence, type MotionStrategy as LegacyMotionStrategy } from "./ui/motion-intelligence.server";
import { auditMotionQuality } from "./ui/motion-quality-auditor.server";
import {
  getActiveCreativeBlueprint, setActiveCreativeBlueprint, getCreativeBlueprintFromSpec,
  activeLandingOrder, activeHeroCopy,
} from "./creative-blueprint";
import { applyCreativeDesign } from "./creative-design-bridge";
import type { CreativeDirectionDocument } from "./creative-director.server";
import { composePageStructure, type PageComposition } from "./page-composition-engine.server";
import { decideMotionStrategy, applyMotionToBlock, type MotionStrategy } from "./motion-strategy-engine.server";
import { decideArtDirection, applyArtDirectionToBlock } from "./art-direction-engine.server";
import { decideResponsiveStrategy, applyResponsiveToBlock } from "./responsive-intelligence-engine.server";
import { extractMasterDocument } from "./master-document-accessors";

function deriveBlocksForPage(page: BlueprintPage, spec: SystemSpec): UiBlock[] {
  const intent = buildProjectIntent(spec);
  if (!intent) return [];
  return composeSiteArchitecture({ ...intent, currentPage: (page as any)?.slug || intent.currentPage || "home" }) as unknown as UiBlock[];
}

/**
 * NEXORA V35 — Injeção de Soberania do Orchestrator no Composer.
 */
function injectCreativeOrchestration(spec: any, blocks: UiBlock[]): void {
  const creativeState = (spec as any).creativeState;
  if (!creativeState) return;

  // Propaga decisões do V35 para os blocos da UI antes do render
  blocks.forEach(block => {
    if (!block.meta) block.meta = {};
    block.meta.creativeIntent = creativeState.brief?.intentMap?.[block.kind] || creativeState.brief?.intentMap?.composition;
    block.meta.density = creativeState.brief?.visualStrategy?.density;
    
    // NEXORA V37 — Multi-page propagation
    block.meta.projectType = creativeState.brief?.projectType;
    block.meta.siteArchitecture = creativeState.brief?.siteArchitecture;
  });
}



/**
 * Erro lançado quando o UI Composer tenta tomar uma decisão criativa
 * (arquitetura, layout, hero, CTA, ordem de seções) existindo um Creative
 * Blueprint ativo — o Composer é APENAS executor.
 */
export class UiComposerCreativeDecisionError extends Error {
  readonly code = "UI_COMPOSER_CREATIVE_DECISION_DETECTED";
  constructor(what: string) {
    super(`UI_COMPOSER_CREATIVE_DECISION_DETECTED: o UI Composer tentou decidir "${what}" fora do Creative Blueprint`);
    this.name = "UiComposerCreativeDecisionError";
  }
}


/**
 * ÚNICA porta de arquitetura visual do Composer. Com Creative Blueprint ativo
 * devolve a decisão congelada do Creative Brain; sem blueprint (modo legado,
 * sem Documento Mestre) usa o motor de arquitetura diretamente.
 */
function resolveArch(
  what: string,
  legacy: () => { arch: Architecture; seed: string },
): { arch: Architecture; tokens: ReturnType<typeof architectureTokens> } {
  const bp = getActiveCreativeBlueprint();
  if (bp) {
    const arch = bp.designSystem.architecture;
    if (!arch) throw new UiComposerCreativeDecisionError(what);
    return { arch, tokens: (bp.designSystem.tokens as unknown as ReturnType<typeof architectureTokens>) ?? architectureTokens(arch) };
  }
  const l = legacy();
  const arch = personalizeArchitecture(l.arch, l.seed);
  return { arch, tokens: architectureTokens(arch) };
}


type Section = { kind: string; title?: string; data?: string; props?: Record<string, unknown> };

/** Bloqueio duro: UI sem fonte oficial (FrontendManifest / entidades reais). */
/**
 * CADEIA OFICIAL DE ORIGEM — toda página DEVE nascer de uma destas fontes:
 * Documento Mestre → Product Reasoning → Business Runtime → Frontend Manifest
 * → UI Composer (camada contratual R24) → Renderer.
 */
export const OFFICIAL_PAGE_ORIGINS = new Set([
  "master_document",
  "product_reasoning",
  "business_runtime",
  "frontend_manifest",
  "role_experience_manifest",
  "r24_contract_layer",
  "intelligent_media_library",
  "user_spec",
]);


export type PageOriginAudit = {
  total: number;
  approved: Array<{ slug: string; title: string; origin: string; agent: string; why: string; evidence: string[] }>;
  blocked: Array<{ slug: string; title: string; reasons: string[] }>;
};

/** CORREÇÃO 5/6 — valida e rastreia a origem de TODAS as páginas. */
export function auditPageOrigins(pages: BlueprintPage[]): PageOriginAudit {
  const approved: PageOriginAudit["approved"] = [];
  const blocked: PageOriginAudit["blocked"] = [];
  for (const p of pages) {
    const meta = ((p as { meta?: Record<string, unknown> }).meta ?? {}) as Record<string, unknown>;
    const origin = typeof meta.origin === "string" ? meta.origin : "";
    const why = typeof meta.why === "string" ? meta.why : "";
    const evidence = Array.isArray(meta.evidence) ? (meta.evidence as string[]) : [];
    const trace = meta.trace && typeof meta.trace === "object" ? (meta.trace as Record<string, unknown>) : null;
    const reasons: string[] = [];
    if (!origin) reasons.push("meta.origin ausente");
    else if (!OFFICIAL_PAGE_ORIGINS.has(origin)) reasons.push(`origem fora da cadeia oficial: ${origin}`);
    if (!trace) reasons.push("trace ausente");
    if (!why) reasons.push("why ausente");
    if (!evidence.length) reasons.push("evidence ausente");
    if (reasons.length) blocked.push({ slug: p.slug, title: p.title, reasons });
    else {
      approved.push({
        slug: p.slug,
        title: p.title,
        origin,
        agent: String((trace as Record<string, unknown>)?.origin ?? origin),
        why,
        evidence,
      });
    }
  }
  return { total: pages.length, approved, blocked };
}

export class UiCompositionBlockedError extends Error {
  readonly code = "UI_COMPOSITION_BLOCKED";
  constructor(message: string) {
    super(message);
    this.name = "UiCompositionBlockedError";
  }
}

/** RNG determinístico por seed — usado para variar landing entre gerações. */
function hashSeed(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function pick<T>(arr: readonly T[], rnd: () => number): T { return arr[Math.floor(rnd() * arr.length)]; }
function shuffled<T>(arr: readonly T[], rnd: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}


/**
 * Navegação e páginas essenciais NÃO são mais definidas por tabela fixa
 * por categoria (`EXPECTED_TABS`). Elas nascem dinamicamente do
 * FrontendManifest — que por sua vez deriva do Documento Mestre →
 * Project Architect → Feature Engine → Business Rules. Ver
 * `navigationFromManifest()` abaixo.
 */

function pickEntityByPatterns(patterns: RegExp[], entities: string[]): string | undefined {
  for (const p of patterns) {
    const hit = entities.find((e) => p.test(e));
    if (hit) return hit;
  }
  return entities[0];
}

/**
 * Materializa navegação + páginas essenciais a partir do FrontendManifest.
 * Cada item do sidebar (agregado entre perfis) vira uma entrada de navegação
 * agrupada por role de origem e uma página `list` sintética, quando ainda
 * não existir no blueprint.
 *
 * Retorna a lista mutada de navegação/páginas — o chamador substitui os
 * arrays no spec. Se `manifest` é null, ninguém injeta menus fixos: cai no
 * caminho de CRUD por entidade (mais abaixo em composeUI) que já cobre o
 * mínimo funcional.
 */
function applyNavigationFromManifest(
  manifest: FrontendManifest | null,
  spec: SystemSpec,
  pages: BlueprintPage[],
  bySlug: Map<string, BlueprintPage>,
  navSlugs: Set<string>,
  nav: Array<{ label: string; route: string; group?: string }>,
  entities: string[],
  norm: (s: string) => string,
): void {
  if (!manifest) return;

  // SCREENS → PÁGINAS (causa raiz de `frontend_manifest_pages_missing`):
  // o manifest declara telas de CRUD/auditoria por módulo (`screens`), mas
  // até aqui só a sidebar era materializada. Toda tela declarada vira página.
  const screenType = (kind: string): BlueprintPage["type"] =>
    kind === "dashboard" ? "dashboard"
    : kind === "list" || kind === "kanban" ? "list"
    : kind === "create" || kind === "edit" ? "form"
    : "detail";

  for (const sc of manifest.screens ?? []) {
    const slugKey = norm(sc.route);
    if (!slugKey || bySlug.has(slugKey)) continue;
    const originNorm = (sc.origin || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
    
    // Soberania do MD: a entidade deve ser validada contra o spec original.
    const entity = (originNorm && entities.find((e) => e.toLowerCase().replace(/[^a-z0-9]+/g, "").includes(originNorm)))
      ?? entities[0];

    const synth: BlueprintPage = {
      slug: slugKey,
      title: capUp(sc.title),
      type: screenType(sc.kind),
      module: entity,
      sections: [],
      meta: {
        origin: "frontend_manifest",
        sourceModule: sc.trace?.sourceModule ?? sc.origin,
        why: `tela "${sc.route}" (${sc.kind}) declarada em frontend_manifest.screens`,
        evidence: [`frontend_manifest.screens:${sc.route}`, `module:${sc.origin}`],
        trace: sc.trace ?? { origin: "frontend_manifest", sourceModule: sc.origin },
      },
    } as BlueprintPage;
    pages.push(synth);
    bySlug.set(slugKey, synth);
  }


  const sidebar = manifest.navigation?.sidebar ?? {};
  const roles = Object.keys(sidebar);
  if (!roles.length) return;


  // Agrupa por rota; primeiro role encontrado define o grupo humano.
  const seen = new Map<string, { label: string; route: string; role: string; origin: string }>();
  for (const role of roles) {
    for (const item of sidebar[role] ?? []) {
      const key = norm(item.route);
      if (!key) continue;
      if (!seen.has(key)) seen.set(key, { label: item.label, route: item.route, role, origin: item.origin });
    }
  }

  for (const { label, route, role, origin } of seen.values()) {
    const slugKey = norm(route);
    if (!navSlugs.has(slugKey)) {
      nav.push({ label, route, group: role });
      navSlugs.add(slugKey);
    }
    if (!bySlug.has(slugKey)) {
      // Escolhe entidade correspondente ao módulo de origem (fuzzy).
      const originNorm = origin.toLowerCase().replace(/[^a-z0-9]+/g, "");
      const entity = entities.find((e) => e.toLowerCase().replace(/[^a-z0-9]+/g, "").includes(originNorm))
        ?? pickEntityByPatterns([new RegExp(originNorm, "i")], entities);
      const type: BlueprintPage["type"] =
        slugKey === "dashboard" ? "dashboard"
        : slugKey === "configuracoes" || slugKey === "settings" ? "settings"
        : slugKey === "relatorios" || slugKey === "reports" ? "report"
        : "list";
      const synth: BlueprintPage = {
        slug: slugKey,
        title: label,
        type,
        module: entity,
        sections: [],
        meta: {
          origin: "frontend_manifest",
          sourceModule: origin,
          role,
          why: `rota "${route}" declarada no FrontendManifest para o perfil ${role}`,
          evidence: [`frontend_manifest.navigation.sidebar.${role}`, `module:${origin}`],
          trace: { origin: "frontend_manifest", chain: ["master_document", "product_reasoning", "business_runtime", "frontend_manifest"], sourceModule: origin },
        },
      };
      pages.push(synth);
      bySlug.set(slugKey, synth);
    }
  }


  // Sem garantias fixas: dashboard/configurações só existem se o
  // FrontendManifest (sidebar/dashboards) os declarar.
  for (const d of manifest.dashboards ?? []) {
    const slugKey = "dashboard";
    if (!bySlug.has(slugKey)) {
      const synth: BlueprintPage = {
        slug: slugKey, title: "Dashboard", type: "dashboard", module: entities[0], sections: [],
        meta: {
          origin: "frontend_manifest",
          sourceModule: d.role,
          why: `dashboard declarado no FrontendManifest para o perfil ${d.role}`,
          evidence: [`frontend_manifest.dashboards.${d.role}`],
          trace: { origin: "frontend_manifest", chain: ["master_document", "product_reasoning", "business_runtime", "frontend_manifest"], sourceModule: d.role },
        },
      } as BlueprintPage;
      pages.push(synth); bySlug.set(slugKey, synth);
    }
    if (!navSlugs.has(slugKey)) { nav.push({ label: "Dashboard", route: "/dashboard" }); navSlugs.add(slugKey); }
    break;
  }

  // Menu de perfil declarado no manifest (topbar.profileMenu) → páginas reais.
  for (const entry of manifest.navigation?.topbar?.profileMenu ?? []) {
    const slugKey = norm(entry);
    if (!slugKey || bySlug.has(slugKey)) continue;
    const synth: BlueprintPage = {
      slug: slugKey, title: entry, type: "settings",
      module: entities[0], sections: [],

      meta: {
        origin: "frontend_manifest",
        sourceModule: "navigation.topbar.profileMenu",
        why: `item de menu "${entry}" declarado no FrontendManifest`,
        evidence: [`frontend_manifest.navigation.topbar.profileMenu:${entry}`],
        trace: { origin: "frontend_manifest", chain: ["master_document", "product_reasoning", "business_runtime", "frontend_manifest"], sourceModule: "navigation.topbar.profileMenu" },
      },
    } as BlueprintPage;
    pages.push(synth); bySlug.set(slugKey, synth);
  }

  // Referências para o compilador não reclamar de vars não usadas em specs sem entidades.
  void spec;
}

/**
 * ROLE EXPERIENCE MATERIALIZATION — quando `spec.roleExperiences` existe,
 * ele é a FONTE OFICIAL da experiência por perfil. Materializa em blueprint
 * pages/navigation namespaced por role (`/${roleSlug}/...`) com meta
 * rastreável (role, sourceRoleExperience, sourceModule, sourceFeature,
 * sourceRule). O FrontendManifest passa a ser fonte intermediária.
 *
 * Idempotente: só cria pages/nav ainda inexistentes. Nunca sobrescreve
 * páginas já materializadas pela IA.
 */
function applyRoleExperiences(
  manifests: RoleExperienceManifest[] | undefined,
  pages: BlueprintPage[],
  bySlug: Map<string, BlueprintPage>,
  nav: Array<{ label: string; route: string; group?: string }>,
  navSlugs: Set<string>,
  entities: string[],
  norm: (s: string) => string,
): { rolesMaterialized: string[]; pagesAdded: number; navAdded: number } {
  if (!manifests || !manifests.length) return { rolesMaterialized: [], pagesAdded: 0, navAdded: 0 };
  let pagesAdded = 0;
  let navAdded = 0;
  const materialized: string[] = [];

  const humanize = (s: string) =>
    (s || "").replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).trim();

  for (const m of manifests) {
    const roleSlug = m.slug || "role";
    materialized.push(m.role);

    // 1) Dashboard exclusivo do perfil (nunca compartilhado).
    const dashSlug = `${roleSlug}/dashboard`;
    if (!bySlug.has(norm(dashSlug))) {
      const dashSections = m.dashboard && (m.dashboard.widgets?.length ?? 0) > 0
        ? dashboardFromManifest(m.dashboard, null, entities, `role:${roleSlug}`)
        : [];
      const dashPage: BlueprintPage = {
        slug: dashSlug,
        title: `Painel · ${humanize(m.role)}`,
        type: "dashboard",
        module: entities[0],
        sections: dashSections as BlueprintPage["sections"],
        meta: {
          role: m.role,
          roleSlug,
          sourceRoleExperience: m.role,
          origin: "role_experience_manifest",
          why: m.dashboard?.justification ?? `painel exclusivo do perfil ${m.role} declarado no RoleExperienceManifest`,
          evidence: [`role_experience_manifest.${m.role}.dashboard`, m.dashboard?.origin ?? "role_experience_engine"],
          trace: { origin: "role_experience_manifest", chain: ["master_document", "product_reasoning", "business_runtime", "frontend_manifest", "role_experience_manifest"], sourceRole: m.role },
          signature: m.signature,
        },
      };
      pages.push(dashPage);
      bySlug.set(norm(dashSlug), dashPage);
      pagesAdded++;
    }
    if (!navSlugs.has(norm(dashSlug))) {
      nav.push({ label: `Painel · ${humanize(m.role)}`, route: `/${dashSlug}`, group: m.role });
      navSlugs.add(norm(dashSlug));
      navAdded++;
    }

    // 2) Páginas exclusivas do perfil.
    for (const p of m.pages) {
      const slug = norm(p.route);
      if (!slug) continue;
      if (!bySlug.has(slug)) {
        const kind = (p.kind || "").toLowerCase();
        const type: BlueprintPage["type"] =
          kind === "dashboard" ? "dashboard"
          : kind === "form" || kind === "wizard" ? "form"
          : kind === "detail" ? "detail"
          : kind === "settings" ? "settings"
          : kind === "report" ? "report"
          : "list";
        const modId = (p.sourceModule ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "");
        const entity = entities.find((e) => e.toLowerCase().replace(/[^a-z0-9]+/g, "").includes(modId)) ?? entities[0];
        const synth: BlueprintPage = {
          slug: p.route.replace(/^\/+/, ""),
          title: p.title,
          type,
          module: entity,
          sections: [],
          meta: {
            role: m.role,
            roleSlug,
            sourceRoleExperience: m.role,
            sourceModule: p.sourceModule,
            sourceFeature: p.sourceFeature,
            sourceRule: p.sourceRule,
            origin: "role_experience_manifest",
            why: p.justification ?? `página "${p.title}" declarada no RoleExperienceManifest do perfil ${m.role}`,
            evidence: [
              `role_experience_manifest.${m.role}.pages:${p.route}`,
              p.sourceModule ? `module:${p.sourceModule}` : null,
              p.sourceFeature ? `feature:${p.sourceFeature}` : null,
              p.sourceRule ? `rule:${p.sourceRule}` : null,
              p.origin ?? null,
            ].filter(Boolean),
            trace: { origin: "role_experience_manifest", chain: ["master_document", "product_reasoning", "business_runtime", "frontend_manifest", "role_experience_manifest"], sourceRole: m.role, sourceModule: p.sourceModule, sourceFeature: p.sourceFeature, sourceRule: p.sourceRule },
          },
        };
        pages.push(synth);
        bySlug.set(slug, synth);
        pagesAdded++;
      }
    }

    // 3) Navegação exclusiva do perfil (agrupada por role).
    for (const n of m.navigation) {
      const slug = norm(n.route);
      if (!slug || navSlugs.has(slug)) continue;
      nav.push({ label: n.label, route: n.route, group: m.role });
      navSlugs.add(slug);
      navAdded++;
    }
  }

  return { rolesMaterialized: materialized, pagesAdded, navAdded };
}

/**
 * DASHBOARD DIVERSITY ENGINE — impede que todo SaaS gerado tenha o mesmo
 * dashboard (kpi-grid → chart-line → chart-bar → table → activity-feed).
 * A composição nasce do VOCABULÁRIO REAL do projeto (entidades/módulos) +
 * seed determinístico: widgets operacionais nativos do domínio (agenda,
 * pipeline, mapa, galeria, heatmap...), variantes de gráfico e ordem.
 */
const CHART_TREND = ["chart-line", "chart-area"] as const;
const CHART_DIST = ["chart-bar", "chart-donut", "chart-column", "chart-pie"] as const;

function operationalWidgets(vocab: string, entities: string[], rnd: () => number): Section[] {
  const v = vocab.toLowerCase();
  const ent = (re: RegExp) => entities.find((e) => re.test(e.toLowerCase()));
  const out: Section[] = [];
  const push = (kind: string, title: string, data?: string) =>
    out.push({ kind, title, ...(data ? { data } : {}) } as Section);

  if (/agenda|consulta|atendimento|reserva|sess|aula|visita|prazo|audi[eê]ncia|agendamento/.test(v)) {
    push(pick(["calendar", "agenda"], rnd), "Agenda operacional", ent(/consulta|reserva|agend|visita|aula|atend/));
  }
  if (/lead|negocio|neg[óo]cio|proposta|pipeline|oportunidade|processo|pedido/.test(v)) {
    push(pick(["crm-pipeline", "kanban"], rnd), "Fluxo em andamento", ent(/lead|neg[óo]cio|proposta|processo|pedido/));
  }
  if (/im[óo]vel|imovei|quarto|mesa|sala|unidade|local/.test(v)) {
    push(pick(["map", "cards"], rnd), "Ocupação e disponibilidade", ent(/im[óo]ve|quarto|mesa|sala|unidade/));
  }
  if (/fatura|lan[çc]amento|conta|pagamento|financ|receita|cobran/.test(v)) {
    push("metrics", "Saúde financeira", ent(/fatura|conta|lan[çc]|pagamento/));
  }
  if (/estoque|produto|insumo|invent|cardapio|card[áa]pio/.test(v)) {
    push(pick(["heatmap", "cards"], rnd), "Cobertura de estoque", ent(/estoque|produto|insumo|card/));
  }
  if (/modelo|infer[êe]nc|dataset|prompt|llm|agente/.test(v)) {
    push(pick(["logs", "timeline"], rnd), "Execuções recentes", ent(/execu|modelo|treino/));
  }
  if (/aluno|turma|nota|matr[íi]cula|pet|tutor|paciente|h[óo]spede|cliente/.test(v)) {
    push(pick(["profile", "cards", "timeline"], rnd), "Panorama de pessoas", ent(/aluno|pet|paciente|h[óo]spede|cliente|tutor/));
  }
  return out;
}

/**
 * Monta o dashboard final combinando KPIs, gráficos, listas e widgets
 * operacionais do domínio. A ORGANIZAÇÃO vem da ARQUITETURA decidida para o
 * projeto (posição dos KPIs, bloco-líder, densidade, estilo de gráfico) —
 * nunca de um layout padrão.
 */
function composeDashboard(
  kpi: Section,
  charts: Section[],
  lists: Section[],
  vocab: string,
  entities: string[],
  seed: string,
): Section[] {
  const rnd = mulberry32(hashSeed(`dashboard::${seed}::${vocab}`));
  const { arch, tokens } = resolveArch("dashboard.architecture", () => ({
    arch: decideArchitecture({ niche: vocab, entities, seed }).arch, seed: `${seed}::${vocab}`,
  }));


  const ops = operationalWidgets(vocab, entities, rnd);
  const maxOps = arch.dashboard.density === "rich" ? 3 : arch.dashboard.density === "standard" ? 2 : 1;
  const maxCharts = arch.chart === "sparkline" ? 1 : arch.dashboard.density === "focused" ? 1 : 2;

  // Sem widgets decorativos e sem pool sorteado: o dashboard é formado
  // apenas por KPIs/gráficos/listas do manifest e por widgets operacionais
  // derivados do vocabulário real (entidades/módulos) do projeto.
  const blocks: Section[] = [
    ...charts.slice(0, maxCharts),
    ...lists.slice(0, arch.dashboard.density === "focused" ? 1 : 2),
    ...ops.slice(0, maxOps),
  ];

  const seen = new Set<string>();
  const body = blocks.filter((s) => {
    const k = (s as { kind: string }).kind;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });


  // Bloco-líder definido pela arquitetura (board, agenda, tabela, feed...).
  const leadRe: Record<string, RegExp> = {
    chart: /^chart-/, table: /^(table|list)$/, board: /^(kanban|crm-pipeline)$/,
    calendar: /^(calendar|agenda)$/, feed: /^(activity-feed|notifications|logs|audit)$/, cards: /^(cards|profile)$/,
  };
  const leadIdx = body.findIndex((s) => leadRe[arch.dashboard.lead]?.test((s as { kind: string }).kind));
  if (leadIdx > 0) body.unshift(...body.splice(leadIdx, 1));

  // Feed operacional: existe porque toda operação precisa de rastreabilidade
  // das últimas movimentações (auditoria/histórico), não por decoração.
  const feed = { kind: "activity-feed", title: "Movimentações recentes" } as Section;
  const hasFeed = body.some((s) => /^(activity-feed|notifications|logs|audit)$/.test((s as { kind: string }).kind));
  const out = hasFeed ? body : (arch.dashboard.lead === "feed" ? [feed, ...body] : [...body, feed]);


  const composed =
    arch.dashboard.kpi === "hidden" ? out :
    arch.dashboard.kpi === "top" ? [kpi, ...out] :
    arch.dashboard.kpi === "sidebar" ? [out[0], kpi, ...out.slice(1)] :
    [...out.slice(0, 2), kpi, ...out.slice(2)];

  // O `kind` permanece canônico (contratos/gates dependem dele); a variação
  // de COMPONENTE da arquitetura viaja em `props.component` e é resolvida
  // pelo renderizador.
  return composed.filter(Boolean).map((s, i) => ({
    ...s,
    props: {
      ...(s as { props?: Record<string, unknown> }).props,
      arch: tokens,
      component: architectureKind(arch, (s as { kind: string }).kind, i, seed),
    },
  })) as Section[];
}



/**
 * Fonte da verdade oficial do dashboard: converte o FrontendManifest
 * (produzido pelo Frontend Engine a partir do Documento Mestre → Project
 * Architect → Feature Engine → Business Rules) em Section[] renderizáveis.
 *
 * NÃO há template por categoria aqui. Se o manifest chegou vazio ou ausente,
 * o chamador cai para `dashboardByCategory` (fallback legado — usado apenas
 * em pipelines não-SaaS que ainda não constroem o FrontendManifest).
 */
function dashboardFromManifest(
  fd: FrontendDashboardManifest,
  niche: NicheBlueprint | null,
  entities: string[],
  seed = "",
): Section[] {
  const kpiItems: string[] = [];
  const chartSections: Section[] = [];
  const listSections: Section[] = [];
  const rnd = mulberry32(hashSeed(`dash-widgets::${seed}::${niche?.slug ?? ""}`));

  const humanize = (s: string) =>
    s.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).trim();

  for (const w of fd.widgets ?? []) {
    const label = (w.label ?? "").trim() || humanize(w.source.split(".").slice(-1)[0] ?? "");
    if (w.kind === "kpi") {
      if (label) kpiItems.push(label);
    } else if (w.kind === "chart") {
      const modId = (w.source.split(".")[0] ?? "").toLowerCase();
      const isTrend = /trend|evolu/.test(w.source);
      const kind = isTrend ? pick(CHART_TREND, rnd) : pick(CHART_DIST, rnd);
      const title = label
        ? `${label} — ${isTrend ? "evolução" : "distribuição"}`
        : isTrend ? "Evolução" : "Distribuição";
      const entity = entities.find((e) => e.toLowerCase().replace(/[^a-z0-9]+/g, "-").includes(modId)) ?? entities[0];
      chartSections.push({ kind, title, ...(entity ? { data: entity } : {}) } as Section);
    } else if (w.kind === "list") {
      const modId = (w.source.split(".")[0] ?? "").toLowerCase();
      const entity = entities.find((e) => e.toLowerCase().replace(/[^a-z0-9]+/g, "-").includes(modId)) ?? entities[0];
      const title = label ? `${label} recentes` : "Registros recentes";
      const listKind = pick(["table", "advanced-table", "list", "cards"], rnd);
      listSections.push({ kind: listKind, title, ...(entity ? { data: entity } : {}) } as Section);

    }
  }

  const kpiTitle = niche ? `Indicadores · ${niche.label}` : "Indicadores principais";
  const kpi = {
    kind: "kpi-grid",
    title: kpiTitle,
    ...(kpiItems.length ? { props: { items: kpiItems.slice(0, 8) } } : {}),
  } as Section;
  const vocab = [niche?.slug ?? "", ...entities, ...kpiItems].join(" ");
  return composeDashboard(kpi, chartSections, listSections, vocab, entities, seed || (niche?.slug ?? ""));
}


/**
 * Fallback do dashboard quando o FrontendManifest não foi materializado
 * (pipelines legados/não-SaaS). NÃO consome `niche.dashboardMetrics` nem
 * templates fixos por categoria — deriva widgets do CONTEXTO REAL do spec:
 * módulos declarados + entidades. Nicho entra apenas como vocabulário
 * (rótulo humano). Nichos fora do catálogo produzem dashboards ancorados
 * no que o próprio projeto declarou, nunca em métricas universais.
 */
function dashboardFromContext(
  entities: string[],
  modules: Array<{ name: string; label?: string; entities?: string[] }> | undefined,
  niche?: NicheBlueprint | null,
  seed = "",
): Section[] {
  const humanize = (s: string) =>
    (s || "").replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).trim();

  const modNames = (modules ?? []).map((m) => (m.label || m.name || "").trim()).filter(Boolean);
  const entityNames = entities.map((e) => humanize(e));

  const rawKpis = (modNames.length ? modNames : entityNames).slice(0, 6);
  const vocab = [niche?.slug ?? "", ...entities, ...modNames].join(" ");
  const rnd = mulberry32(hashSeed(`dash-ctx::${seed}::${vocab}`));
  const kpiSuffix = pick(["total", "no período", "ativos", "acumulado"], rnd);
  const kpiItems = rawKpis.map((n) => `${n} — ${kpiSuffix}`);

  const kpi = {
    kind: "kpi-grid",
    title: niche ? `Indicadores · ${niche.label}` : "Indicadores principais",
    ...(kpiItems.length ? { props: { items: kpiItems } } : {}),
  } as Section;

  const primary = entities[0];
  const secondary = entities[1] ?? entities[0];
  const charts: Section[] = [];
  const lists: Section[] = [];
  if (primary) {
    charts.push({ kind: pick(CHART_TREND, rnd), title: `${humanize(primary)} — evolução`, data: primary } as Section);
  }
  if (secondary && secondary !== primary) {
    charts.push({ kind: pick(CHART_DIST, rnd), title: `${humanize(secondary)} — distribuição`, data: secondary } as Section);
  }
  if (primary) {
    lists.push({ kind: "table", title: `${humanize(primary)} recentes`, data: primary } as Section);
  }
  return composeDashboard(kpi, charts, lists, vocab, entities, seed || (niche?.slug ?? ""));
}

/**
 * LandingBrief — copy da landing derivada do DOCUMENTO MESTRE (respostas do
 * usuário), não do NicheBlueprint. Sem isso, dois projetos do MESMO nicho
 * recebiam headline/subtítulo/benefícios idênticos — a principal causa da
 * "cara de template" mesmo com entrevistas completamente diferentes.
 */
export type LandingBrief = {
  /** ORIGINAL_USER_PROMPT — prompt integral do usuário. */
  sourcePrompt: string;
  name: string; slogan: string; goal: string; problem: string;
  audience: string; description: string; modules: string[];
  automations: string[]; ai: string[]; integrations: string[];
  linkIntent: LinkIntent;
  niche?: string;
  business?: string;
};

export function landingBriefFromMaster(spec: unknown): LandingBrief | null {
  const md = (spec as { masterDocument?: Record<string, unknown> } | null)?.masterDocument as
    | { identity?: Record<string, unknown>; features?: { modules?: string[] }; rules?: { automations?: string[]; ai?: string[] }; integrations?: Array<{ service?: string }>; meta?: { sourcePrompt?: string | null } }
    | undefined;
  const projectIntent = (spec as any)?.projectIntent || (spec as any)?.intention?.intent || "website";
  if (!md?.identity) return null;
  const id = md.identity as Record<string, string | null>;
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const brief: LandingBrief = {
    sourcePrompt: str(md.meta?.sourcePrompt),
    name: str(id.name),
    slogan: str(id.slogan) === "IA_GERA" ? "" : str(id.slogan),
    goal: str(id.goal),
    problem: str(id.problem),
    audience: str(id.audience),
    description: str(id.description),
    modules: (md.features?.modules ?? []).filter(Boolean),
    automations: (md.rules?.automations ?? []).filter(Boolean),
    ai: (md.rules?.ai ?? []).filter(Boolean),
    integrations: (md.integrations ?? []).map((i) => str(i.service)).filter(Boolean),
    linkIntent: detectLinkIntent(str(md.meta?.sourcePrompt), projectIntent),
    niche: str(id.niche || id.type),
    business: str(id.business),
  };
  // Sem substância suficiente, mantém o caminho legado (pack do nicho).
  const substance = [brief.goal, brief.problem, brief.description].filter(Boolean).length + (brief.modules.length ? 1 : 0);
  return substance >= 2 ? brief : null;
}

const cap = (t: string) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
const noDot = (t: string) => t.replace(/[.!?]+\s*$/, "");

/** Títulos de papéis narrativos usados só quando o briefing não nomeia a seção. */
const FALLBACK_ROLE_TITLES: Record<string, string> = {
  benefits: "Por que escolher",
  features: "O que entregamos",
  "how-it-works": "Como funciona",
  proof: "Resultados e provas",
  services: "Serviços",
  faq: "Perguntas frequentes",
  cta: "Vamos conversar",
};
function listPt(items: string[], max = 3): string {
  const l = items.slice(0, max).map((x) => x.toLowerCase());
  if (l.length === 0) return "";
  if (l.length === 1) return l[0];
  return `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}`;
}

/**
 * LANDING DIRIGIDA POR INTENÇÃO — seções, ordem, títulos e itens vêm do
 * Documento Mestre (via `landingPlan`). Nada de pool de frases nem de sorteio
 * de blocos: cada seção existe porque há evidência funcional (`why`).
 */
function landingFromIntent(
  intent: ProjectIntent, page: BlueprintPage, slug: string,
  category: string, entities: string[], niche: NicheBlueprint | null | undefined, seed: string,
): Section[] {
  const images = pickNicheImages(niche?.slug ?? niche?.label ?? intent.niche ?? category, seed);
  const cta = ctaCopy(intent);
  const { arch, tokens } = resolveArch("landing.architecture", () => ({
    arch: decideArchitecture({
      niche: niche?.slug ?? intent.niche, label: intent.name || niche?.label, entities,
      positioning: `${intent.goal} ${intent.problem} ${intent.audience}`.trim(),
      seed: `${seed}|${intent.name}|${intent.modules.join(",")}`,
    }).arch,
    seed: `${seed}|${intent.name}|${intent.niche}`,
  }));


  const activeCreative = getActiveCreativeBlueprint();
  const direction = (activeCreative as any)?.creativeDirection as CreativeDirectionDocument | undefined;

  // NEXORA V30 — PAGE COMPOSITION ENGINE
  const cbp = getActiveCreativeBlueprint();
  const cbpBlocks = (cbp?.landing.blocks as unknown as UiBlock[]) ?? [];
  let plan: UiBlock[] = cbpBlocks.length > 0
    ? cbpBlocks
    : composeSiteArchitecture(intent);

  const composition = direction ? composePageStructure(intent, direction, arch, plan) : null;

  const toSection = (b: UiBlock, zone: string, index: number): Section => {
    // Evolução: Propósito estratégico da seção via Creative Director
    const purpose = direction?.section_purpose[b.kind.toLowerCase()] || b.why;
    const sectionComp = composition?.sections[b.kind + index];
    
    return {
      kind: b.kind, title: b.title,
      props: {
        zone, why: purpose, evidence: b.evidence,
        ...(b.items?.length ? { items: b.items } : {}),
        ...(b.props ?? {}),
        // NEXORA V30: Injeção de Composição e Grid
        ...(sectionComp ? { composition: sectionComp } : {}),
        ...(composition?.global ? { globalComposition: composition.global } : {}),
        // Injeção de Direção de Imagem se disponível
        ...(direction?.image_direction ? { imageDirection: direction.image_direction } : {}),
        // NEXORA V31: PREMIUM MOTION & INTERACTION
        ...(direction ? { motion: applyMotionToBlock(b, decideMotionStrategy(intent, direction, arch, composition!), sectionComp!, index) } : {}),
        // NEXORA V32: VISUAL ASSET & ART DIRECTION
        ...(direction ? { assetConfig: applyArtDirectionToBlock(b, decideArtDirection(intent, direction, arch, composition!, decideMotionStrategy(intent, direction, arch, composition!)), sectionComp!, index) } : {})
      }
    };
  };



  // EXECUTOR PURO — com Creative Blueprint ativo, os blocos, a ordem das
  // seções e a copy do hero vêm CONGELADOS do Creative Brain.
  // (Removido daqui pois plan já foi definido acima para o engine)

  // NEXORA — RITMO NARRATIVO MÍNIMO (Website Structural Contract)
  // Objetividade não é ausência de narrativa: uma home nunca colapsa em
  // "hero + cta". O mínimo estrutural é garantido com papéis reais.
  const isMinimalWebsite = intent.niche?.toLowerCase().includes("website") || (!intent.modules.length && !intent.problem);

  // Contrato de SITE: depoimentos são obrigatórios (só projetos website/landing).
  const isSiteProject = isMarketingSite((intent as { projectType?: string }).projectType) || isMinimalWebsite;
  const requiredKinds = ["benefits", "features", "how-it-works", "proof", "testimonials", "cta"];

  // V2.2 — reforço de blocos só vale para landing; websites seguem a estratégia do tipo.
  const isLandingComposition = !intent.websiteType || intent.websiteType === "landing";
  if (isLandingComposition) {
    const homeContract = contractForPage({ slug: slug || "home", type: "landing" }, null);
    for (const k of requiredKinds) {
      const mandatory = isSiteProject && k === "testimonials";
      if (!mandatory && plan.filter((b) => b.kind !== "hero").length >= homeContract.minSections) continue;
      if (plan.some((b) => b.kind === k)) continue;
      const fromPlan = landingPlan(intent).find((x) => x.kind === k);
      plan.push(
        fromPlan ?? {
          kind: k,
          title:
            k === "testimonials"
              ? testimonialsTitleFor(intent.name || intent.business)
              : FALLBACK_ROLE_TITLES[k] || capUp(k.replace(/-/g, " ")),
          why: "papel narrativo exigido pelo mínimo estrutural da home",
          evidence: [{ field: "identity.name", value: intent.name || intent.niche }],
        },
      );
    }
  } else if (isSiteProject && !plan.some((b) => b.kind === "testimonials")) {
    plan.push({
      kind: "testimonials",
      title: testimonialsTitleFor(intent.name || intent.business),
      why: "área de depoimentos obrigatória no contrato de site",
      evidence: [{ field: "identity.name", value: intent.name || intent.niche }],
    } as UiBlock);
  }
  if (!isLandingComposition) {


    const homeCheck = validateHomeComposition(intent, plan as any);
    if (!homeCheck.ok && homeCheck.genericPattern) {
      plan = composeSiteArchitecture({ ...intent, currentPage: "home" }) as unknown as UiBlock[];
    }
  }

  // Garantia final: site sem depoimentos não é entregável.
  if (isSiteProject && !plan.some((b) => b.kind === "testimonials")) {
    plan.push({
      kind: "testimonials",
      title: testimonialsTitleFor(intent.name || intent.business),
      why: "área de depoimentos obrigatória no contrato de site",
      evidence: [{ field: "identity.name", value: intent.name || intent.niche }],
    } as UiBlock);
  }


  const order = activeLandingOrder();
  if (order) {
    const rank = new Map(order.map((k, i) => [k, i]));
    plan = [...plan].sort((a, b) => (rank.get(a.kind) ?? 999) - (rank.get(b.kind) ?? 999));
  }
  if (slug === "planos" || slug === "pricing") {
    plan = plan.filter((b: UiBlock) => ["pricing", "faq", "cta", "metrics", "stats"].includes(b.kind));
  }

  const bpHero = activeHeroCopy();
  
  // NEXORA — HERO CINEMATOGRÁFICO ENGINE (Injeção de Inteligência)
  let heroProps: Record<string, any> = {
    zone: "hero", arch: tokens,
    variant: cbp?.landing.hero.variant || `${arch.hero}|${arch.id}|${intent.name}`,
    subtitle: bpHero?.subheadline || heroCopy(intent).sub,
    why: "promessa central = objetivo declarado na entrevista",
    evidence: heroCopy(intent).evidence,
    // Toda landing comercial tem CTA: intenção declarada tem prioridade,
    // senão cai no CTA canônico do nicho (nunca fica sem chamada à ação).
    primaryCta: intent.linkIntent.intentDetected && intent.linkIntent.destination
      ? { label: intent.linkIntent.label || cbp?.landing.cta.primary || cta.primary, href: intent.linkIntent.destination }
      : { label: cbp?.landing.cta.primary || cta.primary, href: "/signup" },

    secondaryCta: undefined,
    ...(images.hero ? { image: images.hero } : {}),
  };

  if (direction) {
    const heroStrategy = runHeroIntelligence(direction);
    const augmentedImagePrompt = `${direction.image_direction.niche_specific_prompt}, ${heroStrategy.image_prompt_augmentation}`;
    
    heroProps = {
      ...heroProps,
      strategy: heroStrategy,
      direction: direction,
      image_direction: {
        ...direction.image_direction,
        augmented_prompt: augmentedImagePrompt
      },
      motion: direction.animation_direction,
      layout_strategy: direction.layout_strategy,
      motionStrategy: decideMotionStrategy(intent, direction, arch, composition!)
    };


    // Auditoria de Qualidade Hero
    const heroScore = auditHeroQuality(heroStrategy, direction, { 
      headline: (bpHero?.headline || heroCopy(intent).headline || page.title),
      subheadline: heroProps.subtitle
    });
    
    heroProps.hero_score = heroScore.total;
    heroProps.quality_audit = heroScore;
    
    if (heroScore.total < 9.0) {
      heroProps.composition_boost = true;
    }
  }

  // FUNDOS — nicho com fundo cinematográfico no catálogo nasce já com ele.
  const autoHeroBg = matchHeroBackground(intent.niche, intent.business, intent.name, niche?.slug, niche?.label, category);
  if (autoHeroBg && !heroProps.backgroundImage) {
    heroProps.backgroundImage = autoHeroBg.url;
    heroProps.backgroundOverlay = autoHeroBg.overlay;
    heroProps.backgroundTextSide = autoHeroBg.textSide;
  }

  const hero = {
    kind: "hero",
    title: (slug === "planos" || slug === "pricing")
      ? (intent.business ? `Planos para ${stripDot(intent.business).toLowerCase()}` : `Planos do ${intent.name || "sistema"}`)
      : (bpHero?.headline || heroCopy(intent).headline || page.title),
    props: {
      ...heroProps,
      // NEXORA P0.4: Garantia de Componentes Reais para Premium Landing Gate
      mockup: true,
      dashboardPreview: true,
      uiPreview: true,
      chips: true,
      stats: intent.kpis.slice(0, 3)
    },
  } as unknown as Section;

  const zoneOf = (kind: string) =>
    kind === "benefits" ? "problem"
    : ["testimonials", "metrics", "stats", "pricing", "faq"].includes(kind) ? "transformation"
    : kind === "cta" ? "final" : "solution";

  // O hero é materializado à parte — nunca duplicado dentro do corpo.
  const body = plan.filter((b: UiBlock) => b.kind !== "hero").map((b: UiBlock, idx: number) => {
    const s = toSection(b, zoneOf(b.kind), idx);
    const p = (s as unknown as { props: Record<string, unknown> }).props;

    // NEXORA P0.4: Injeção de componentes reais em seções de features/metrics para o Gate
    if (b.kind === "features" || b.kind === "metrics" || b.kind === "stats") {
      p.uiPreview = true;
      if (b.kind === "metrics" || b.kind === "stats") p.stats = true;
      if (b.kind === "features") p.cards = true;
    }

    if (b.kind === "testimonials") {
      p.testimonials = generateNicheTestimonials(niche?.slug ?? intent.niche ?? category, `${intent.name}|${intent.audience}|${creationVariationSeed()}`, 8, { voice: isSiteProject ? "customer" : "operator" });
      if (isSiteProject) {
        (s as unknown as { title: string }).title = testimonialsTitleFor(intent.name || intent.business);
        p.zone = "transformation";
      }
    }
    if (b.kind === "cta") {
      const dest = intent.linkIntent.intentDetected && intent.linkIntent.destination
        ? intent.linkIntent.destination
        : lc(intent.niche || intent.business) !== "website" ? "/signup" : "";
      if (dest) {
        p.href = dest;
        p.primaryCta = { label: intent.linkIntent.label || cta.primary, href: dest };
        p.secondaryCta = { label: cta.secondary, href: "/login" };
      }

      if (images.benefits) p.image = images.benefits;
      p.mockup = true; // CTA final também deve ser "real"
    }
    return s;
  });

  // DISTRIBUIÇÃO NATURAL DE IMAGENS (Ritmo Narrativo)
  // Em vez de uma seção de galeria, distribuímos as imagens do nicho
  // ao longo das seções principais para criar uma narrativa visual fluida.
  // Em projetos SITE o contrato pede mais imagens ao longo da página.
  const IMAGEABLE_KINDS = isSiteProject
    ? ["features", "how-it-works", "benefits", "about", "servicos", "services", "story", "proof", "process", "menu", "team", "highlights", "values", "intro"]
    : ["features", "how-it-works", "benefits", "about", "servicos"];
  const sectionsToImage = body.filter((s: Section) =>
    IMAGEABLE_KINDS.includes((s as { kind: string }).kind)
  );


  // Imagens disponíveis (exceto hero)
  const availableImages = [images.benefits, images.features].filter(Boolean);
  
  sectionsToImage.forEach((s: Section, i: number) => {
    const img = availableImages[i % availableImages.length];
    if (img) {
      (s as unknown as { props: Record<string, unknown> }).props.image = img;
      // Alternar alinhamento para ritmo visual se a arquitetura permitir
      if (!((s as unknown as { props: Record<string, unknown> }).props.imageAlignment)) {
        (s as unknown as { props: Record<string, unknown> }).props.imageAlignment = i % 2 === 0 ? "right" : "left";
      }
    }
  });

  // Contrato MARKETING (R24): se o briefing não gerou evidência para um papel
  // obrigatório, ele é criado com justificativa de contrato — nunca com copy
  // genérica de pool.
  if (slug !== "planos" && slug !== "pricing" && !isMinimalWebsite) {
    const present = new Set(body.map((s) => (s as { kind: string }).kind));
    const REQUIRED: Array<[string, string]> = [
      ["benefits", intent.audience ? `Ganhos para ${intent.audience.toLowerCase()}` : `Ganhos com ${intent.name || "a plataforma"}`],
      ["features", intent.modules.length ? `Recursos de ${joinPt(intent.modules, 3)}` : `O que o ${intent.name || "sistema"} entrega`],
      ["how-it-works", intent.goal ? `Como ${stripDot(intent.goal).toLowerCase()}` : "Como funciona"],
      ["testimonials", intent.niche ? `Quem já usa em ${intent.niche.toLowerCase()}` : "Quem já usa"],
    ];
    for (const [kind, title] of REQUIRED) {
      if (present.has(kind)) continue;
      const s = toSection({ kind, title, why: "papel obrigatório da camada MARKETING (SaaS 3-Layers)", evidence: [{ field: "identity.name", value: intent.name || intent.niche }] }, zoneOf(kind), plan.length + present.size);
      if (kind === "testimonials") {
        (s as unknown as { props: Record<string, unknown> }).props.testimonials =
          generateNicheTestimonials(niche?.slug ?? intent.niche ?? category, `${intent.name}|${intent.audience}|${creationVariationSeed()}`, 8, { voice: "operator" });
      }
      const ctaIdx = body.findIndex((x) => (x as { kind: string }).kind === "cta");
      if (ctaIdx > 0) body.splice(ctaIdx, 0, s); else body.push(s);
    }
  }

  const withArch = (s: Section, i: number): Section => ({
    ...s,
    props: {
      ...(s as { props?: Record<string, unknown> }).props,
      arch: tokens,
      component: architectureKind(arch, (s as { kind: string }).kind, i, seed),
    },
  }) as Section;

  // Ritmo: conversão fecha a narrativa — CTA nunca aparece antes do conteúdo.
  const bodyOrdered = [
    ...body.filter((s) => (s as { kind: string }).kind !== "cta"),
    ...body.filter((s) => (s as { kind: string }).kind === "cta"),
  ];

  // Regra Global: Nenhum site institucional pode conter seção exclusiva para imagens.
  const institutionalSections = [hero, ...bodyOrdered, { kind: "footer", title: "", props: { variant: arch.footer } } as Section];
  const filteredSections = institutionalSections.filter((s) => 
    !["gallery", "galeria", "image-gallery", "photo-gallery", "media-gallery", "masonry-gallery", "image-grid", "photo-grid"].includes(((s as { kind: string }).kind || "").toLowerCase())
  );

  // RITMO DE COMPOSIÇÃO: nunca duas seções adjacentes com imagem (evita
  // aparência de galeria/print). A seção posterior perde a imagem e passa a
  // se apoiar em componentes reais de UI.
  let prevHadImage = false;
  for (const s of filteredSections) {
    const p = (s as unknown as { props?: Record<string, unknown> }).props;
    const hasImg = typeof p?.image === "string" && (p.image as string).length > 0;
    if (hasImg && prevHadImage && p) {
      delete p.image;
      p.uiPreview = true;
      prevHadImage = false;
      continue;
    }
    prevHadImage = hasImg;
  }

  return filteredSections.map(withArch);
}

/**
 * PÁGINA DE CONTEÚDO DE SITE (sobre, serviços, cardápio, contato, ...).
 *
 * Nasce do blueprint da página (Documento Mestre → siteArchitectureContract)
 * e do Website Structural Contract — nunca do ramo CRUD e nunca de um
 * template fixo. Garante mínimo estrutural e fecha com footer.
 */
function websiteContentSections(
  intent: ProjectIntent,
  page: BlueprintPage,
  slug: string,
  niche: NicheBlueprint | null | undefined,
  seed: string,
): Section[] {
  const bp = (intent.pageBlueprints || []).find((p) => p.slug === slug) || null;
  const contract = contractForPage(page, bp);

  // Arquitetura de blocos decidida pelo UI Intent Composer para ESTA página.
  const blocks = composeSiteArchitecture({ ...intent, currentPage: slug }) as unknown as UiBlock[];
  const present = blocks.map((b) => b.kind);
  const added = fillToMinimum(contract, present);

  const images = pickNicheImages(niche?.slug ?? niche?.label ?? intent.niche ?? "", `${seed}|${slug}`);
  const { tokens } = resolveArch("website.content", () => ({
    arch: decideArchitecture({ niche: niche?.slug ?? intent.niche, label: intent.name, seed: `${seed}|${slug}` }).arch,
    seed: `${seed}|${slug}`,
  }));

  const toSection = (b: { kind: string; title?: string; why?: string; evidence?: unknown; items?: string[]; props?: Record<string, unknown> }): Section => ({
    kind: b.kind,
    title: b.title || page.title,
    props: {
      zone: b.kind === "hero" ? "hero" : b.kind === "cta" ? "final" : "content",
      why: b.why || `papel narrativo da página ${slug} (${contract.pageType})`,
      evidence: b.evidence ?? [{ field: "siteArchitectureContract.pageBlueprints", value: slug }],
      pageContract: { pageType: contract.pageType, minSections: contract.minSections },
      ...(b.items?.length ? { items: b.items } : {}),
      ...(b.props ?? {}),
      arch: tokens,
    },
  }) as unknown as Section;

  const siteName = intent.name || intent.business || intent.niche || "";

  const sections: Section[] = [
    ...blocks.map((b) => toSection(b)),
    ...added.map((kind) =>
      toSection({
        kind,
        title: kind === "testimonials" ? testimonialsTitleFor(siteName) : page.title,
        why:
          kind === "testimonials"
            ? "área de depoimentos obrigatória no contrato de site"
            : `mínimo estrutural do contrato de página (${contract.pageType})`,
      }),
    ),
  ];

  // Contrato de site: a área de depoimentos sempre nomeia o negócio e traz cards reais.
  for (const s of sections) {
    if ((s as { kind: string }).kind !== "testimonials") continue;
    (s as unknown as { title: string }).title = testimonialsTitleFor(siteName);
    (s as unknown as { props: Record<string, unknown> }).props.testimonials =
      generateNicheTestimonials(niche?.slug ?? intent.niche ?? "", `${siteName}|${slug}|${creationVariationSeed()}`, 8);
  }

  // Ritmo visual: imagens distribuídas ao longo da página (nunca adjacentes).
  const pool = [images.hero, images.features, images.benefits].filter(Boolean) as string[];
  if (pool.length) {
    let imgIdx = 0;
    sections.forEach((s, i) => {
      const kind = (s as { kind: string }).kind;
      if (kind === "testimonials" || kind === "footer") return;
      if (i % 2 !== 0) return; // alterna: nunca duas seções seguidas com imagem
      const props = (s as unknown as { props: Record<string, unknown> }).props;
      if (props.image) return;
      props.image = pool[imgIdx % pool.length];
      props.imageAlignment = imgIdx % 2 === 0 ? "right" : "left";
      imgIdx++;
    });
  }

  sections.push({ kind: "footer", title: "", props: { variant: "site", arch: tokens } } as unknown as Section);
  return dedupeSingletonSections(sections as Array<Section & { kind?: string }>) as Section[];

}



function sectionsForPage(page: BlueprintPage, category: string, entities: string[], niche?: NicheBlueprint | null, seed = "", frontendDashboard?: FrontendDashboardManifest | null, modules?: Array<{ name: string; label?: string; entities?: string[] }>, brief?: LandingBrief | null, intent?: ProjectIntent | null): Section[] {

  const t = (page.type || "").toLowerCase();
  const slug = (page.slug || "").toLowerCase().replace(/^\/+|\/+$/g, "");
  const entity = page.module ?? entities[0];

  // Landing pública separada do dashboard (nunca colapsar).
  if (t === "landing" || slug === "" || slug === "home" || slug === "index" ||
      slug === "landing" || slug === "inicio") {
    // Com Documento Mestre disponível, a landing nasce da intenção real.
    if (intent) return landingFromIntent(intent, page, slug, category, entities, niche, seed);
    const rnd = mulberry32(hashSeed(`landing::${seed || (niche?.slug ?? category)}`));
    const images = pickNicheImages(niche?.slug ?? niche?.label ?? category, seed);
    // Rótulo comercial do nicho (sem prefixos "SaaS de").
    const nicheLabel = niche?.label?.replace(/^SaaS( de| para| Veterinário)?\s*/i, "").trim() || "";
    if (slug === "planos" || slug === "pricing") {

      const pHero = { kind: "hero", title: pick(nicheLabel
        ? [`Escolha o plano ideal para sua ${nicheLabel}`, `Preços transparentes para sua ${nicheLabel}`, `Planos sob medida para ${nicheLabel}`]
        : ["Escolha o plano ideal para o seu negócio", "Preços transparentes, sem letra miúda", "Planos que acompanham seu crescimento"], rnd),
        ...(images.hero ? { props: { image: images.hero } } : {}) } as Section;
      const pBody: Section[] = [
        { kind: "pricing", title: pick(["Planos e preços", "Compare os planos", "Escolha como quer começar"], rnd) } as Section,
        { kind: "faq", title: pick(["Perguntas frequentes", "Dúvidas sobre cobrança", "Antes de assinar"], rnd) } as Section,
      ];
      if (rnd() < 0.6) pBody.push({ kind: pick(["testimonials", "metrics", "benefits"], rnd), title: pick(["Quem já assinou", "O retorno na prática", "O que está incluso"], rnd) } as Section);
      return [pHero, ...shuffled(pBody, rnd),
        { kind: "cta", title: pick(["Criar conta", "Começar agora", "Ativar meu plano"], rnd), props: { href: "/signup" } } as Section,
        { kind: "footer", title: "" } as Section];
    }
    const L = niche?.landing;
    const nicheLabelRaw = niche?.label?.replace(/^SaaS( de| para| Veterinário)?\s*/i, "").trim();
    // PRIORIDADE ABSOLUTA: respostas do usuário (Documento Mestre).
    // O NicheBlueprint só entra como fallback quando não há briefing.
    const briefHeadline = brief
      ? (brief.goal
          ? `${cap(noDot(brief.goal))}.`
          : brief.slogan
            ? `${cap(noDot(brief.slogan))}.`
            : brief.problem
              ? `${cap(noDot(brief.problem))}? Não mais.`
              : "")
      : "";
    const baseHeadline = briefHeadline || L?.hero?.headline || L?.heroTitle || L?.promise
      || (nicheLabelRaw ? `Gestão profissional para sua ${nicheLabelRaw} — sem planilhas e sem retrabalho.` : "Uma plataforma feita sob medida para o seu negócio.");
    // Prefixo estilístico rotativo — mantém keyword do nicho, muda tom.
    // Com briefing real a headline já é única: prefixo genérico só polui.
    const heroPrefix = briefHeadline ? "" : pick(["", "", "Descubra: ", "Conheça o jeito novo — ", "Chegou a hora: ", "Feito para você — "], rnd);
    const heroHeadline = heroPrefix + baseHeadline;
    const briefSub = brief
      ? [
          brief.problem && brief.goal ? cap(noDot(brief.problem)) + "." : brief.description ? cap(noDot(brief.description)) + "." : "",
          brief.modules.length
            ? `${brief.name || "A plataforma"} reúne ${listPt(brief.modules, 3)} em um único painel${brief.audience ? ` para ${brief.audience.toLowerCase()}` : ""}.`
            : "",
        ].filter(Boolean).join(" ")
      : "";
    const heroSub = briefSub || L?.hero?.subheadline || L?.heroSubtitle || L?.promise;
    const heroImage = L?.hero?.image ?? images.hero;
    const benefitsSrc = L?.differentiators?.length ? L.differentiators : (L?.benefits ?? []);
    const featuresSrc = L?.features ?? [];
    // Benefícios/recursos nascem dos MÓDULOS e AUTOMAÇÕES reais respondidos.
    const briefBenefits = brief?.modules.length
      ? brief.modules.slice(0, 6).map((m) => `${cap(m)} sob controle, sem planilha paralela`)
      : [];
    const briefFeatures = brief
      ? [
          ...brief.modules.slice(0, 4).map((m) => `Módulo de ${m.toLowerCase()} completo`),
          ...brief.automations.slice(0, 3).map((a) => cap(a)),
          ...brief.ai.slice(0, 2).map((a) => `${cap(a)} com IA`),
          ...brief.integrations.slice(0, 2).map((i) => `Integração com ${i}`),
        ]
      : [];
    const benefits = briefBenefits.length ? briefBenefits : benefitsSrc.length ? shuffled(benefitsSrc, rnd) : benefitsSrc;
    const features = briefFeatures.length ? briefFeatures : featuresSrc.length ? shuffled(featuresSrc, rnd) : featuresSrc;
    const testimonialCards = generateNicheTestimonials(niche?.slug ?? niche?.label ?? category, `${seed || `${niche?.slug ?? category}|${entities.slice(0, 3).join(",")}`}|${creationVariationSeed()}`, 8, { voice: "operator" });
    const testimonials = L?.socialProof?.length
      ? shuffled(L.socialProof, rnd).map((t) => t.author ? `"${t.quote}" — ${t.author}${t.role ? `, ${t.role}` : ""}` : t.quote)
      : testimonialCards.map((t) => `"${t.quote}" — ${t.name}, ${t.role}${t.company ? ` (${t.company})` : ""}`);
    const ctaLabel = pick([L?.cta ?? "Criar conta", "Criar conta", "Começar agora grátis", "Quero experimentar", "Criar minha conta"], rnd);
    const secondaryLabel = pick(["Entrar", "Já tenho conta", "Fazer login"], rnd);
    const heroProps: Record<string, unknown> = {};
    if (heroSub) heroProps.subtitle = heroSub;
    if (heroImage) heroProps.image = heroImage;
    if (L?.pain) heroProps.pain = L.pain;
    if (L?.transformation) heroProps.transformation = L.transformation;
    // CTA sempre presente na landing comercial: intenção declarada tem
    // prioridade; sem ela, cai no CTA canônico de cadastro.
    heroProps.primaryCta = brief?.linkIntent.intentDetected && brief.linkIntent.destination
      ? { label: brief.linkIntent.label || ctaLabel, href: brief.linkIntent.destination }
      : { label: ctaLabel, href: "/signup" };
    heroProps.secondaryCta = { label: secondaryLabel, href: "/login" };


    // Títulos comerciais rotativos — mesmo nicho, apresentação sempre distinta.
    const benefitsTitle = pick(
      nicheLabel
        ? [`Tudo o que sua ${nicheLabel} precisa em um só lugar`, `A ${nicheLabel} moderna começa aqui`, `Menos planilhas, mais ${nicheLabel}`, `Sua ${nicheLabel} no controle`]
        : ["Tudo o que o seu negócio precisa em um só lugar", "Menos planilhas, mais resultado", "O seu negócio no controle", "Feito para escalar com você"],
      rnd,
    );
    const featuresTitle = pick(["Tenha controle completo da sua operação", "Recursos que fazem diferença no dia a dia", "Feito para simplificar sua rotina", "Poder de verdade, sem complicação"], rnd);
    const howTitle = pick(["Comece em minutos, sem complicação", "Simples de começar, fácil de manter", "Do zero ao operando em 3 passos", "Ative em poucos minutos"], rnd);
    const testimonialsTitle = pick(["Quem já usa, recomenda", "Histórias reais de quem transformou o negócio", "O que dizem nossos clientes", "Prova social que fala por si"], rnd);
    const pricingTitle = pick(["Planos que crescem com você", "Preços justos, sem surpresa", "Escolha o plano ideal", "Investimento que se paga"], rnd);
    const faqTitle = pick(["Ainda tem dúvidas?", "Perguntas frequentes", "Tire suas dúvidas antes de começar", "As dúvidas mais comuns"], rnd);
    const briefCtaTitle = brief && (brief.goal || brief.name)
      ? pick([
          brief.goal ? `Comece hoje a ${noDot(brief.goal).toLowerCase()}` : `Comece hoje com ${brief.name}`,
          brief.name ? `${brief.name} pronto para usar em minutos` : "",
          brief.audience ? `Feito para ${brief.audience.toLowerCase()}` : "",
        ].filter(Boolean), rnd)
      : "";
    const ctaTitle = briefCtaTitle || pick(
      nicheLabel
        ? [`Transforme sua ${nicheLabel} hoje mesmo`, `Sua ${nicheLabel} merece um sistema à altura`, `Comece agora e sinta a diferença na sua ${nicheLabel}`]
        : ["Comece agora — é rápido e sem risco", "Dê o próximo passo com a gente", "Pronto para transformar seu negócio?"],
      rnd,
    );

    // Rotação de imagens entre zonas (hero/meio/final) por seed.
    const pool = [images.hero, images.features, images.benefits].filter(Boolean) as string[];
    const rot = shuffled(pool, rnd);
    const heroImg = rot[0] ?? heroImage;
    const midImage = rot[1] ?? rot[0];
    const finalImage = rot[2] ?? rot[1] ?? rot[0];
    if (heroImg) heroProps.image = heroImg;

    // FUNDOS — se o nicho do prompt tiver fundo cinematográfico no catálogo,
    // o hero nasce já com ele (as palavras continuam vindo do prompt).
    const autoBg = matchHeroBackground(nicheLabel, brief?.name, brief?.goal, brief?.audience, heroHeadline);
    if (autoBg && !heroProps.backgroundImage) {
      heroProps.backgroundImage = autoBg.url;
      heroProps.backgroundOverlay = autoBg.overlay;
      heroProps.backgroundTextSide = autoBg.textSide;
    }

    // VARIAÇÃO ESTRUTURAL (não só de copy): a narrativa da landing muda por
    // seed. Antes, TODA landing gerada tinha exatamente a mesma ordem de 9
    // seções — principal causa da "cara de template preenchido por prompt".
    const hero = { kind: "hero", title: heroHeadline, props: { ...heroProps, zone: "hero", variant: `${heroHeadline}|${seed}` } } as Section;
    const benefitsSec = { kind: "benefits", title: benefitsTitle,
      props: { zone: "problem", ...(benefits.length ? { items: benefits } : {}) } } as Section;
    const featuresSec = { kind: "features", title: featuresTitle,
      props: { zone: "solution", ...(features.length ? { items: features } : {}) } } as Section;
    const howSec = { kind: "how-it-works", title: howTitle, props: { zone: "solution" } } as Section;
    const testimonialsSec = { kind: "testimonials", title: testimonialsTitle,
      props: { zone: "transformation", testimonials: testimonialCards, ...(testimonials?.length ? { items: testimonials } : {}) } } as Section;
    const pricingSec = { kind: "pricing", title: pricingTitle, props: { zone: "transformation" } } as Section;
    const faqSec = { kind: "faq", title: faqTitle,
      props: { zone: "transformation", ...(L?.faq?.length ? { items: L.faq } : {}) } } as Section;
    const ctaHref = brief?.linkIntent.intentDetected && brief.linkIntent.destination
      ? brief.linkIntent.destination
      : "/signup";
    const ctaSec = { kind: "cta", title: ctaTitle, props: {
      zone: "final",
      href: ctaHref,
      primaryCta: { label: brief?.linkIntent.label || ctaLabel, href: ctaHref },
      secondaryCta: { label: secondaryLabel, href: "/login" },
      ...(finalImage ? { image: finalImage } : {})
    } } as Section;


    // ARCHITECTURE DECISION ENGINE — a narrativa, o conjunto de seções, o
    // hero, a navegação e o estilo dos componentes nascem da ARQUITETURA
    // decidida para este projeto (nunca de um layout padrão).
    const prompt = brief?.sourcePrompt?.toLowerCase() || "";
    const { arch, tokens } = resolveArch("landing.legacy.architecture", () => ({
      arch: decideArchitecture({
        niche: niche?.slug, label: nicheLabel || niche?.label, entities,
        positioning: brief ? `${brief.goal} ${brief.problem} ${brief.audience}`.trim() : (L?.promise ?? L?.transformation ?? ""),
        seed: `${seed || (niche?.slug ?? category)}|${brief ? `${brief.name}|${brief.modules.join(",")}` : ""}`,
      }).arch,
      seed: `${seed}|${brief?.name ?? ""}|${nicheLabel ?? ""}`,
    }));

    // SOBERANIA DO PROMPT: Ajuste forçado de grid baseado em termos literais do usuário
    if (prompt.includes("bento")) arch.grid = "bento";
    else if (prompt.includes("assimétrico") || prompt.includes("asymmetric")) arch.grid = "asymmetric";
    else if (prompt.includes("minimal")) arch.grid = "single";



    heroProps.variant = `${arch.hero}|${arch.id}|${heroHeadline}|${seed}`;
    heroProps.arch = tokens;

    const galleryTitle = pick(["Veja de perto", "Nosso espaço em imagens", "Uma amostra do resultado"], rnd);
    const integrationsTitle = pick(["Conecte com o que você já usa", "Integrações nativas", "Seu ecossistema conectado"], rnd);
    const timelineTitle = pick(["Como acompanhamos cada caso", "Da entrada ao desfecho", "Cada etapa registrada"], rnd);
    const metricsTitle = pick(["Resultados que aparecem no caixa", "Números de quem já usa", "O impacto em poucos meses"], rnd);
    const midCtaTitle = pick(["Comece hoje mesmo", "Experimente sem compromisso", "Dê o primeiro passo agora"], rnd);

    const byKey: Record<string, Section> = {
      benefits: benefitsSec,
      features: featuresSec,
      "how-it-works": howSec,
      testimonials: testimonialsSec,
      pricing: pricingSec,
      faq: faqSec,
      cards: { kind: "cards", title: galleryTitle, props: { zone: "solution" } } as Section,
      integrations: { kind: "integrations", title: integrationsTitle, props: { zone: "solution" } } as Section,
      timeline: { kind: "timeline", title: timelineTitle, props: { zone: "solution" } } as Section,
      metrics: { kind: "metrics", title: metricsTitle, props: { zone: "transformation" } } as Section,
      cta: { kind: "cta", title: midCtaTitle, props: { 
        zone: "solution", 
        ...(brief?.linkIntent.intentDetected && brief.linkIntent.destination ? {
          href: brief.linkIntent.destination,
          primaryCta: { label: brief.linkIntent.label || ctaLabel, href: brief.linkIntent.destination }
        } : {}),
        secondaryCta: (brief?.linkIntent.intentDetected) ? { label: secondaryLabel, href: "/login" } : undefined
      } } as Section,
      stats: { kind: "stats", title: metricsTitle, props: { zone: "transformation" } } as Section,
      media: { kind: "media", title: timelineTitle, props: { zone: "solution" } } as Section,
      map: { kind: "map", title: "Onde a plataforma atua", props: { zone: "solution" } } as Section,
    };


    // VOCABULÁRIO DE SEÇÕES VARIÁVEL — os papéis-base seguem sendo contrato
    // de qualidade da landing SaaS; a diversidade vem de um pool AMPLIADO de
    // blocos extras (2 a 5 por projeto) e da ordem narrativa personalizada.
    const CORE_ROLES = ["benefits", "features", "how-it-works", "testimonials", "pricing", "faq"];
    const keptCore = new Set(CORE_ROLES);

    const EXTRA_POOL = ["metrics", "integrations", "timeline", "cta", "stats", "cards", "media", "map"];
    const extraBudget = 2 + Math.floor(rnd() * 4); // 2..5 blocos extras
    const keptExtras = new Set(shuffled(EXTRA_POOL, rnd).slice(0, extraBudget));

    const narrative: string[] = [...arch.narrative];
    const narrativeOrder = [
      ...narrative,
      ...CORE_ROLES.filter((k) => !narrative.includes(k)),
      ...EXTRA_POOL.filter((k) => !narrative.includes(k)),
    ];
    const ordered = narrativeOrder.filter((k) => keptCore.has(k) || keptExtras.has(k));
    if (ordered.length > 3 && rnd() < 0.6) {
      const i = 1 + Math.floor(rnd() * (ordered.length - 2));
      [ordered[i], ordered[i + 1]] = [ordered[i + 1], ordered[i]];
    }
    const body = ordered.map((k) => byKey[k]).filter(Boolean);


    // Ritmo visual das 3 zonas: hero (topo), UMA imagem no miolo e a imagem
    // final no CTA. Atribuída DEPOIS da ordenação, para nunca empilhar duas
    // imagens em seções vizinhas, seja qual for a narrativa da arquitetura.
    const full = [hero, ...body, ctaSec];
    if (midImage && full.length >= 5) {
      const MIDDLE = ["features", "how-it-works", "benefits"];
      const cand = full
        .map((sec, i) => ({ i, k: (sec as { kind: string }).kind }))
        .filter((x) => x.i >= 2 && x.i <= full.length - 3 && MIDDLE.includes(x.k));
      const chosen = cand.length ? cand[Math.floor(rnd() * cand.length)].i : -1;
      if (chosen >= 0) {
        full[chosen] = {
          ...full[chosen],
          props: { ...(full[chosen] as { props?: Record<string, unknown> }).props, image: midImage },
        } as Section;
      }
    }
    const bodyRhythm = full.slice(1, -1);
    const ctaFinal = full[full.length - 1];


    const withArch = (s: Section, i: number): Section => ({
      ...s,
      props: {
        ...(s as { props?: Record<string, unknown> }).props,
        arch: tokens,
        component: architectureKind(arch, (s as { kind: string }).kind, i, seed),
      },
    }) as Section;

    const footer = { kind: "footer", title: "", props: { variant: arch.footer } } as Section;
    return [full[0], ...bodyRhythm, ctaFinal, footer].map(withArch);
  }
  if (t === "auth" || /^(signup|login|cadastro|entrar|recuperar-senha|reset)$/.test(slug))
    // Tela de auth REAL (formulário + painel de marca) — uma única section.
    // O antigo par `auth-split` (banner) + `form` (stub) fazia o login parecer
    // uma landing com um card solto por cima.
    return [
      { kind: "auth-split", title: page.title, props: authProps(intent ?? null, slug, page.title) } as unknown as Section,
    ];

  // WEBSITE STRUCTURAL CONTRACT — páginas internas de SITE são páginas de
  // CONTEÚDO, nunca telas CRUD. Aqui morre o colapso "detail/tabs/timeline".
  if (intent && isWebsiteContentPage(intent.projectType, page)) {
    return websiteContentSections(intent, page, slug, niche, seed);
  }

  if (t === "dashboard" || slug === "dashboard" || slug === "painel") {
    // FrontendManifest é a ÚNICA fonte de verdade quando disponível.
    // Sem manifest, fallback é derivado do contexto real (módulos + entidades),
    // nunca de templates fixos por categoria ou de niche.dashboardMetrics.
    if (frontendDashboard && (frontendDashboard.widgets?.length ?? 0) > 0) {
      return dashboardFromManifest(frontendDashboard, niche ?? null, entities, seed);
    }
    void category;
    return dashboardFromContext(entities, modules, niche, seed);
  }

  // CRUD DIRIGIDO PELA ENTIDADE — a estrutura da tela nasce da natureza do
  // dado (agenda, quadro, mapa, catálogo, timeline, wizard, ficha, tabela),
  // nunca do mesmo par "filtros + tabela + form" para tudo.
  const crud = (): Section[] => {
    const { layout, why } = crudLayoutFor(entity ?? page.title, intent ?? null);
    return crudBlocks(layout, page.title, entity, intent ?? null).map((b) => ({
      kind: b.kind, title: b.title,
      ...((b.props as { data?: string } | undefined)?.data ? { data: (b.props as { data?: string }).data } : {}),
      props: { why: `${why}; ${b.why}`, evidence: b.evidence, layout },
    })) as unknown as Section[];
  };

  if (t === "list" || slug === "notifications" || slug === "notificacoes") return crud();

  if (t === "form")
    return [
      { kind: "page-header", title: page.title, data: entity },
      { kind: "form", title: page.title, data: entity },
    ];
  if (t === "detail")
    return [
      { kind: "detail", title: page.title, data: entity },
      { kind: "tabs", title: "Mais informações" },
      { kind: "timeline", title: "Histórico", data: entity },
      { kind: "activity-feed", title: "Atividade" },
    ];
  if (t === "report" || slug === "reports" || slug === "relatorios")
    return [
      { kind: "kpi-grid", title: intent?.goal ? `Resumo — ${stripDot(intent.goal)}` : "Resumo" },
      { kind: "chart-line", title: intent?.modules[0] ? `Evolução de ${intent.modules[0].toLowerCase()}` : "Tendência" },
      { kind: "chart-bar", title: intent?.modules[1] ? `Comparativo por ${intent.modules[1].toLowerCase()}` : "Comparativo" },
      { kind: "table", title: "Detalhamento", data: entity },
    ];
  if (t === "settings" || slug === "settings" || slug === "configuracoes" ||
      slug === "profile" || slug === "perfil")
    return [
      { kind: "tabs", title: page.title },
      { kind: "settings-form", title: "Preferências" },
    ];
  if (slug === "integrations" || slug === "integracoes")
    return [{ kind: "integrations", title: "Integrações disponíveis" }];
  if (slug === "calendar" || t === "calendar" || slug === "agenda")
    return [{ kind: "calendar", title: page.title }, { kind: "form", title: "Novo evento", data: entity }];
  if (slug === "kanban" || t === "kanban" || slug === "board")
    return [{ kind: "kanban", title: page.title, data: entity }, { kind: "filters", title: "Filtros" }];
  if (slug === "chat" || t === "chat") return [{ kind: "chat", title: page.title }];
  return crud();
}

/**
 * Compõe a UI final do projeto. Idempotente — só preenche seções vazias
 * das páginas que a IA já definiu. NÃO injeta páginas, navegação ou módulos
 * extras (IA é a fonte única da arquitetura).
 */
export function composeUI(spec: SystemSpec, category: string, pack?: NichePack, variant?: string): SystemSpec {
  // AUTORIDADE CRIATIVA — o Creative Blueprint congelado pelo Creative Brain
  // é a única fonte de decisões visuais durante toda esta composição.
  const activeCreative = getCreativeBlueprintFromSpec(spec);
  setActiveCreativeBlueprint(activeCreative);

  // FONTE ÚNICA — o container `blueprint` é ARTEFATO DE SAÍDA do UI Composer.
  // Nenhuma camada anterior pode pré-fabricá-lo; se vier vazio, o Composer o
  // materializa aqui (nunca devolve a spec intocada silenciosamente).
  const existingBlueprint = (spec as unknown as { blueprint?: Blueprint }).blueprint;
  const blueprint: Blueprint = existingBlueprint ?? ({ pages: [] } as unknown as Blueprint);
  (spec as unknown as { blueprint?: Blueprint }).blueprint = blueprint;

  // DESIGN BRIDGE (P0.1) — as decisões do Creative Brain viram tokens reais
  // em blueprint.design; sem isto o renderer cairia no SURFACE_FALLBACK.
  if (activeCreative) {
    (blueprint as unknown as { design?: Record<string, unknown> }).design =
      applyCreativeDesign(
        (blueprint as unknown as { design?: Record<string, unknown> }).design,
        activeCreative,
      ) as never;
  }





  const entities = (spec.entities ?? []).map((e) => e.name);
  const cat = (category || "").toLowerCase();
  const niche = resolveNicheBlueprint(spec.intention?.niche || (pack ? pack.key : null));
  console.log(`[niche-trace] composeUI :: category=${cat} specNiche=${spec.intention?.niche ?? "-"} packNiche=${pack?.key ?? "-"} resolvedNiche=${niche?.slug ?? "-"} entities=[${entities.join(",")}]`);

  // FrontendManifest é a única fonte de verdade para o dashboard.
  // Preferimos o dashboard do perfil admin/dono/owner; senão o primeiro.
  const frontend = (spec as unknown as { frontend?: FrontendManifest }).frontend ?? null;
  const dashboards = frontend?.dashboards ?? [];
  const frontendDashboard: FrontendDashboardManifest | null =
    dashboards.find((d) => /admin|dono|owner|propriet/i.test(d.role)) ?? dashboards[0] ?? null;
  // BLOCO 2 — FrontendManifest é a única fonte oficial quando presente.
  (spec as unknown as { frontendSource?: "manifest" | "legacy" }).frontendSource = frontend ? "manifest" : "legacy";
  if (frontendDashboard) {
    console.log(`[niche-trace] composeUI :: dashboard source=frontend_manifest role=${frontendDashboard.role} widgets=${frontendDashboard.widgets?.length ?? 0}`);
  }



  const pages: BlueprintPage[] = [...(blueprint.pages ?? [])];

  // DYNAMIC NAVIGATION — navegação e páginas essenciais são materializadas
  // a partir do FrontendManifest (que reflete Documento Mestre + módulos +
  // permissões). Sem tabelas fixas por categoria.
  const nav: Array<{ label: string; route: string; group?: string }> = [...(spec.navigation ?? [])];
  const norm = (s: string) => (s || "").toLowerCase().replace(/^\/+|\/+$/g, "") || "home";
  const bySlug = new Map(pages.map((p) => [norm(p.slug), p]));
  const navSlugs = new Set(nav.map((n) => norm((n as { route?: string }).route || (n as { label?: string }).label || "")));

  applyNavigationFromManifest(frontend, spec, pages, bySlug, navSlugs, nav, entities, norm);

  // ROLE EXPERIENCE — quando existir, é a FONTE OFICIAL da experiência por
  // perfil (namespaced `/${roleSlug}/...`). FrontendManifest fica como fonte
  // intermediária. Sem RoleExperienceManifest, mantém-se o fallback legado.
  const roleExperiences = (spec as unknown as { roleExperiences?: RoleExperienceManifest[] }).roleExperiences;
  const roleReport = applyRoleExperiences(roleExperiences, pages, bySlug, nav, navSlugs, entities, norm);
  if (roleReport.rolesMaterialized.length) {
    console.log(`[role-experience] composeUI :: roles=[${roleReport.rolesMaterialized.join(",")}] pagesAdded=${roleReport.pagesAdded} navAdded=${roleReport.navAdded}`);
    (spec as unknown as { roleExperienceMaterialization?: unknown }).roleExperienceMaterialization = {
      status: "MATERIALIZED",
      roles: roleReport.rolesMaterialized,
      pagesAdded: roleReport.pagesAdded,
      navAdded: roleReport.navAdded,
    };
  } else {
    (spec as unknown as { roleExperienceMaterialization?: unknown }).roleExperienceMaterialization = {
      status: "FALLBACK_FRONTEND_MANIFEST",
      roles: [],
      pagesAdded: 0,
      navAdded: 0,
    };
  }

  spec.navigation = nav;


  // NICHE PACK: nenhuma navegação nasce da biblioteca de nichos. Todo item
  // de menu vem do FrontendManifest (applyNavigationFromManifest).

  // R24 — SaaS 3-Layers.
  // PRODUCT: nenhuma página global fixa. Todas as telas de produto nascem do
  // FrontendManifest (sidebar/screens/dashboards) — materializadas acima em
  // `applyNavigationFromManifest` — ou do CRUD por entidade real.
  // MARKETING + AUTH: camadas contratuais (não são páginas de negócio) —
  // landing pública e entrada de sessão, exigidas pelo contrato R24.
  const isApplication = (spec as any).projectIntent === "application" || (spec as any).intention?.intent === "application";
  const isSaaSCat = !isApplication && (cat === "saas" || cat === "internal" || cat === "app" || cat === "marketplace");
  // WEBSITE/LANDING não é SaaS: não recebe camada de sessão nem página de planos
  // por contrato. Site institucional com /login e /planos órfãos era ruído
  // estrutural — as páginas de site vêm exclusivamente do Documento Mestre.
  const marketingSite = isMarketingSite(
    ((extractMasterDocument(spec)?.identity as any)?.projectType) as string | undefined,
  ) && !isApplication && !isSaaSCat;
  const layerPages: Array<{ slug: string; title: string; type: BlueprintPage["type"] }> = isApplication
    ? [
        { slug: "login", title: "Entrar", type: "auth" as BlueprintPage["type"] },
        { slug: "signup", title: "Criar conta", type: "auth" as BlueprintPage["type"] },
        { slug: "recuperar-senha", title: "Recuperar senha", type: "auth" as BlueprintPage["type"] },
      ]
    : marketingSite
      ? [{ slug: "home", title: "Home", type: "landing" as BlueprintPage["type"] }]
      : [
        { slug: "home", title: "Home", type: "landing" as BlueprintPage["type"] },
        { slug: "planos", title: "Planos", type: "landing" as BlueprintPage["type"] },
        { slug: "signup", title: "Criar conta", type: "auth" as BlueprintPage["type"] },
        { slug: "login", title: "Login", type: "auth" as BlueprintPage["type"] },
        { slug: "recuperar-senha", title: "Recuperar senha", type: "auth" as BlueprintPage["type"] },
      ];

  for (const g of layerPages) {
    const key = g.slug || "home";
    if (!bySlug.has(key)) {
      const p: BlueprintPage = {
        slug: g.slug, title: g.title, type: g.type, module: entities[0], sections: [],
        meta: {
          origin: "r24_contract_layer",
          why: isApplication 
            ? `camada AUTH necessária para APPLICATION`
            : "camada MARKETING/AUTH obrigatória pelo contrato R24 do Nexora",
          evidence: ["contract:R24", `layer:${g.type}`, `intent:${isApplication ? 'application' : 'saas'}`],
          trace: { origin: "r24_contract_layer", chain: ["master_document", "product_reasoning", "business_runtime", "frontend_manifest", "ui_composer"] },
        },
      } as BlueprintPage;
      pages.push(p); bySlug.set(key, p);
    } else {
      const existing = bySlug.get(key)!;
      const t = (existing.title || "").toLowerCase();
      const needsAudit =
        (key === "home" && !t.includes("home")) ||
        (key === "signup" && !t.includes("criar conta")) ||
        (key === "login" && !t.includes("login"));
      if (needsAudit) existing.title = g.title;
    }
  }

  // PRODUCT LAYER GATE — sem página de produto derivada (manifest ou entidade
  // real), o pipeline BLOQUEIA. Nenhum fallback é criado.
  // Uso do isApplication já definido acima
  const contractSlugs = new Set(["home", "planos", "signup", "login", "recuperar-senha"]);
  const productPages = pages.filter((p) => !contractSlugs.has(norm(p.slug) || "home"));
  
  if (!isApplication && isSaaSCat && productPages.length === 0) {
    throw new UiCompositionBlockedError(
      "MISSING_PRODUCT_LAYER_SOURCE: nenhuma página de PRODUCT derivada do FrontendManifest ou de entidades reais. Fallbacks globais foram removidos — corrija o Documento Mestre / Frontend Engine.",
    );
  }

  // R24 · PRODUCT LAYER — módulos do NicheBlueprint quando spec veio vazio.
  if (isSaaSCat && (!spec.modules || spec.modules.length === 0) && niche?.modules?.length) {
    spec.modules = niche.modules.map((m) => ({
      name: m.name,
      label: m.name,
      entities: [],
      routes: [],
    }));
  }

  // NAV COVERAGE GATE — rota de navegação sem página materializada pela
  // cadeia oficial é violação arquitetural. Nenhuma página é sintetizada.
  const orphanNav = (nav as Array<{ route?: string; label?: string }>)
    .map((n) => norm(n.route || n.label || ""))
    .filter((slug) => slug && !bySlug.has(slug));
  if (orphanNav.length) {
    throw new UiCompositionBlockedError(
      `PRODUCT_PAGE_WITHOUT_ORIGIN: rotas de navegação sem página oficial [${orphanNav.join(", ")}]. Corrija o FrontendManifest — a síntese por inferência foi removida.`,
    );
  }

  // DETERMINISMO (P1) — a variação vem do projeto, nunca do relógio ou do RNG.
  // Mesmo Documento Mestre ⇒ mesmo nonce ⇒ mesmo projeto.
  const variantNonce = variant
    ?? (spec as { __variant?: string }).__variant
    ?? activeCreative?.signature
    ?? activeCreative?.projectSeed
    ?? `${cat}|${spec.intention?.business ?? ""}|${spec.intention?.goal ?? ""}|${entities.join(",")}`;
  const landingBrief = landingBriefFromMaster(spec);
  // Evolução: Injeção de Direção Criativa no Intent
  const direction = (activeCreative as any)?.creativeDirection as CreativeDirectionDocument | undefined;
  
  // Documento Mestre = fonte da UI (landing, auth, CRUD, microcopy).
  const projectIntent = buildProjectIntent(spec);
  
  if (projectIntent && direction) {
    // Aplicar regras de Layout Strategy do Creative Director
    if (direction.layout_strategy.bento_layouts) {
      (projectIntent as any).layoutStrategy = "bento";
    }
    if (direction.layout_strategy.asymmetric_elements) {
      (projectIntent as any).asymmetric = true;
    }
  }

  // NEXORA V37.1 — Multi-page Materialization Loop
  const md = extractMasterDocument(spec);
  const projectType = (md?.identity as any)?.projectType;
  const siteMap = (md?.identity as any)?.siteMap;

  if (projectType === "website" && siteMap?.pages?.length) {
    for (const p of siteMap.pages) {
      const slugKey = norm(p.slug);
      if (bySlug.has(slugKey)) continue;

      const synth: BlueprintPage = {
        slug: slugKey,
        title: p.title,
        type: slugKey === "home" ? "landing" : "content",
        module: entities[0],
        sections: [],
        meta: {
          origin: "master_document",
          why: `página "${p.title}" declarada no siteMap do Documento Mestre`,
          evidence: [`master_document.identity.siteMap.pages:${p.slug}`],
          trace: { 
            origin: "master_document", 
            purpose: p.purpose,
            siteMapIndex: siteMap.pages.indexOf(p)
          },
        }
      };
      pages.push(synth);
      bySlug.set(slugKey, synth);
      
      // Injeta navegação se não existir
      if (!navSlugs.has(slugKey)) {
        nav.push({ label: p.title, route: `/${slugKey}` });
        navSlugs.add(slugKey);
      }
    }
  }

  // Materializa seções de cada página se estiverem vazias
  for (const page of pages) {
    if ((page.sections ?? []).length > 0) continue;
    
    // Injeta a página atual no intent para o landingPlan saber o contexto (V37.1)
    const contextIntent = projectIntent ? { ...projectIntent, currentPage: norm(page.slug) } : null;
    
    // R24 — SaaS 3-Layers: Se for página de contrato (auth/landing) ou website multi-página, 
    // usamos o sectionsForPage que já lida com intent e roteamento interno.
    const sections = sectionsForPage(
      page, 
      cat, 
      entities, 
      niche, 
      variantNonce, 
      frontendDashboard, 
      spec.modules, 
      landingBrief, 
      contextIntent
    );
    
    page.sections = sections;
  }

  // V33: RESPONSIVE INTELLIGENCE INTEGRATION
  const creativeDirection = (activeCreative as any)?.creativeDirection;
  const { arch, tokens } = resolveArch("responsive", () => ({ 
    arch: decideArchitecture({ niche: cat, seed: variantNonce }).arch, 
    seed: variantNonce 
  }));
  
  if (projectIntent && creativeDirection) {
    const composition = composePageStructure(projectIntent, creativeDirection, arch, composeSiteArchitecture(projectIntent));
    const motionStrategy = decideMotionStrategy(projectIntent, creativeDirection, arch, composition);
    const artDirection = decideArtDirection(projectIntent, creativeDirection, arch, composition, motionStrategy);
    const responsiveStrategy = decideResponsiveStrategy(projectIntent, creativeDirection, arch, composition);

    (blueprint as any).motionStrategy = motionStrategy;
    (blueprint as any).artDirection = artDirection;
    (blueprint as any).responsiveStrategy = responsiveStrategy;

    for (const p of pages) {
      const sections: Section[] = [];
      const blocks = p.sections as unknown as UiBlock[];

      blocks.forEach((block, idx) => {
        const sectionComp = composition.sections[block.kind + idx] || { pattern: "minimal", alignment: "center", hierarchy: "secondary", width: "contained", density: "balanced", spacing: { paddingY: "4rem", gap: "2rem" } };
        const motionProps = applyMotionToBlock(block, motionStrategy, sectionComp as any, idx);
        const assetConfig = applyArtDirectionToBlock(block, artDirection, sectionComp as any, idx);
        const responsiveConfig = applyResponsiveToBlock(block, responsiveStrategy, sectionComp as any, idx);

        sections.push({
          kind: block.kind,
          title: block.title,
          props: {
            ...(block.props ?? {}),
            composition: sectionComp,
            motion: motionProps,
            assetConfig,
            responsiveConfig,
          },
        });
      });
      p.sections = sections as any;
    }
  }

  // Verificação final: página sem seções recebe fallback mínimo consistente.
  // Em SITE, o fallback é narrativo (nunca kpi-grid/activity-feed de app).
  const safe = pages.map((p) => {
    if ((p.sections ?? []).length > 0) return p;
    if (projectIntent && isWebsiteContentPage(projectIntent.projectType, p)) {
      const contract = contractForPage(p, (projectIntent.pageBlueprints || []).find((b) => b.slug === norm(p.slug)) || null);
      return {
        ...p,
        sections: [
          ...contract.plannedKinds.slice(0, contract.minSections).map((kind) => ({
            kind,
            title: kind === "hero" ? p.title : undefined,
            props: { why: `fallback estrutural do contrato de página (${contract.pageType})` },
          })),
          { kind: "footer", title: "" },
        ] as unknown as Section[],
      };
    }
    return {
      ...p,
      sections: [
        { kind: "kpi-grid", title: p.title } as Section,
        { kind: "activity-feed", title: "Atividade" } as Section,
      ],
    };
  });

  // AUDITORIA PLANEJADO × GERADO — perda estrutural deixa de ser silenciosa.
  if (projectIntent && isMarketingSite(projectIntent.projectType)) {
    const contracts = new Map<string, WebsitePageContract>();
    for (const p of safe) {
      const slugKey = norm(p.slug) || "home";
      const bp = (projectIntent.pageBlueprints || []).find((b) => b.slug === slugKey) || null;
      contracts.set(slugKey, contractForPage(p, bp));
    }
    const structural = auditStructuralIntegrity(
      projectIntent.websiteType || projectIntent.projectType || "website",
      safe as Array<{ slug?: string; type?: string; sections?: Array<{ kind?: string }> }>,
      contracts,
    );
    (spec as unknown as { structuralIntegrity?: unknown }).structuralIntegrity = structural;
    if (!structural.ok) {
      console.warn(`[structural-integrity] perdas: ${structural.losses.join(" | ")}`);
    }
  }


  // ORDEM DE GERAÇÃO OFICIAL — Landing (público) → Auth → Product (interno).
  const layerOf = (p: BlueprintPage): number => {
    const t = (p.type || "").toLowerCase();
    const s = norm(p.slug);
    if (t === "landing" || ["", "home", "landing", "inicio", "planos", "pricing"].includes(s)) return 0;
    if (t === "auth" || /^(signup|login|cadastro|entrar|recuperar-senha|reset)$/.test(s)) return 1;
    return 2;
  };
  const ordered = safe
    .map((p, i) => ({ p, i, l: layerOf(p) }))
    .sort((a, b) => (a.l - b.l) || (a.i - b.i))
    .map((x) => x.p);

  // CONTRATO DE CONVERSÃO: nenhuma seção de CTA pode existir sem chamada à
  // ação navegável — vale para blocos vindos de qualquer motor/variação.
  for (const p of ordered) {
    const t = String((p as { type?: string }).type ?? "");
    if (t === "dashboard" || t === "module" || t === "auth") continue;
    for (const s of ((p as { sections?: Section[] }).sections ?? [])) {
      if (!/^cta(-final)?$/.test(String((s as { kind?: string }).kind ?? ""))) continue;
      const props = ((s as { props?: Record<string, unknown> }).props ??= {}) as Record<string, unknown>;
      const existing = props.primaryCta as { label?: string; href?: string } | undefined;
      if (existing?.label && existing?.href) continue;
      const href = typeof props.href === "string" && props.href ? (props.href as string) : "/signup";
      props.href = href;
      props.primaryCta = { label: existing?.label || "Criar conta", href };
      if (!props.secondaryCta) props.secondaryCta = { label: "Entrar", href: "/login" };
    }
  }


  // Páginas declaradas explicitamente pelo usuário no spec de entrada têm
  // rastreabilidade legítima: a origem é o próprio pedido, não invenção do motor.
  const declaredSlugs = new Set(
    [
      ...(Array.isArray((spec as unknown as { pages?: BlueprintPage[] }).pages) ? (spec as unknown as { pages: BlueprintPage[] }).pages : []),
      ...(Array.isArray(blueprint?.pages) ? blueprint.pages : []),
    ].map((p) => norm(p?.slug)),
  );
  for (const p of ordered) {
    const meta = ((p as { meta?: Record<string, unknown> }).meta ?? {}) as Record<string, unknown>;
    if (typeof meta.origin === "string" && meta.origin) continue;
    if (!declaredSlugs.has(norm(p.slug))) continue;
    (p as { meta?: Record<string, unknown> }).meta = {
      ...meta,
      origin: "user_spec",
      why: (meta.why as string) || "página declarada pelo usuário no spec de entrada",
      evidence: Array.isArray(meta.evidence) && meta.evidence.length ? meta.evidence : ["spec.pages"],
      trace: meta.trace ?? { origin: "user_spec", slug: p.slug },
    };
  }

  // CORREÇÃO 5/6 — PAGE ORIGIN VALIDATION + TRACEABILITY AUDIT.
  const pageOriginAudit = auditPageOrigins(ordered);

  (spec as unknown as { pageOriginAudit?: unknown }).pageOriginAudit = pageOriginAudit;
  if (pageOriginAudit.blocked.length) {
    throw new UiCompositionBlockedError(
      `PAGE_ORIGIN_VALIDATION_FAILED: ${pageOriginAudit.blocked.length}/${pageOriginAudit.total} páginas sem rastreabilidade oficial — ${pageOriginAudit.blocked
        .map((b) => `${b.slug || "home"} (${b.reasons.join("; ")})`)
        .join(" | ")}`,
    );
  }

  const newBlueprint: Blueprint = { ...blueprint, pages: ordered };
  (spec as unknown as { blueprint: Blueprint }).blueprint = newBlueprint;
  (spec as unknown as { pages: BlueprintPage[] }).pages = newBlueprint.pages;
  return spec;
}
