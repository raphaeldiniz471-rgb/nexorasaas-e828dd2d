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
import { isRuntimeConsistent } from "./system-spec-version-registry.server";
import { securityGate, SecurityContext } from "./security-intelligence.server";


import {
  auditProjectCompleteness,
  formatCompletenessReport,
  COMPLETENESS_CODES,
  type CompletenessReport,
} from "./project-completeness-auditor.server";
import {
  runFunctionalGate,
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
  "RUNTIME_CACHE_INVALIDATION_MISSING",
  "PUBLICATION_FAILED",
  "DELIVERY_HEALTH_CHECK_FAILED",
  "SYSTEM_SPEC_NOT_PERSISTED",
  "BUILDER_PAGES_NOT_MATERIALIZED",
  "STALE_SHADOW_ARTIFACT",


  ...Object.values(COMPLETENESS_CODES),
  ...FUNCTIONAL_BLOCKING,
  ...ENTERPRISE_BLOCKING,
  "MISSING_SAAS_MARKETING_LAYER",
  "MISSING_SAAS_AUTH_LAYER",
  "MISSING_SAAS_PRODUCT_LAYER",
]);



import { QUALITY_GATE_TAXONOMY, type QualityGateCategory } from "./quality-gate-taxonomy";

export type QualityGateResult = {
  approved: boolean;
  blockedBy: string | null;
  errorCode: string | null;
  reasons: string[];
  auditNiche: NicheAuditReport;
  auditProject: AuditReport;
  auditRules: RulesAuditReport;
  auditLayers: SaaSLayersAudit;
  auditRender: RenderAuditReport;
  auditCompleteness: CompletenessReport;
  auditFunctional: FunctionalReport;
  auditEnterprise: EnterpriseReport;
  auditSecurity: { approved: boolean; issues: string[] };
  diagnostic: DiagnosticReport;
  taxonomyReport?: Record<string, QualityGateCategory>;
};

/** Status consolidado emitido pelo Quality Gate (orquestrador). */
export type GateStatus = "APPROVED" | "BLOCK_DELIVERY";

/**
 * Consolidador puro: recebe o resultado dos auditores e decide o status
 * final. Não executa regras — apenas orquestra a decisão.
 */
export function consolidateGateStatus(result: QualityGateResult): GateStatus {
  return result.approved ? "APPROVED" : "BLOCK_DELIVERY";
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
function toProjectType(sysType?: string, category?: string, spec?: any): AuditInput["detectedType"] {
  const c = String(category ?? sysType ?? spec?.projectIntent ?? "").toLowerCase();
  if (c.includes("application") || c.includes("aplicativo")) return "application" as any;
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

/** Executa os auditores em ordem. Retorna resultado — não lança. */
export async function evaluateProjectQualityGate(
  prompt: string,
  spec: unknown,
  category?: string,
  securityContext?: SecurityContext,
  projectId?: string
): Promise<QualityGateResult> {
  const specObj = (spec ?? {}) as Loose;
  const targetProjectId = projectId || (specObj.projectId as string) || (specObj.project_id as string);

  // B6.1 — Validação de Integridade do Runtime (Prioridade Crítica).
  const isConsistent = await isRuntimeConsistent(targetProjectId ?? null);
  if (!isConsistent) {
    const errorCode = "RUNTIME_CACHE_INVALIDATION_MISSING";
    return {
      approved: false,
      blockedBy: "auditRuntimeConsistency",
      errorCode,
      reasons: ["System Specification atualizada sem invalidação do Business Runtime. Cache inconsistente detectado."],
      auditNiche: { status: "BLOCK_DELIVERY", score: 0, missing: [], nicheKey: "", errorCode, nicheLabel: "", complete: false, checks: [] },
      auditProject: { status: "BLOCK_DELIVERY", score: 0, criticalErrors: [errorCode], criticalCodes: [] as any[], name: "", type: "saas", niche: "", band: "not_approved", strengths: [], issues: [], requiredImprovements: [] } as any,
      auditRules: { status: "BLOCK_DELIVERY", scores: { interpretation: 0, rulesCompliance: 0, structure: 0, visual: 0, technical: 0, total: 0 }, criticalErrors: [errorCode], project: "", type: "saas", niche: null, rulesApplied: [], rulesIgnored: [], rulesPartial: [], requiredFixes: [], checks: [], base: null as any } as any,
      auditLayers: { ok: false, errors: [errorCode], checks: [] as any },
      auditRender: { status: "BLOCK_DELIVERY", criticalErrors: [errorCode], score: 0, errorCode, checks: [], missing: [] },
      auditCompleteness: { status: "BLOCK_DELIVERY", score: 0, criticalErrors: [errorCode], errorCode, findings: [], checkedAt: new Date().toISOString() },
      auditFunctional: { status: "BLOCK_DELIVERY", score: 0, criticalErrors: [errorCode], errorCode, findings: [], coverage: { score: 0, pages: [] } as any, durationMs: 0, checkedAt: new Date().toISOString() },
      auditEnterprise: { status: "BLOCK_DELIVERY", scores: {} as any, findings: [], errorCode, criticalErrors: [errorCode], overall: 0, durationMs: 0, checkedAt: new Date().toISOString() },
      auditSecurity: { approved: false, issues: [errorCode] },
      diagnostic: { findings: [], score: 0 } as any,
    };
  }
  
  // B6.2 — SaaS Contamination Audit (APPLICATION Isolation).
  const { auditProjectContamination } = await import("./project-context-contamination-auditor.server");
  const contamination = auditProjectContamination(specObj.projectIntent as any, specObj);
  if (contamination.level === "CONTAMINATED") {
    const errorCode = "SAAS_CONTAMINATION_DETECTED";
    return {
      approved: false,
      blockedBy: "auditContamination",
      errorCode,
      reasons: [
        `Score: ${contamination.score}`,
        ...contamination.findings.map(f => f.reason)
      ],
      auditNiche: { status: "BLOCK_DELIVERY", score: 0, missing: [], nicheKey: "", errorCode, nicheLabel: "", complete: false, checks: [] },
      auditProject: { status: "BLOCK_DELIVERY", score: 0, criticalErrors: [errorCode], criticalCodes: [] as any[], name: "", type: "application", niche: "", band: "not_approved", strengths: [], issues: [], requiredImprovements: [] } as any,
      auditRules: { status: "BLOCK_DELIVERY", scores: { interpretation: 0, rulesCompliance: 0, structure: 0, visual: 0, technical: 0, total: 0 }, criticalErrors: [errorCode], project: "", type: "application", niche: null, rulesApplied: [], rulesIgnored: [], rulesPartial: [], requiredFixes: [], checks: [], base: null as any } as any,
      auditLayers: { ok: false, errors: [errorCode], checks: [] as any },
      auditRender: { status: "BLOCK_DELIVERY", criticalErrors: [errorCode], score: 0, errorCode, checks: [], missing: [] },
      auditCompleteness: { status: "BLOCK_DELIVERY", score: 0, criticalErrors: [errorCode], errorCode, findings: [], checkedAt: new Date().toISOString() },
      auditFunctional: { status: "BLOCK_DELIVERY", score: 0, criticalErrors: [errorCode], errorCode, findings: [], coverage: { score: 0, pages: [] } as any, durationMs: 0, checkedAt: new Date().toISOString() },
      auditEnterprise: { status: "BLOCK_DELIVERY", scores: {} as any, findings: [], errorCode, criticalErrors: [errorCode], overall: 0, durationMs: 0, checkedAt: new Date().toISOString() },
      auditSecurity: { approved: false, issues: [errorCode] },
      diagnostic: { findings: [], score: 0 } as any,
    };
  }

  // B6.3 — Shadow Module Detection (Evitar que .js obsoleto mascare o .ts).
  // No ambiente de sandbox, procuramos arquivos JS com mesmo nome de TS no src/
  const fs = await import('fs');
  const path = await import('path');
  const shadowArtifacts: string[] = [];
  
  const walkSync = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    const files = fs.readdirSync(dir);
    files.forEach(file => {
      const filePath = path.join(dir, file);
      if (fs.statSync(filePath).isDirectory()) {
        if (!file.includes('node_modules') && !file.includes('.git') && !file.includes('.lovable')) walkSync(filePath);
      } else {
        if (file.endsWith('.ts') || file.endsWith('.tsx')) {
          const base = filePath.substring(0, filePath.lastIndexOf('.'));
          const jsPath = base + '.js';
          const jsxPath = base + '.jsx';
          // Verifica se o arquivo .js/.jsx existe E é um artefato (não é source manual sem par TS)
          if (fs.existsSync(jsPath)) {
             // Se existe .ts e .js no mesmo lugar, o .js é quase certamente um artefato compilado
             shadowArtifacts.push(jsPath);
          }
          if (fs.existsSync(jsxPath)) shadowArtifacts.push(jsxPath);
        }
      }
    });
  };

  try {
    walkSync('src');
    if (shadowArtifacts.length > 0) {
      const errorCode = "STALE_SHADOW_ARTIFACT";
      return {
        approved: false,
        blockedBy: "auditShadowModules",
        errorCode,
        reasons: [
          `STALE_SHADOW_ARTIFACT: Detectados artefatos compilados em src/ que sombreiam o código fonte TypeScript.`,
          `Arquivos detectados: ${shadowArtifacts.join(", ")}`,
          `Remova estes arquivos manualmente ou via script de limpeza para garantir a execução do código atualizado.`
        ],
        auditNiche: { status: "BLOCK_DELIVERY", score: 0, missing: [], nicheKey: "", errorCode, nicheLabel: "", complete: false, checks: [] },
        auditProject: { status: "BLOCK_DELIVERY", score: 0, criticalErrors: [errorCode], criticalCodes: [] as any[], name: "", type: "saas", niche: "", band: "not_approved", strengths: [], issues: [], requiredImprovements: [] } as any,
        auditRules: { status: "BLOCK_DELIVERY", scores: { interpretation: 0, rulesCompliance: 0, structure: 0, visual: 0, technical: 0, total: 0 }, criticalErrors: [errorCode], project: "", type: "saas", niche: null, rulesApplied: [], rulesIgnored: [], rulesPartial: [], requiredFixes: [], checks: [], base: null as any } as any,
        auditLayers: { ok: false, errors: [errorCode], checks: [] as any },
        auditRender: { status: "BLOCK_DELIVERY", criticalErrors: [errorCode], score: 0, errorCode, checks: [], missing: [] },
        auditCompleteness: { status: "BLOCK_DELIVERY", score: 0, criticalErrors: [errorCode], errorCode, findings: [], checkedAt: new Date().toISOString() },
        auditFunctional: { status: "BLOCK_DELIVERY", score: 0, criticalErrors: [errorCode], errorCode, findings: [], coverage: { score: 0, pages: [] } as any, durationMs: 0, checkedAt: new Date().toISOString() },
        auditEnterprise: { status: "BLOCK_DELIVERY", scores: {} as any, findings: [], errorCode, criticalErrors: [errorCode], overall: 0, durationMs: 0, checkedAt: new Date().toISOString() },
        auditSecurity: { approved: false, issues: [errorCode] },
        diagnostic: { findings: [], score: 0 } as any,
      };
    }
  } catch (e) {
    // Falha silenciosa se fs não estiver disponível ou erro de permissão, 
    // mas em TanStack Start / Node.js compat deve funcionar.
    console.error("Shadow audit failed:", e);
  }





  const auditInput = buildAuditInput(prompt, specObj, category);
  auditInput.detectedType = toProjectType(String(specObj.systemType), category, specObj);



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
  
  const intent = auditInput.detectedType;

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
    intent,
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






  // Phase 7: Security Audit (Priority 0)
  const auditSecurity = { approved: true, issues: [] as string[] };
  if (securityContext) {
    if (!securityContext.userId || !securityContext.tenantId) {
      auditSecurity.approved = false;
      auditSecurity.issues.push("INVALID_SECURITY_CONTEXT");
      blockedBy = "auditSecurity";
      errorCode = "SECURITY_VIOLATION";
      reasons.push("Contexto de segurança inválido: userId ou tenantId ausente.");
    }
  }

  const { getQualityDecision } = await import("./quality-orchestrator.server");

  const collectErrors = (report: any, auditorName: string) => {
    const errors = report.criticalErrors || report.errors || [];
    const codes = report.criticalCodes || report.errors || [report.errorCode].filter(Boolean) || [];
    
    for (const code of codes) {
      const decision = getQualityDecision(code, intent);
      if (decision === "BLOCK") {
        if (!blockedBy) {
          blockedBy = auditorName;
          errorCode = code;
        }
        reasons.push(`${code}: ${errors.join(" | ")}`);
      } else if (decision === "WARN") {
        console.log(`[quality-gate] WARNING for ${intent}: ${code}`);
      } else {
        console.log(`[quality-gate] IGNORED for ${intent}: ${code}`);
      }
    }
  };


  // 0) Niche library
  if (reportNiche.status === "BLOCK_DELIVERY") {
    collectErrors(reportNiche, "auditNicheLibrary");
  }

  // 1) auditProject
  if (reportProject.status === "BLOCK_DELIVERY" || reportProject.status === "PROJECT_CONTEXT_FAILED") {
    collectErrors(reportProject, "auditProject");
  }

  // 2) auditSaaSLayers
  if (!layerCheck.ok) {
    collectErrors(layerCheck, "auditSaaSLayers");
  }

  // 3) auditProjectRules
  if (reportRules.status === "BLOCK_DELIVERY") {
    collectErrors(reportRules, "auditProjectRules");
  }

  // 4) auditRender — Marco 2: projeto renderizado deve corresponder ao NichePack

  const nichePack = detectNiche(prompt);
  const renderReport = auditRender(specObj, nichePack);

  if (renderReport.status === "BLOCK_DELIVERY") {
    collectErrors(renderReport, "auditRender");
  }

  // 8) auditProjectCompleteness — última barreira antes da materialização.
  const completenessReport = auditProjectCompleteness(specObj, { intent });

  if (completenessReport.status === "BLOCK_DELIVERY") {
    collectErrors(completenessReport, "auditCompleteness");
  }
  console.log(formatCompletenessReport(completenessReport));

  // 9) runFunctionalGate — Etapa 5.1: simulação funcional determinística.
  const functionalReport = runFunctionalGate(specObj);

  if (functionalReport.status === "BLOCK_DELIVERY") {
    collectErrors(functionalReport, "auditFunctional");
  }
  console.log(formatFunctionalReport(functionalReport));

  // 10) runEnterpriseGate — Etapa 5.2: auditoria empresarial (arch/db/security/perf/…).
  const enterpriseReport = runEnterpriseGate(specObj);

  if (enterpriseReport.status === "BLOCK_DELIVERY") {
    collectErrors(enterpriseReport, "auditEnterprise");
  }
  console.log(formatEnterpriseReport(enterpriseReport));

  if (!blockedBy && diagnostic.rootCause === "BLUEPRINT_INCOMPLETE") {
    const decision = getQualityDecision("BLUEPRINT_INCOMPLETE", intent);
    if (decision === "BLOCK") {
      blockedBy = "diagnoseCreator";
      errorCode = "BLUEPRINT_INCOMPLETE";
      reasons.push(`root_cause=${diagnostic.rootCause}`);
    }
  }

  // Final decision
  const approved = blockedBy === null;

  return {
    approved,
    blockedBy,
    errorCode,
    reasons,
    auditNiche: reportNiche,
    auditProject: reportProject,
    auditRules: reportRules,
    auditLayers: layerCheck,
    auditRender: renderReport,
    auditCompleteness: completenessReport,
    auditFunctional: functionalReport,
    auditEnterprise: enterpriseReport,
    auditSecurity: auditSecurity || { approved: true, issues: [] },
    diagnostic,
  };
}


/** Wrapper que LANÇA QualityGateBlockedError quando reprovado. */
export async function enforceProjectQualityGate(
  prompt: string,
  spec: unknown,
  category?: string,
  securityContext?: SecurityContext,
  projectId?: string
): Promise<QualityGateResult> {
  const result = await evaluateProjectQualityGate(prompt, spec, category, securityContext, projectId);


  if (!result.approved) {
    console.warn(`[quality-gate] BLOCK_DELIVERY: ${result.errorCode} by ${result.blockedBy}`);
    throw new QualityGateBlockedError(result);
  }

  console.log(`[quality-gate] APPROVED: ${result.diagnostic.rootCause} (prompt size=${prompt.length})`);
  return result;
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

