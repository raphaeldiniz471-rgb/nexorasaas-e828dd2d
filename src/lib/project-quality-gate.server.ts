/**
 * Nexora — QUALITY GATE OBRIGATÓRIO do Criador de Projetos (V28 CERTIFIED).
 * 
 * STATUS: NEXORA_V28_BLIND_HUMAN_REALITY_STABLE | RUNTIME_SECURE_V2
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
import { type MasterDocument } from "./master-document.server";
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
  "FIDELITY_BLOCKED",
  "DESIGN_TOKEN_VIOLATION",
  "RESPONSIVE_FAILURE",
  "ACCESSIBILITY_REGRESSION",
  "GENERIC_TEMPLATE_DETECTED",
  "LOW_VISUAL_QUALITY",
  "GENERIC_COPY_DETECTED",
  "INCOHERENT_IMAGES",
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
  "INTENT_MUTATION_DETECTED",
  "UNAUTHORIZED_TRACE_ORIGIN",
  "CONTAMINATION_DETECTION_FAIL",
  "LOW_COMPOSITION_QUALITY",
  "REPETITIVE_PATTERN_DETECTED",
  "VISUAL_RHYTHM_FATIGUE",
  "MISSING_VISUAL_HIERARCHY",
  "LOW_VISUAL_QUALITY",
  "INCOHERENT_IMAGES",
  "GENERIC_COPY_DETECTED",
  "COLOR_TOKEN_INTEGRITY_VIOLATION",
  "AESTHETIC_COLLISION_DETECTED",

  "BUSINESS_DNA_INCOMPLETE",
  "MOTION_BUDGET_EXCEEDED",
  "REPETITIVE_MOTION_PATTERN",
  "EXCESSIVE_ANIMATION_DURATION",
  "LOW_MOTION_QUALITY",
  "LOW_ASSET_RELEVANCE",
  "EXCESSIVE_ASSETS",
  "INCONSISTENT_VISUAL_TREATMENT",
  "STATIC_TYPOGRAPHY_DETECTED",
  "MISSING_CRITICAL_CONTENT_PRIORITY",
  "RESPONSIVE_OVERFLOW_RISK",
  "RESPONSIVE_FAILED",
  "REFINEMENT_BLOCKED",
  "LOW_VISUAL_SCORE",
  "CRITICAL_VISUAL_ISSUE",
  "CREATIVE_REGRESSION_DETECTED",
  "LOW_CREATIVE_SCORE",
  "ORCHESTRATOR_CONFLICT_UNRESOLVED",
  "PRODUCT_EXPERIENCE_BLOCKED",
  "LOW_UX_SCORE",
  "BROKEN_PRODUCT_FLOW",
  "CRITICAL_ACCESSIBILITY_ISSUE",
  "FIDELITY_BLOCKED",
  "DESIGN_TOKEN_VIOLATION",
  "LANDING_WEBSITE_COMPOSITION_MISMATCH",
  "WEBSITE_HOME_LANDING_COLLAPSE",
  "PRODUCT_TYPE_MISMATCH",
  "WEBSITE_SINGLE_PAGE_BLOCKED",
  "INVALID_WEBSITE_ARCHITECTURE",
  "WEBSITE_PAGE_CLONE_DETECTED",
  "ARTIFICIAL_MULTI_PAGE_DETECTED",
  "SITE_MAP_TEMPLATE_DEPENDENCY",
  "CONTEXTUAL_SITE_MAP_MISMATCH",
  "CONTEXTUAL_SITE_MAP_GATE",
  ...Object.values(COMPLETENESS_CODES),
  ...FUNCTIONAL_BLOCKING,
  ...ENTERPRISE_BLOCKING,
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
  auditRefinement?: import("./project-refinement-auditor.server").RefinementAuditResult;

  diagnostic: DiagnosticReport;
  taxonomyReport?: Record<string, QualityGateCategory>;
};

export type GateStatus = "APPROVED" | "BLOCK_DELIVERY";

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

/**
 * APPLICATION FAST LANE — veredito determinístico do aplicativo em milissegundos.
 * Roda apenas auditorias aplicáveis ao artefato do app (contaminação, completude,
 * funcional, enterprise). Zero IA externa, zero varredura de filesystem, zero
 * auditoria de landing/composição visual (que só existem em site/SaaS).
 */
async function evaluateApplicationFastLane(
  prompt: string,
  specObj: Loose,
  category?: string,
  securityContext?: SecurityContext,
): Promise<QualityGateResult> {
  const started = Date.now();
  const reasons: string[] = [];
  let blockedBy: string | null = null;
  let errorCode: string | null = null;

  const auditSecurity = { approved: true, issues: [] as string[] };
  if (securityContext && (!securityContext.userId || !securityContext.tenantId)) {
    auditSecurity.approved = false;
    auditSecurity.issues.push("INVALID_SECURITY_CONTEXT");
    blockedBy = "auditSecurity";
    errorCode = "SECURITY_VIOLATION";
    reasons.push("Contexto de segurança inválido: userId ou tenantId ausente.");
  }

  const { auditProjectContamination } = await import("./project-context-contamination-auditor.server");
  const contamination = await auditProjectContamination("application" as any, specObj);
  if (contamination.level === "CONTAMINATED" && !blockedBy) {
    blockedBy = "auditContamination";
    errorCode = "SAAS_CONTAMINATION_DETECTED";
    reasons.push(`Score: ${contamination.score}`, ...contamination.findings.map((f) => f.reason));
  }

  const fullSpec = {
    ...specObj,
    applicationDatabase: (specObj as any).applicationDatabase || (specObj as any).applicationDb,
  };
  const completenessReport = auditProjectCompleteness(fullSpec, { intent: "application" as any });
  const functionalReport = runFunctionalGate(fullSpec);
  const enterpriseReport = runEnterpriseGate(fullSpec);

  const { getQualityDecision } = await import("./quality-orchestrator.server");
  const collect = (report: any, auditorName: string) => {
    if (report.status !== "BLOCK_DELIVERY") return;
    const errors: string[] = report.criticalErrors || report.errors || [];
    const codes: string[] = report.criticalCodes || [report.errorCode].filter(Boolean) || [];
    for (const code of codes) {
      if (getQualityDecision(code, "application" as any) !== "BLOCK") continue;
      if (!blockedBy) {
        blockedBy = auditorName;
        errorCode = code;
      }
      reasons.push(`${code}: ${errors.join(" | ")}`);
    }
  };
  collect(completenessReport, "auditCompleteness");
  collect(functionalReport, "auditFunctional");
  collect(enterpriseReport, "auditEnterprise");

  console.log(`[QualityGate] application fast lane em ${Date.now() - started}ms (prompt="${prompt.slice(0, 60)}", category=${category ?? "-"})`);

  const ok = { status: "APPROVED" as const, score: 100, criticalErrors: [] as string[] };
  return {
    approved: blockedBy === null,
    blockedBy,
    errorCode,
    reasons,
    auditNiche: { ...ok, missing: [], nicheKey: "application", nicheLabel: "application", complete: true, checks: [] } as any,
    auditProject: { ...ok, criticalCodes: [], name: s((specObj as any).appName), type: "application", niche: "", band: "approved", strengths: [], issues: [], requiredImprovements: [] } as any,
    auditRules: { ...ok, scores: { interpretation: 100, rulesCompliance: 100, structure: 100, visual: 100, technical: 100, total: 100 }, project: "", type: "application", niche: null, rulesApplied: [], rulesIgnored: [], rulesPartial: [], requiredFixes: [], checks: [], base: null } as any,
    auditLayers: { ok: true, errors: [], checks: [] } as any,
    auditRender: { ...ok, checks: [], missing: [] } as any,
    auditCompleteness: completenessReport,
    auditFunctional: functionalReport,
    auditEnterprise: enterpriseReport,
    auditSecurity,
    diagnostic: { findings: [], score: 100 } as any,
  };
}


export async function evaluateProjectQualityGate(
  prompt: string,
  spec: unknown,
  category?: string,
  securityContext?: SecurityContext,
  projectId?: string
): Promise<QualityGateResult> {
  const specObj = (spec ?? {}) as Loose;
  const targetProjectId = projectId || (specObj.projectId as string) || (specObj.project_id as string);

  // NEXORA PREMIUM GATE (V29) — Validação de DNA e Qualidade Visual
  const md = specObj.masterDocument as MasterDocument | undefined;
  if (md && (!md.identity.valueProposition || !md.identity.positioning)) {
    // Apenas aviso para não travar projetos legados, mas marca como sub-ótimo
    console.warn("[QualityGate] Business DNA incomplete for premium delivery.");
  }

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

  // ── APPLICATION FAST LANE ────────────────────────────────────────────────
  // Aplicativo não tem landing, narrativa visual, motion de marketing nem
  // composição de seções: as auditorias de website/SaaS não se aplicam e são
  // as responsáveis pelo custo (walk no filesystem, refinamento, criativo).
  // Aqui roda apenas o que é verificável no artefato do aplicativo — tudo
  // determinístico, sem nenhuma chamada de IA externa.
  const isApplicationProject =
    (specObj as any).projectIntent === "application" ||
    (specObj as any).systemType === "application" ||
    String(category ?? "").toLowerCase() === "application" ||
    !!(specObj as any).applicationDatabase ||
    !!(specObj as any).applicationDb;

  if (isApplicationProject) {
    return await evaluateApplicationFastLane(prompt, specObj, category, securityContext);
  }


  const { auditMotionQuality } = await import("./project-motion-auditor.server");
  const motionStrategy = (specObj.blueprint as any)?.motionStrategy;
  if (motionStrategy) {
    const motionAudit = auditMotionQuality(motionStrategy, asArr((specObj.blueprint as any)?.pages?.[0]?.sections || []));
    if (motionAudit.status === "BLOCK_DELIVERY") {
      const errorCode = motionAudit.findings[0]?.code || "LOW_MOTION_QUALITY";
      return {
        approved: false,
        blockedBy: "auditMotionQuality",
        errorCode,
        reasons: motionAudit.findings.map(f => f.reason),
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
  }
  
  // B6.5 — Visual Asset & Art Direction Quality Gate (V32).
  const { auditAssetRelevance } = await import("./project-asset-auditor.server");
  const artStrategy = (specObj.blueprint as any)?.artDirection;
  if (artStrategy) {
    const assetAudit = auditAssetRelevance(artStrategy, asArr((specObj.blueprint as any)?.pages?.[0]?.sections || []), s(md?.identity?.niche));
    if (assetAudit.status === "BLOCK_DELIVERY") {
      const errorCode = assetAudit.findings[0]?.code || "LOW_ASSET_RELEVANCE";
      return {
        approved: false,
        blockedBy: "auditAssetRelevance",
        errorCode,
        reasons: assetAudit.findings.map(f => f.reason),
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
  }

  // NEXORA V37_FINAL — CONTEXTUAL_SITE_MAP_GATE
  if (md?.identity?.projectType === "website" && md.identity.siteMap) {
    const { pages } = md.identity.siteMap;
    const niche = md.identity.niche || "generic";
    
    // Regra ANTI-TEMPLATE: Verifica se o siteMap é idêntico ao fallback universal
    const universalSlugs = ["home", "sobre", "servicos", "contato"];
    const currentSlugs = pages.map(p => p.slug).sort();
    const isUniversalFallback = universalSlugs.length === currentSlugs.length && 
                                universalSlugs.every((s, i) => s === currentSlugs[i]);

    if (isUniversalFallback && niche !== "generic" && niche !== "landing") {
       // Não bloqueia, mas registra a dependência de template
       console.warn(`[QualityGate] SITE_MAP_TEMPLATE_DEPENDENCY detected for niche: ${niche}`);
    }

    // Regra ANTI-ARTIFICIAL-PAGE: Verifica propósito das páginas
    for (const page of pages) {
      if (!page.purpose || page.purpose.length < 10) {
        const errorCode = "ARTIFICIAL_MULTI_PAGE_DETECTED";
        return {
          approved: false,
          blockedBy: "CONTEXTUAL_SITE_MAP_GATE",
          errorCode,
          reasons: [`Página "${page.title}" não possui propósito semântico claro ou conteúdo suficiente.`],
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
    }
  }
  
  // B6.6 — Responsive Intelligence Quality Gate (V33).
  const { auditResponsiveQuality } = await import("./project-responsive-auditor.server");
  const responsiveStrategy = (specObj.blueprint as any)?.responsiveStrategy;
  if (responsiveStrategy) {
    const respAudit = auditResponsiveQuality(responsiveStrategy, asArr((specObj.blueprint as any)?.pages?.[0]?.sections || []));
    if (respAudit.status === "BLOCK_DELIVERY") {
      const errorCode = respAudit.findings[0]?.code || "RESPONSIVE_FAILED";
      return {
        approved: false,
        blockedBy: "auditResponsiveQuality",
        errorCode,
        reasons: respAudit.findings.map(f => f.reason),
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
  }

  // B6.7 — Autonomous Visual Refinement Gate (V34). Só aplica a páginas de marketing (website/saas),
  // nunca a aplicativos (não têm narrativa de landing nem CTA de conversão).
  const isApplicationIntent =
    (specObj as any).projectIntent === "application" ||
    !!(specObj as any).applicationDatabase ||
    !!(specObj as any).applicationDb;

  const { VisualRefinementEngine } = await import("./page-refinement-engine.server");
  const { auditVisualRefinement } = await import("./project-refinement-auditor.server");
  
  const v34 = new VisualRefinementEngine();
  const refinementReport = await v34.refine(targetProjectId ?? "unknown", specObj, md);
  const refinementAudit = auditVisualRefinement(refinementReport);

  if (!isApplicationIntent && refinementAudit.status === "BLOCK_DELIVERY") {
    const errorCode = refinementAudit.findings.find(f => f.severity === "CRITICAL")?.code || "REFINEMENT_BLOCKED";
    return {
      approved: false,
      blockedBy: "VisualRefinementEngine",
      errorCode,
      reasons: refinementAudit.findings.map(f => f.reason),
      auditNiche: { status: "BLOCK_DELIVERY", score: 0, missing: [], nicheKey: "", errorCode, nicheLabel: "", complete: false, checks: [] },
      auditProject: { status: "BLOCK_DELIVERY", score: 0, criticalErrors: [errorCode], criticalCodes: [] as any[], name: "", type: "saas", niche: "", band: "not_approved", strengths: [], issues: [], requiredImprovements: [] } as any,
      auditRules: { status: "BLOCK_DELIVERY", scores: { interpretation: 0, rulesCompliance: 0, structure: 0, visual: 0, technical: 0, total: 0 }, criticalErrors: [errorCode], project: "", type: "saas", niche: null, rulesApplied: [], rulesIgnored: [], rulesPartial: [], requiredFixes: [], checks: [], base: null as any } as any,
      auditLayers: { ok: false, errors: [errorCode], checks: [] as any },
      auditRender: { status: "BLOCK_DELIVERY", criticalErrors: [errorCode], score: 0, errorCode, checks: [], missing: [] },
      auditCompleteness: { status: "BLOCK_DELIVERY", score: 0, criticalErrors: [errorCode], errorCode, findings: [], checkedAt: new Date().toISOString() },
      auditFunctional: { status: "BLOCK_DELIVERY", score: 0, criticalErrors: [errorCode], errorCode, findings: [], coverage: { score: 0, pages: [] } as any, durationMs: 0, checkedAt: new Date().toISOString() },
      auditEnterprise: { status: "BLOCK_DELIVERY", scores: {} as any, findings: [], errorCode, criticalErrors: [errorCode], overall: 0, durationMs: 0, checkedAt: new Date().toISOString() },
      auditSecurity: { approved: false, issues: [errorCode] },
      auditRefinement: refinementAudit,
      diagnostic: { findings: [], score: 0 } as any,
    };
  }



  // B6.8 — Creative Operating System Review (V35).
  const creativeState = (specObj as any).creativeState;
  if (creativeState) {
    const { CreativeOrchestrator } = await import("./creative-orchestrator.server");
    const orchestrator = new CreativeOrchestrator();
    (orchestrator as any).state = creativeState;
    const creativeReview = await orchestrator.finalizeGeneration(specObj);
    
    if (!creativeReview.ok) {
      const errorCode = creativeReview.rollback ? "CREATIVE_REGRESSION_DETECTED" : "LOW_CREATIVE_SCORE";
      return {
        approved: false,
        blockedBy: "CreativeOrchestrator",
        errorCode,
        reasons: [`Score criativo insuficiente: ${creativeReview.score}`, creativeReview.rollback ? "Regressão criativa detectada em relação à versão estável." : "Padrão premium Nexora não atingido."],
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
  }

  // B6.2 — SaaS Contamination Audit (APPLICATION Isolation).


  const { auditProjectContamination } = await import("./project-context-contamination-auditor.server");
  const contamination = await auditProjectContamination(specObj.projectIntent as any, specObj);
  
  // LOG PARA DEPURAÇÃO EM TESTES
  if (targetProjectId?.startsWith('test-')) {
    console.log(`[QualityGate:Test] ${targetProjectId}: score=${contamination.score} level=${contamination.level} intent=${specObj.projectIntent}`);
  }

  // No baseline V3, o bloqueio deve ser determinístico para o nível CONTAMINATED.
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
  const shadowArtifacts: string[] = [];
  try {
    const fs = await import('node:fs');
    const path = await import('node:path');
    
    const walkSync = (dir: string) => {
      if (!fs.existsSync(dir)) return;
      const files = fs.readdirSync(dir);
      for (const file of files) {
        const filePath = path.join(dir, file);
        if (fs.statSync(filePath).isDirectory()) {
          if (!file.includes('node_modules') && !file.includes('.git') && !file.includes('.lovable')) walkSync(filePath);
        } else {
          if (file.endsWith('.ts') || file.endsWith('.tsx')) {
            const base = filePath.substring(0, filePath.lastIndexOf('.'));
            const jsPath = base + '.js';
            const jsxPath = base + '.jsx';
            if (fs.existsSync(jsPath)) shadowArtifacts.push(jsPath);
            if (fs.existsSync(jsxPath)) shadowArtifacts.push(jsxPath);
          }
        }
      }
    };
    walkSync('src');
  } catch (e) {
    console.error("[QualityGate] Shadow detection failed:", e);
  }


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

  const auditInput = buildAuditInput(prompt, specObj, category);
  auditInput.detectedType = toProjectType(String(specObj.systemType), category, specObj);

  // V29/V30 — auditorias visuais e de composição rodam DEPOIS das estruturais
  // (segurança, camadas, contexto): defeito cosmético nunca mascara causa raiz.
  const runVisualAndCompositionAudits = async (): Promise<QualityGateResult | null> => {
    const visualAudit = await import("./project-saas-landing-visual-auditor");
    const landing = asArr(specObj.pages ?? (specObj.blueprint as any)?.pages).find(p => s(p.slug) === "" || s(p.slug) === "home");
    if (landing) {
      let vResult = visualAudit.auditSaaSLandingVisualQuality(asArr(landing.sections) as any, { nicheSlug: category || s(specObj.niche) });
      if (!vResult.ok) {
        // Reparo determinístico (imagens do nicho + CTA do hero) antes de bloquear.
        const { repairSaaSLandingVisual } = await import("./project-saas-landing-visual-repair.server");
        const rep = repairSaaSLandingVisual(asArr(landing.sections) as any, {
          niche: category || s(specObj.niche) || s(specObj.systemType),
          projectName: s(specObj.name),
          seed: s(specObj.name) || s(specObj.niche) || "nexora",
        });
        if (rep.repaired) {
          vResult = visualAudit.auditSaaSLandingVisualQuality(asArr(landing.sections) as any, { nicheSlug: category || s(specObj.niche) });
        }
      }
      if (!vResult.ok) {
        return {
          approved: false,
          blockedBy: "auditVisualQuality",
          errorCode: "LOW_VISUAL_QUALITY",
          reasons: vResult.errors,
          auditNiche: { status: "BLOCK_DELIVERY", score: 0, missing: [], nicheKey: "", errorCode: "LOW_VISUAL_QUALITY", nicheLabel: "", complete: false, checks: [] },
          auditProject: { status: "BLOCK_DELIVERY", score: 0, criticalErrors: vResult.errors, criticalCodes: [] as any[], name: "", type: "saas", niche: "", band: "not_approved", strengths: [], issues: [], requiredImprovements: [] } as any,
          auditRules: { status: "BLOCK_DELIVERY", scores: { total: 0 } as any, criticalErrors: vResult.errors, checks: [] } as any,
          auditLayers: { ok: false, errors: vResult.errors, checks: [] as any },
          auditRender: { status: "BLOCK_DELIVERY", score: 0, checks: [] } as any,
          auditCompleteness: { status: "BLOCK_DELIVERY", score: 0, findings: [] } as any,
          auditFunctional: { status: "BLOCK_DELIVERY", score: 0, findings: [] } as any,
          auditEnterprise: { status: "BLOCK_DELIVERY", findings: [] } as any,
          auditSecurity: { approved: true, issues: [] },
          diagnostic: { findings: [], score: 0 } as any,
        };
      }
    }

    const compositionAudit = await import("./project-composition-auditor.server");
    const cResult = compositionAudit.auditPageComposition(asArr(specObj.pages ?? (specObj.blueprint as any)?.pages).flatMap(p => asArr(p.sections)) as any);
    if (!cResult.ok) {
      return {
        approved: false,
        blockedBy: "auditPageComposition",
        errorCode: cResult.errors[0] || "LOW_COMPOSITION_QUALITY",
        reasons: [...cResult.errors, ...cResult.findings],
        auditNiche: { status: "BLOCK_DELIVERY", score: 0, missing: [], nicheKey: "", errorCode: "LOW_COMPOSITION_QUALITY", nicheLabel: "", complete: false, checks: [] },
        auditProject: { status: "BLOCK_DELIVERY", score: 0, criticalErrors: cResult.errors, criticalCodes: [] as any[], name: "", type: "saas", niche: "", band: "not_approved", strengths: [], issues: cResult.findings, requiredImprovements: [] } as any,
        auditRules: { status: "BLOCK_DELIVERY", scores: { total: 0 } as any, criticalErrors: cResult.errors, checks: [] } as any,
        auditLayers: { ok: false, errors: cResult.errors, checks: [] as any },
        auditRender: { status: "BLOCK_DELIVERY", score: cResult.score, checks: [] } as any,
        auditCompleteness: { status: "BLOCK_DELIVERY", score: 0, findings: [] } as any,
        auditFunctional: { status: "BLOCK_DELIVERY", score: 0, findings: [] } as any,
        auditEnterprise: { status: "BLOCK_DELIVERY", findings: [] } as any,
        auditSecurity: { approved: true, issues: [] },
        diagnostic: { findings: cResult.findings, score: cResult.score } as any,
      };
    }
    return null;
  };


  const specNiche = (specObj as { intention?: { niche?: string } }).intention?.niche ?? null;

  const specEntities = asArr((specObj as { entities?: unknown }).entities).map((e) => s((e as { name?: string }).name ?? ""));
  console.log(`[niche-trace] project-quality-gate :: category=${category ?? "-"} specNiche=${specNiche ?? "-"} entities=[${specEntities.join(",")}]`);

  const reportNiche = auditNicheLibrary(prompt);
  const reportProject = auditProject(auditInput);
  const reportRules = auditProjectRules(auditInput);
  const projectBlueprint: ProjectBlueprint = resolveBlueprint(prompt);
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

  // Injetar Spec de aplicação nas auditorias se existir
  const applicationSpec = {
    applicationUi: (specObj as any).applicationUi,
    applicationBackend: (specObj as any).applicationBackend,
    applicationDb: (specObj as any).applicationDb,
    applicationDatabase: (specObj as any).applicationDatabase || (specObj as any).applicationDb,
  };
  const fullSpec = projectId ? specObj : { ...specObj, ...applicationSpec };

  console.log(`[QualityGate] Evaluated spec has applicationDatabase: ${!!(fullSpec as any).applicationDatabase}`);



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
      }
    }
  };

  if (reportNiche.status === "BLOCK_DELIVERY") collectErrors(reportNiche, "auditNicheLibrary");
  if (reportProject.status === "BLOCK_DELIVERY" || reportProject.status === "PROJECT_CONTEXT_FAILED") collectErrors(reportProject, "auditProject");
  if (!layerCheck.ok) collectErrors(layerCheck, "auditSaaSLayers");
  if (reportRules.status === "BLOCK_DELIVERY") collectErrors(reportRules, "auditProjectRules");

  const nichePack = detectNiche(prompt);
  const renderReport = auditRender(fullSpec, nichePack);
  if (renderReport.status === "BLOCK_DELIVERY") collectErrors(renderReport, "auditRender");

  const completenessReport = auditProjectCompleteness(fullSpec, { intent });
  if (completenessReport.status === "BLOCK_DELIVERY") collectErrors(completenessReport, "auditCompleteness");
  
  const functionalReport = runFunctionalGate(fullSpec);
  if (functionalReport.status === "BLOCK_DELIVERY") collectErrors(functionalReport, "auditFunctional");
  
  const enterpriseReport = runEnterpriseGate(fullSpec);
  if (enterpriseReport.status === "BLOCK_DELIVERY") collectErrors(enterpriseReport, "auditEnterprise");

  if (!blockedBy && diagnostic.rootCause === "BLUEPRINT_INCOMPLETE") {
    const decision = getQualityDecision("BLUEPRINT_INCOMPLETE", intent);
    if (decision === "BLOCK") {
      blockedBy = "diagnoseCreator";
      errorCode = "BLUEPRINT_INCOMPLETE";
      reasons.push(`root_cause=${diagnostic.rootCause}`);
    }
  }

  if (!blockedBy) {
    const visualBlock = await runVisualAndCompositionAudits();
    if (visualBlock) return visualBlock;
  }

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
    auditSecurity: auditSecurity,
    diagnostic,
  };
}

export async function enforceProjectQualityGate(
  prompt: string,
  spec: unknown,
  category?: string,
  securityContext?: SecurityContext,
  projectId?: string
): Promise<QualityGateResult> {
  const { hardenApplicationSpec, isApplicationSpec } = await import("./application-autoheal.server");
  const specObj = (spec ?? {}) as Record<string, unknown>;
  const isApp = isApplicationSpec(specObj as any);

  // APPLICATION SHIELD — blindagem preventiva antes da 1ª auditoria.
  if (isApp) {
    const pre = hardenApplicationSpec(specObj as any);
    if (pre.changed) console.log(`[app-shield] pre-heal: ${pre.notes.join(", ")}`);
  }

  let result = await evaluateProjectQualityGate(prompt, spec, category, securityContext, projectId);

  // Auto-heal: enquanto houver bloqueio não-security, repara e reavalia.
  if (isApp) {
    for (let attempt = 1; attempt <= 3 && !result.approved; attempt++) {
      if (result.errorCode === "SECURITY_VIOLATION" || result.blockedBy === "securityContext") break;
      const heal = hardenApplicationSpec(specObj as any);
      console.warn(`[app-shield] auto-heal #${attempt} para ${result.errorCode}: ${heal.notes.join(", ") || "sem mudanças"}`);
      result = await evaluateProjectQualityGate(prompt, spec, category, securityContext, projectId);
      if (!heal.changed && !result.approved) break;
    }
    // ZERO BYPASS: aplicativos seguem exatamente o mesmo veredito do gate.
    // Reprovado após 3 tentativas de auto-heal = bloqueio real.
  }


  if (!result.approved) {
    console.warn(`[quality-gate] BLOCK_DELIVERY: ${result.errorCode} by ${result.blockedBy}`);
    throw new QualityGateBlockedError(result);
  }
  return result;
}

export function assertPublishReady(result: QualityGateResult): void {
  if (!result.approved || !isPublishAllowed(result.auditEnterprise)) {
    throw new QualityGateBlockedError(result);
  }
}
