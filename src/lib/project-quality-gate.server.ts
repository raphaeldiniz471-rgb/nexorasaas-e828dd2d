/**
 * Nexora — QUALITY GATE OBRIGATÓRIO do Criador de Projetos.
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
  "INTENT_MUTATION_DETECTED",
  "UNAUTHORIZED_TRACE_ORIGIN",
  "CONTAMINATION_DETECTION_FAIL",
  "GENERATION_REJECTED",
  "TEMPLATE_SURVIVAL_DETECTED",
  "IDENTITY_SWAP_RESISTANCE_LOW",
  "BUSINESS_EXPERIENCE_TRANSFER_FAILURE",
  "NARRATIVE_TEMPLATE_SURVIVAL",
  "BUSINESS_REALITY_GAP",
  "TEMPLATE_REINCARNATION_DETECTED",
  "CREATIVE_DEATH_DETECTED",
  "OPEN_ENDED_NOVELTY_LOW",
  "CREATIVE_EXECUTION_FIDELITY_LOW",
  "GEOMETRIC_EXECUTION_DRIFT",
  "CONTENT_NOT_SPECIFIC",
  "HUMAN_PERCEPTION_QUALITY_LOW",
  "VISUAL_HIERARCHY_LOW",
  "COMMERCIAL_CLARITY_LOW",
  "PREMIUM_PERCEPTION_LOW",
  "COGNITIVE_LOAD_EXCESSIVE",
  "AI_AESTHETIC_RISK_HIGH",
  "CREATIVE_RESTRAINT_LOW",
  "MOBILE_HUMAN_QUALITY_LOW",
  "DESIGN_PERCEPTION_DRIFT",
  "BUSINESS_CLARITY_LOW",
  "ACCESSIBILITY_QUALITY_LOW",
  "SECTION_COHERENCE_LOW",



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

export async function evaluateProjectQualityGate(
  prompt: string,
  spec: unknown,
  category?: string,
  securityContext?: SecurityContext,
  projectId?: string,
  renderedHtml?: string
): Promise<QualityGateResult> {
  const { buildProjectIntent } = await import("./ui-intent-composer.server");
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
  const auditIntent = category || (specObj.projectIntent as string) || (specObj.intent as string);
  const contamination = await auditProjectContamination(auditIntent as any, specObj);
  // B6.2 — SaaS Contamination Audit (APPLICATION Isolation).
  if (contamination.level === "CONTAMINATED") {



    const errorCode = "PROJECT_CONTEXT_FAILED";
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

  // B6.6 — V25 Open-Ended Creative Reality Audit
  if (renderedHtml) {
    const { BlindOpenEndedRealityAuditV25 } = await import("./blind-open-ended-reality-audit-v25.server");
    const { BusinessContentArchitectureGenerator } = await import("./business-content-architecture.server");
    const intent = buildProjectIntent(specObj);
    if (intent) {
      const { businessModel } = BusinessContentArchitectureGenerator.generate(intent);
      const auditV25 = await BlindOpenEndedRealityAuditV25.audit(renderedHtml);
      
      if (auditV25.verdict === "FAIL") {
        const errorCode = "TEMPLATE_REINCARNATION_DETECTED";
        return {
          approved: false,
          blockedBy: "auditV25OpenEnded",
          errorCode,
          reasons: [
            `Nexora V25 Gate Failure: ${auditV25.firstCause}`,
            `Template Reincarnation: ${auditV25.metrics.templateReincarnation}% (Limit 3%)`,
            `Structural Novelty: ${auditV25.metrics.structuralNovelty}% (Min 90%)`,
            `Creative Coherence: ${auditV25.metrics.creativeCoherence}% (Min 95%)`,
            `Business Recognition: ${auditV25.metrics.businessRecognition}% (Min 95%)`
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
    }
  }

  // B6.7 — NEXORA V27 HUMAN PERCEPTION & CREATIVE QUALITY GATE
  if (renderedHtml) {
    const { HumanPerceptionQualityEngineV27 } = await import("./human-perception-quality-engine-v27.server");
    const { PremiumPerceptionEngineV27 } = await import("./premium-perception-anti-ai-v27.server");
    const { BusinessClarityAuditV27 } = await import("./business-clarity-audit-v27.server");
    const { AntiAiAestheticDetectorV27 } = await import("./anti-ai-aesthetic-detector-v27.server");
    const { DesignPerceptionGapV27 } = await import("./design-perception-gap-v27.server");
    const { MobileHumanPerceptionV27 } = await import("./mobile-human-perception-v27.server");
    
    const perception = await HumanPerceptionQualityEngineV27.evaluate(renderedHtml, "");
    const premium = await PremiumPerceptionEngineV27.evaluate({});
    const clarity = await BusinessClarityAuditV27.verify(renderedHtml);
    const aiAesthetic = AntiAiAestheticDetectorV27.detect(renderedHtml);
    
    if (perception.score < 90) {
      const errorCode = "HUMAN_PERCEPTION_QUALITY_LOW";
      return {
        approved: false,
        blockedBy: "auditV27HumanPerception",
        errorCode,
        reasons: [`Nexora V27 Gate Failure: Human Perception Quality ${perception.score}% (Min 90%)`, ...perception.findings],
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

    if (clarity.clarity < 95) {
      const errorCode = "BUSINESS_CLARITY_LOW";
      return {
        approved: false,
        blockedBy: "auditV27BusinessClarity",
        errorCode,
        reasons: [`Nexora V27 Gate Failure: Business Clarity ${clarity.clarity}% (Min 95%)`, ...clarity.issues],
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



  const auditInput = buildAuditInput(prompt, specObj, category);
  auditInput.detectedType = toProjectType(String(specObj.systemType), category, specObj);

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

  // Prioridade 0: Contaminação de Contexto (Global Block)
  if ((contamination as any).level === "CONTAMINATED") {
    blockedBy = "auditContamination";
    errorCode = "PROJECT_CONTEXT_FAILED";
    reasons.push("PROJECT_CONTEXT_FAILED: Contaminação de contexto detectada entre SaaS e Application.");
  }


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
        if (!blockedBy || (errorCode !== "PROJECT_CONTEXT_FAILED" && errorCode !== "SECURITY_VIOLATION" && errorCode !== "MULTI_TENANT_ISOLATION_MISSING")) {
          blockedBy = auditorName;
          errorCode = code;
        }
        reasons.push(`${code}: ${errors.join(" | ")}`);
      }
    }

  };

  if (reportNiche.status === "BLOCK_DELIVERY") collectErrors(reportNiche, "auditNicheLibrary");
  if (!layerCheck.ok && (contamination as any).level !== "CONTAMINATED") collectErrors(layerCheck, "auditSaaSLayers");
  if (reportProject.status === "BLOCK_DELIVERY" || reportProject.status === "PROJECT_CONTEXT_FAILED") collectErrors(reportProject, "auditProject");

  if (reportRules.status === "BLOCK_DELIVERY") collectErrors(reportRules, "auditProjectRules");

  const nichePack = detectNiche(prompt);
  const renderReport = auditRender(fullSpec, nichePack);
  if (renderReport.status === "BLOCK_DELIVERY") collectErrors(renderReport, "auditRender");

  const completenessReport = auditProjectCompleteness(fullSpec, { intent });

  // B6.2 Context Block Overwrite (Prioridade sobre erros de camada SaaS se houver contaminação)
  if ((contamination as any).level === "CONTAMINATED") {
    completenessReport.status = "BLOCK_DELIVERY";
    (completenessReport as any).errorCode = "PROJECT_CONTEXT_FAILED";
    (completenessReport as any).criticalCodes = ["PROJECT_CONTEXT_FAILED"];
    (completenessReport as any).criticalErrors = ["PROJECT_CONTEXT_FAILED: Contaminação de contexto detectada."];
    
    // Reset para garantir que o erro de contaminação ganhe prioridade
    blockedBy = "auditContamination";
    errorCode = "PROJECT_CONTEXT_FAILED";
    reasons.length = 0;
    reasons.push("PROJECT_CONTEXT_FAILED: Contaminação de contexto detectada entre SaaS e Application.");
  }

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

  // B6.2 Context Block Overwrite (Prioridade Final Determinística)
  if ((contamination as any).level === "CONTAMINATED" || (completenessReport as any).errorCode === "PROJECT_CONTEXT_FAILED") {
    blockedBy = "auditContamination";
    errorCode = "PROJECT_CONTEXT_FAILED";
    if (!reasons.some(r => r.includes("PROJECT_CONTEXT_FAILED"))) {
      reasons.unshift("PROJECT_CONTEXT_FAILED: Contaminação de contexto detectada entre SaaS e Application.");
    }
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
    taxonomyReport: {
      "CONTEXT": { name: "Context Integrity", status: (contamination as any).level === "CONTAMINATED" ? "BLOCK_DELIVERY" : "APPROVED", score: (contamination as any).score || 0 } as any
    }
  };
}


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
  return result;
}

export function assertPublishReady(result: QualityGateResult): void {
  if (!result.approved || !isPublishAllowed(result.auditEnterprise)) {
    throw new QualityGateBlockedError(result);
  }
}
