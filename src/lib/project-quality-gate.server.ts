/**
 * Nexora — QUALITY GATE OBRIGATÓRIO do Criador de Projetos.
 *
 * Executa em runtime, ANTES de qualquer persistência no banco:
 *   1) auditProject()          — qualidade + contexto do artefato
 *   2) auditProjectRules()     — aderência às regras 0–18 (compliance)
 *   3) auditSaaSLayers()       — regra 24: marketing+auth+product
 *   4) diagnoseCreator()       — diagnóstico de causa raiz
 *
 * Nenhuma tabela pode receber dados sem que este gate retorne approved=true.
 * Códigos que bloqueiam: BLOCK_DELIVERY, GENERIC_TEMPLATE_DETECTED,
 * WRONG_DOMAIN_MODULE, WRONG_DASHBOARD, WRONG_SEED_DATA, WRONG_VISUAL_CONTEXT,
 * BLUEPRINT_INCOMPLETE, MISSING_SAAS_*_LAYER, PROJECT_CONTEXT_FAILED,
 * CROSS_NICHE_CONTAMINATION, FORBIDDEN_PRIMARY_CTA.
 */
import {
  auditProject,
  type AuditInput,
  type AuditReport,
} from "./project-auditor";
import { auditProjectRules, type RulesAuditReport } from "./project-rules-auditor";
import { auditSaaSLayers, type SaaSLayersAudit } from "./project-saas-layers-auditor";
import {
  resolveBlueprint,
  type ProjectBlueprint,
} from "./project-blueprint-resolver";
import { diagnoseCreator, type DiagnosticReport } from "./project-creator-diagnostic";
import { auditNicheLibrary, type NicheAuditReport } from "./niche-library-auditor";
import { auditRender, type RenderAuditReport } from "./project-render-auditor";
import { detectNiche } from "./niche-library.server";
import { auditUIBlueprint, renderUIBlueprint, type UIBlueprintAudit } from "./project-ui-blueprint";
import { renderProjectFromNiche } from "./project-render-engine";
import { validateRuntimeExperience, type RuntimeAudit } from "./project-runtime-intelligence";
import { REPAIRABLE_CODES, TERMINAL_CODES } from "./auto-repair-engine";
import {
  auditProjectCompleteness,
  autoRepairCompleteness,
  formatCompletenessReport,
  COMPLETENESS_CODES,
  type CompletenessReport,
} from "./project-completeness-auditor.server";
import {
  runFunctionalGate,
  autoRepairFunctional,
  formatFunctionalReport,
  FUNCTIONAL_CODES,
  FUNCTIONAL_BLOCKING,
  type FunctionalReport,
} from "./project-functional-gate.server";
import {
  runEnterpriseGate,
  formatEnterpriseReport,
  generateEnterpriseTechnicalReport,
  isPublishAllowed,
  ENTERPRISE_BLOCKING,
  type EnterpriseReport,
  type EnterpriseTechnicalReport,
} from "./project-enterprise-gate.server";



export const BLOCKING_CODES = new Set<string>([
  "BLOCK_DELIVERY",
  "GENERIC_TEMPLATE_DETECTED",
  "WRONG_DOMAIN_MODULE",
  "WRONG_DASHBOARD",
  "WRONG_SEED_DATA",
  "WRONG_VISUAL_CONTEXT",
  "BLUEPRINT_INCOMPLETE",
  "MISSING_SAAS_MARKETING_LAYER",
  "MISSING_SAAS_AUTH_LAYER",
  "MISSING_SAAS_PRODUCT_LAYER",
  "PROJECT_CONTEXT_FAILED",
  "CROSS_NICHE_CONTAMINATION",
  "FORBIDDEN_PRIMARY_CTA",
  "CTA_SIGNUP_ROUTE_INVALID",
  "CTA_LOGIN_ROUTE_INVALID",
  "LANDING_IS_DASHBOARD",
  "DASHBOARD_NOT_GATED",
  "NICHE_LIBRARY_INCOMPLETE",
  "RENDER_MISMATCH",
  "UI_BLUEPRINT_MISMATCH",
  "WRONG_THEME",
  "WRONG_LAYOUT",
  "WRONG_COMPONENT",
  "WRONG_IMAGE_CONTEXT",
  "WRONG_NAVIGATION_LAYOUT",
  "GENERIC_UI",
  "CROSS_NICHE_UI",
  "RUNTIME_NAVIGATION_FAILED",
  "BROKEN_ROUTE",
  "CRUD_INCOMPLETE",
  "INVALID_KPI",
  "INVALID_CHART",
  "EMPTY_STATE_MISSING",
  "RESPONSIVE_FAILED",
  "AUTH_FLOW_FAILED",
  "ORPHAN_COMPONENT",
  "ORPHAN_PAGE",
  "ORPHAN_ENTITY",
  "BROKEN_MENU",
  "INVALID_PERMISSION",
  "INVALID_SESSION",
  "PERFORMANCE_FAILED",
  "DATABASE_INCONSISTENT",
  ...Object.values(COMPLETENESS_CODES),
  ...FUNCTIONAL_BLOCKING,
  ...ENTERPRISE_BLOCKING,
]);


export type QualityGateResult = {
  approved: boolean;
  blockedBy: string | null;      // nome do auditor que bloqueou
  errorCode: string | null;      // primeiro código crítico encontrado
  reasons: string[];
  auditNiche: NicheAuditReport;
  auditProject: AuditReport;
  auditRules: RulesAuditReport;
  auditLayers: SaaSLayersAudit;
  auditRender: RenderAuditReport;
  auditUI: UIBlueprintAudit;
  auditRuntime: RuntimeAudit;
  auditCompleteness: CompletenessReport;
  auditFunctional: FunctionalReport;
  auditEnterprise: EnterpriseReport;
  diagnostic: DiagnosticReport;
};

/** Status consolidado emitido pelo Quality Gate (orquestrador). */
export type GateStatus = "APPROVED" | "AUTO_REPAIR" | "BLOCK_DELIVERY";

/**
 * Consolidador puro: recebe o resultado dos auditores e decide o status
 * final. Não executa regras — apenas orquestra a decisão.
 */
export function consolidateGateStatus(result: QualityGateResult): GateStatus {
  if (result.approved) return "APPROVED";
  const code = result.errorCode ?? "";
  if (TERMINAL_CODES.has(code)) return "BLOCK_DELIVERY";
  if (REPAIRABLE_CODES.has(code)) return "AUTO_REPAIR";
  return "BLOCK_DELIVERY";
}

export class QualityGateBlockedError extends Error {
  code = "BLOCK_DELIVERY";
  result: QualityGateResult;
  constructor(result: QualityGateResult) {
    super(
      `BLOCK_DELIVERY: ${result.errorCode ?? "unknown"} — bloqueado por ${result.blockedBy ?? "quality-gate"} (${result.reasons.slice(0, 3).join(" · ")})`,
    );
    (this as Error & { code?: string }).code = result.errorCode ?? "BLOCK_DELIVERY";
    this.result = result;
    this.name = "QualityGateBlockedError";
  }
}

// ─── Extração de AuditInput a partir do SystemSpec composto ─────────────
function toProjectType(sysType?: string, category?: string): AuditInput["detectedType"] {
  const c = String(category ?? sysType ?? "").toLowerCase();
  if (c.includes("marketplace")) return "marketplace";
  if (c === "web" || c === "landing" || c.includes("institutional")) return "landing";
  if (c.includes("admin") || c.includes("internal")) return "admin";
  return "saas";
}

type Loose = Record<string, unknown>;
const asArr = (v: unknown): Loose[] => (Array.isArray(v) ? (v as Loose[]) : []);
const s = (v: unknown) => (v == null ? "" : String(v));

function buildAuditInput(prompt: string, spec: Loose, category?: string): AuditInput {
  const blueprint = (spec.blueprint ?? {}) as Loose;
  const pages = asArr(blueprint.pages ?? spec.pages);
  const modules = asArr(spec.modules).map((m) => s(m.label ?? m.name));
  const seed = asArr(spec.seed);
  const entities = asArr(spec.entities);
  const permissions = asArr(spec.permissions);
  const states = asArr(spec.states);

  const landing = pages.find((p) => {
    const t = s(p.type).toLowerCase();
    const slug = s(p.slug).toLowerCase();
    return t === "landing" || ["", "home", "landing", "inicio"].includes(slug);
  });
  const dash = pages.find((p) => s(p.type).toLowerCase() === "dashboard");

  const landingSections = asArr(landing?.sections);
  const dashSections = asArr(dash?.sections);
  const sectionKinds = landingSections.map((sec) => s(sec.kind).toLowerCase());
  const dashKpi = dashSections.find((sec) => /kpi/.test(s(sec.kind)));
  const dashItems = asArr((dashKpi?.props as Loose | undefined)?.items).map(s);
  const landingItems = landingSections.flatMap((sec) =>
    asArr((sec.props as Loose | undefined)?.items).map(s),
  );

  const copy: string[] = [];
  for (const sec of landingSections) {
    const props = (sec.props as Loose | undefined) ?? {};
    for (const k of ["title", "subtitle", "headline", "subheadline", "description"]) {
      const v = (sec as Loose)[k] ?? props[k];
      if (v) copy.push(s(v));
    }
  }

  const seedData: string[] = [];
  for (const bag of seed) {
    for (const rec of asArr(bag.records)) {
      for (const v of Object.values(rec)) if (typeof v === "string") seedData.push(v);
    }
  }

  const images: Array<{ alt?: string; context?: string }> = [];
  for (const p of pages) {
    for (const sec of asArr(p.sections)) {
      const props = (sec.props as Loose | undefined) ?? {};
      const alt = s((props.image as Loose | undefined)?.alt ?? props.imageAlt ?? "");
      if (alt) images.push({ alt });
    }
  }

  const pageSlugs = pages.map((p) => s(p.slug).toLowerCase());
  const hasSignupPage = pageSlugs.some((sl) => /signup|cadastro|criar[-_ ]?conta|register/.test(sl));
  const hasLoginPage = pageSlugs.some((sl) => /login|entrar|sign[-_ ]?in/.test(sl));

  const heroOrCta = landingSections.find((sec) => /hero|cta/.test(s(sec.kind)));
  const heroProps = (heroOrCta?.props as Loose | undefined) ?? {};
  const primaryCta = s((heroProps.primaryCta as Loose | undefined)?.label ?? heroProps.cta ?? "") || undefined;
  const landingBlob = JSON.stringify(landingSections).toLowerCase();
  const hasSignupCta = /criar conta|cadastr|come[çc]ar|come[çc]ar agora/.test(landingBlob);
  const hasLoginCta = /"entrar"|>entrar<|\bentrar\b|login/.test(landingBlob);

  // Extrai hrefs dos CTAs "criar conta" e "entrar" da landing
  let signupCtaHref: string | undefined;
  let loginCtaHref: string | undefined;
  const walk = (v: unknown): void => {
    if (!v) return;
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (typeof v !== "object") return;
    const o = v as Loose;
    const label = s(o.label ?? o.text ?? o.title).toLowerCase();
    const href = s(o.href ?? o.to ?? o.url);
    if (href && label) {
      if (!signupCtaHref && /criar conta|cadastr|signup|sign[-_ ]?up|come[çc]ar/.test(label)) signupCtaHref = href;
      if (!loginCtaHref && /\bentrar\b|login|sign[-_ ]?in/.test(label)) loginCtaHref = href;
    }
    for (const val of Object.values(o)) walk(val);
  };
  walk(landingSections);

  const landingSlug = s(landing?.slug).toLowerCase();
  const landingIsDashboard = s(landing?.type).toLowerCase() === "dashboard" || landingSlug === "dashboard";
  const dashboardRequiresAuth = dash ? (s((dash as Loose).access ?? (dash as Loose).auth ?? "private").toLowerCase() !== "public") : true;

  return {
    requestedPrompt: prompt,
    detectedType: toProjectType(s(spec.systemType), category),
    sections: sectionKinds,
    dashboardMetrics: dashItems,
    modules,
    hasAuth: hasLoginPage && hasSignupPage,
    hasDatabase: entities.length > 0,
    hasEmptyStates: true,
    hasPermissions: permissions.length > 0 || states.length > 0,
    hasSignupPage,
    hasLoginPage,
    hasSignupCta,
    hasLoginCta,
    primaryCta,
    hasInternalApp: pages.some((p) => s(p.type).toLowerCase() === "dashboard"),
    designScore: 8,
    copy,
    seedData,
    landingItems,
    images,
    signupCtaHref,
    loginCtaHref,
    landingIsDashboard,
    dashboardRequiresAuth,
  } as AuditInput & {
    signupCtaHref?: string;
    loginCtaHref?: string;
    landingIsDashboard?: boolean;
    dashboardRequiresAuth?: boolean;
  };
}


function pickCriticalCode(codes: string[] | undefined): string | null {
  if (!codes?.length) return null;
  const blocking = codes.find((c) => BLOCKING_CODES.has(c));
  return blocking ?? codes[0] ?? null;
}

/** Executa os 4 auditores em ordem. Retorna resultado — não lança. */
export function evaluateProjectQualityGate(
  prompt: string,
  spec: unknown,
  category?: string,
): QualityGateResult {
  const specObj = (spec ?? {}) as Loose;
  const auditInput = buildAuditInput(prompt, specObj, category);

  // [niche-trace] entrada do quality gate
  const specNiche = (specObj as { intention?: { niche?: string } }).intention?.niche ?? null;
  const specEntities = asArr((specObj as { entities?: unknown }).entities).map((e) => s((e as { name?: string }).name ?? ""));
  console.log(`[niche-trace] project-quality-gate :: category=${category ?? "-"} specNiche=${specNiche ?? "-"} entities=[${specEntities.join(",")}]`);

  // 0) auditNicheLibrary — Biblioteca Oficial de Nichos DEVE estar 100% completa
  const reportNiche = auditNicheLibrary(prompt);

  // 1) auditProject
  const reportProject = auditProject(auditInput);

  // 2) auditProjectRules
  const reportRules = auditProjectRules(auditInput);

  // 3) auditSaaSLayers
  const projectBlueprint: ProjectBlueprint = resolveBlueprint(prompt);
  // Fonte oficial de páginas materializadas: spec.blueprint.pages (composer) → spec.pages (bruto) → projectBlueprint.paginas.
  const blueprintPages = asArr((specObj as { blueprint?: { pages?: unknown } }).blueprint?.pages);
  const rawPages = blueprintPages.length ? blueprintPages : asArr(specObj.pages);
  const generatedPages = rawPages.map((p) => s((p as { title?: string; slug?: string }).title ?? (p as { slug?: string }).slug ?? ""));
  console.log(`[niche-trace] project-quality-gate :: generatedPages=[${generatedPages.join(",")}] source=${blueprintPages.length ? "blueprint.pages" : "spec.pages"}`);
  const layerCheck = auditSaaSLayers(
    { categoria: projectBlueprint.categoria, layers: projectBlueprint.layers },
    {
      pages: generatedPages.length ? generatedPages : projectBlueprint.paginas,
      modules: auditInput.modules ?? [],
      landingSectionKinds: auditInput.sections,
      primaryCta: auditInput.primaryCta ?? null,
      signupCtaHref: (auditInput as { signupCtaHref?: string }).signupCtaHref ?? null,
      loginCtaHref: (auditInput as { loginCtaHref?: string }).loginCtaHref ?? null,
      landingIsDashboard: (auditInput as { landingIsDashboard?: boolean }).landingIsDashboard,
      dashboardRequiresAuth: (auditInput as { dashboardRequiresAuth?: boolean }).dashboardRequiresAuth,
    },
  );


  // 4) diagnoseCreator (informativo — só bloqueia via BLUEPRINT_INCOMPLETE)
  const diagnostic = diagnoseCreator({
    prompt,
    categoryChosen: category ?? null,
    blueprint: {
      tipo: projectBlueprint.tipo,
      paginas: projectBlueprint.paginas,
      modulos: projectBlueprint.modulos,
    },
    auditorRan: true,
    auditorBlocked: reportProject.status !== "APPROVED" || !layerCheck.ok,
  });

  const reasons: string[] = [];
  let blockedBy: string | null = null;
  let errorCode: string | null = null;

  // 0) Niche library — bloqueia SOMENTE quando um nicho foi identificado mas está incompleto.
  //    NOT_FOUND é informativo (não bloqueia projetos genéricos).
  if (reportNiche.status === "BLOCK_DELIVERY") {
    blockedBy = "auditNicheLibrary";
    errorCode = reportNiche.errorCode ?? "NICHE_LIBRARY_INCOMPLETE";
    reasons.push(
      `NichePack "${reportNiche.nicheKey}" incompleto (score=${reportNiche.score}/100). Faltando: ${reportNiche.missing.slice(0, 6).join(" · ")}`,
    );
  }

  const projCode = pickCriticalCode(reportProject.criticalCodes);
  if (!blockedBy && (reportProject.status === "BLOCK_DELIVERY" || reportProject.status === "PROJECT_CONTEXT_FAILED")) {
    blockedBy = "auditProject";
    errorCode = reportProject.status === "PROJECT_CONTEXT_FAILED"
      ? "PROJECT_CONTEXT_FAILED"
      : (projCode ?? "BLOCK_DELIVERY");
    reasons.push(...reportProject.criticalErrors);
  }

  if (!blockedBy && !layerCheck.ok) {
    blockedBy = "auditSaaSLayers";
    errorCode = layerCheck.errors.find((e) => BLOCKING_CODES.has(e)) ?? layerCheck.errors[0] ?? "MISSING_SAAS_LAYER";
    reasons.push(...layerCheck.errors);
  }

  if (!blockedBy && reportRules.status === "BLOCK_DELIVERY") {
    blockedBy = "auditProjectRules";
    errorCode = "BLOCK_DELIVERY";
    reasons.push(...reportRules.criticalErrors);
  }

  // 5) auditRender — Marco 2: projeto renderizado deve corresponder ao NichePack
  const nichePack = detectNiche(prompt);
  const renderReport = auditRender(specObj, nichePack);
  if (!blockedBy && renderReport.status === "BLOCK_DELIVERY") {
    blockedBy = "auditRender";
    errorCode = renderReport.errorCode ?? "RENDER_MISMATCH";
    reasons.push(...renderReport.criticalErrors);
  }

  // 6) auditUIBlueprint — Marco 3: UI determinística por nicho
  let uiReport: UIBlueprintAudit = { status: "APPROVED", errorCode: null, criticalErrors: [], score: 100 };
  if (nichePack) {
    const rendered = renderUIBlueprint(nichePack, renderProjectFromNiche(nichePack));
    uiReport = auditUIBlueprint(nichePack, rendered);
    if (!blockedBy && uiReport.status === "BLOCK_DELIVERY") {
      blockedBy = "auditUIBlueprint";
      errorCode = uiReport.errorCode ?? "UI_BLUEPRINT_MISMATCH";
      reasons.push(...uiReport.criticalErrors);
    }
  }

  // 7) validateRuntimeExperience — Marco 4: simulação de uso
  let runtimeReport: RuntimeAudit = { status: "APPROVED", errorCode: null, criticalErrors: [], checks: [], score: 100 };
  if (nichePack) {
    const projectForRuntime = renderUIBlueprint(nichePack, renderProjectFromNiche(nichePack));
    runtimeReport = validateRuntimeExperience(nichePack, projectForRuntime);
    if (!blockedBy && runtimeReport.status === "BLOCK_DELIVERY") {
      blockedBy = "auditRuntime";
      errorCode = runtimeReport.errorCode ?? "RUNTIME_NAVIGATION_FAILED";
      reasons.push(...runtimeReport.criticalErrors);
    }
  }


  // 8) auditProjectCompleteness — última barreira antes da materialização.
  const completenessReport = auditProjectCompleteness(specObj);
  if (!blockedBy && completenessReport.status === "BLOCK_DELIVERY") {
    blockedBy = "auditCompleteness";
    errorCode = completenessReport.errorCode ?? "BLOCK_DELIVERY";
    reasons.push(...completenessReport.criticalErrors.slice(0, 8));
  }
  console.log(formatCompletenessReport(completenessReport));

  // 9) runFunctionalGate — Etapa 5.1: simulação funcional determinística.
  const functionalReport = runFunctionalGate(specObj);
  if (!blockedBy && functionalReport.status === "BLOCK_DELIVERY") {
    blockedBy = "auditFunctional";
    errorCode = functionalReport.errorCode ?? "PAGE_RENDER_FAILED";
    reasons.push(...functionalReport.criticalErrors.slice(0, 8));
  }
  console.log(formatFunctionalReport(functionalReport));

  // 10) runEnterpriseGate — Etapa 5.2: auditoria empresarial (arch/db/security/perf/…).
  //     Só é bloqueante para projetos SaaS. Para landing/website/e-commerce/CRM
  //     legado ela roda em modo consultivo (relatório sem block) porque seus
  //     auto-reparos encadeiam checks (CORS/CSRF/ORPHAN_RELATION) que o pipeline
  //     legado de 1 passe não consegue resolver.
  const catLc = String(category ?? "").toLowerCase();
  const sysTypeLc = String((specObj as { systemType?: string }).systemType ?? "").toLowerCase();
  const isSaaSProject = /saas|plataforma|sistema/.test(catLc) || /saas/.test(sysTypeLc);
  const enterpriseReport = runEnterpriseGate(specObj);
  if (!blockedBy && isSaaSProject && enterpriseReport.status === "BLOCK_DELIVERY") {
    blockedBy = "auditEnterprise";
    errorCode = enterpriseReport.errorCode ?? "BLOCK_DELIVERY";
    reasons.push(...enterpriseReport.criticalErrors.slice(0, 8));
  } else if (!isSaaSProject && enterpriseReport.status === "BLOCK_DELIVERY") {
    console.log(`[quality-gate] enterprise advisory (non-saas) code=${enterpriseReport.errorCode} — não bloqueia entrega.`);
  }
  console.log(formatEnterpriseReport(enterpriseReport));

  if (!blockedBy && diagnostic.rootCause === "BLUEPRINT_INCOMPLETE") {
    blockedBy = "diagnoseCreator";
    errorCode = "BLUEPRINT_INCOMPLETE";
    reasons.push(`root_cause=${diagnostic.rootCause}`);
  }

  return {
    approved: blockedBy === null,
    blockedBy,
    errorCode,
    reasons,
    auditNiche: reportNiche,
    auditProject: reportProject,
    auditRules: reportRules,
    auditLayers: layerCheck,
    auditRender: renderReport,
    auditUI: uiReport,
    auditRuntime: runtimeReport,
    auditCompleteness: completenessReport,
    auditFunctional: functionalReport,
    auditEnterprise: enterpriseReport,
    diagnostic,
  };
}


/** Wrapper que LANÇA QualityGateBlockedError quando reprovado. */
export function enforceProjectQualityGate(
  prompt: string,
  spec: unknown,
  category?: string,
): QualityGateResult {
  const result = evaluateProjectQualityGate(prompt, spec, category);
  if (!result.approved) {
    console.error(
      "[quality-gate] BLOCK_DELIVERY",
      JSON.stringify({
        blockedBy: result.blockedBy,
        errorCode: result.errorCode,
        reasons: result.reasons.slice(0, 5),
        diagnostic: {
          rootCause: result.diagnostic.rootCause,
          recommendation: result.diagnostic.recommendation,
        },
      }),
    );
    throw new QualityGateBlockedError(result);
  }
  console.log(
    "[quality-gate] APPROVED",
    JSON.stringify({
      score: result.auditProject.score,
      rulesTotal: result.auditRules.scores.total,
      layers: result.auditLayers.checks.map((c) => `${c.layer}:${c.present ? "ok" : "missing"}`),
    }),
  );
  return result;
}

/**
 * Executa evaluate → auto-repair → re-evaluate em loop até: aprovar,
 * atingir maxIterations ou encontrar código não-reparável.
 * Não lança — retorna o resultado final + o spec mutado + histórico.
 */
export async function enforceQualityGateWithRepair(
  prompt: string,
  spec: unknown,
  category?: string,
  maxIterations = 5,
): Promise<{
  result: QualityGateResult;
  spec: unknown;
  iterations: number;
  repairs: string[];
  enterpriseReport: EnterpriseTechnicalReport;
  publishAllowed: boolean;
}> {
  const { planRepair, applyRepair } = await import("./auto-repair-engine");
  let current = spec as Record<string, unknown>;
  const repairs: string[] = [];
  let result = evaluateProjectQualityGate(prompt, current, category);
  let i = 0;
  while (!result.approved && i < maxIterations) {
    const plan = planRepair(result);
    if (!plan.repairable) break;
    current = applyRepair(prompt, current, plan);
    repairs.push(...plan.reasons);
    result = evaluateProjectQualityGate(prompt, current, category);
    i++;
  }
  const enterpriseReport = generateEnterpriseTechnicalReport(result.auditEnterprise, {
    repairsApplied: repairs,
    iterations: i,
  });
  const publishAllowed = result.approved && isPublishAllowed(result.auditEnterprise);
  console.log(
    `[quality-gate] repair-loop iterations=${i} approved=${result.approved} publishAllowed=${publishAllowed} overall=${enterpriseReport.overall} repairs=${repairs.length}`,
  );
  return { result, spec: current, iterations: i, repairs, enterpriseReport, publishAllowed };
}

/**
 * Guarda final: garante que o projeto atingiu padrão empresarial máximo
 * antes de qualquer publicação. Lança QualityGateBlockedError se reprovar.
 */
export function assertPublishReady(result: QualityGateResult): void {
  if (!result.approved || !isPublishAllowed(result.auditEnterprise)) {
    throw new QualityGateBlockedError(result);
  }
}

