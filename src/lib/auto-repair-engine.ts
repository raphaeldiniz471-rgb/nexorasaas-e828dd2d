/**
 * Auto Repair Engine — corrige apenas os componentes afetados por falhas
 * corrigíveis. Não regenera o projeto inteiro. Retorna o spec ajustado e a
 * lista de estágios que devem ser reexecutados.
 */
import { detectNiche } from "./niche-library.server";
import { renderProjectFromNiche } from "./project-render-engine";
import { renderUIBlueprint } from "./project-ui-blueprint";
import { auditProjectCompleteness, autoRepairCompleteness } from "./project-completeness-auditor.server";
import { runFunctionalGate, autoRepairFunctional } from "./project-functional-gate.server";
import { runEnterpriseGate, autoRepairEnterprise } from "./project-enterprise-gate.server";
import type { QualityGateResult } from "./project-quality-gate.server";

export type PipelineStage =
  | "blueprint"
  | "project"
  | "ui"
  | "runtime";

/** Códigos que o Auto Repair sabe reparar deterministicamente. */
export const REPAIRABLE_CODES = new Set<string>([
  "RENDER_MISMATCH",
  "UI_BLUEPRINT_MISMATCH",
  "WRONG_THEME",
  "WRONG_LAYOUT",
  "WRONG_COMPONENT",
  "WRONG_IMAGE_CONTEXT",
  "WRONG_NAVIGATION_LAYOUT",
  "GENERIC_UI",
  "EMPTY_STATE_MISSING",
  "BROKEN_MENU",
  "ORPHAN_PAGE",
  "ORPHAN_COMPONENT",
  // Completeness (project-completeness-auditor)
  "BLUEPRINT_MANIFEST_MISMATCH",
  "MISSING_EMPTY_STATE",
  "PLACEHOLDER_CONTENT",
  "TODO_STUB_MOCK",
  "ENTITY_WITHOUT_SEED",
  "CRUD_MISSING_SEARCH",
  "CRUD_MISSING_PAGINATION",
  "CRUD_MISSING_FILTERS",
  "CRUD_MISSING_DELETE_CONFIRM",
  "DUPLICATE_SECTION",
  // Functional (project-functional-gate)
  "BLANK_PAGE",
  "UNSUPPORTED_SECTION_RUNTIME",
  "INFINITE_LOADING",
  "AUTH_FLOW_BROKEN",
  "TABLE_EMPTY_UNEXPECTED",
  "DASHBOARD_WIDGET_EMPTY",
  "CRUD_ACTION_MISSING",
  "KPI_INVALID",
  "CHART_NO_DATA",
  "BROKEN_MENU_NAV",
  // Enterprise (project-enterprise-gate)
  "MULTI_TENANT_ISOLATION_MISSING",
  "RLS_MISSING",
  "PERMISSIONS_MISSING",
  "INPUT_VALIDATION_MISSING",
  "RATE_LIMIT_MISSING",
  "SENSITIVE_DATA_EXPOSURE",
  "RESPONSIVE_META_MISSING",
  "SEO_METADATA_MISSING",
  "A11Y_LABELS_MISSING",
  "MISSING_API_LAYER",
  "BACKEND_DISCONNECTED",
  "CORS_POLICY_MISSING",
  "CSRF_PROTECTION_MISSING",
  "XSS_RISK_UNESCAPED",
]);

/** Códigos terminais: bloqueiam a entrega sem tentativa de reparo. */
export const TERMINAL_CODES = new Set<string>([
  "NICHE_LIBRARY_INCOMPLETE",
  "PROJECT_CONTEXT_FAILED",
  "CROSS_NICHE_CONTAMINATION",
  "CROSS_NICHE_UI",
  "GENERIC_TEMPLATE_DETECTED",
]);

export type RepairPlan = {
  repairable: boolean;
  stages: PipelineStage[];
  reasons: string[];
};

export function planRepair(result: QualityGateResult): RepairPlan {
  const reasons: string[] = [];
  const stages = new Set<PipelineStage>();
  const code = result.errorCode ?? "";

  if (TERMINAL_CODES.has(code)) {
    return { repairable: false, stages: [], reasons: [`terminal:${code}`] };
  }
  if (!REPAIRABLE_CODES.has(code)) {
    return { repairable: false, stages: [], reasons: [`unknown:${code}`] };
  }

  // Mapeamento código → estágios a reexecutar
  if (["RENDER_MISMATCH", "ORPHAN_PAGE", "ORPHAN_COMPONENT"].includes(code)) {
    stages.add("project"); stages.add("ui"); stages.add("runtime");
  }
  if (["UI_BLUEPRINT_MISMATCH", "WRONG_THEME", "WRONG_LAYOUT", "WRONG_COMPONENT", "WRONG_IMAGE_CONTEXT", "WRONG_NAVIGATION_LAYOUT", "GENERIC_UI"].includes(code)) {
    stages.add("ui"); stages.add("runtime");
  }
  if (["EMPTY_STATE_MISSING", "BROKEN_MENU"].includes(code)) {
    stages.add("runtime");
  }
  if (["BLUEPRINT_MANIFEST_MISMATCH", "MISSING_EMPTY_STATE", "PLACEHOLDER_CONTENT", "TODO_STUB_MOCK", "ENTITY_WITHOUT_SEED", "CRUD_MISSING_SEARCH", "CRUD_MISSING_PAGINATION", "CRUD_MISSING_FILTERS", "CRUD_MISSING_DELETE_CONFIRM", "DUPLICATE_SECTION"].includes(code)) {
    stages.add("ui"); stages.add("runtime");
  }
  if (["BLANK_PAGE","UNSUPPORTED_SECTION_RUNTIME","INFINITE_LOADING","AUTH_FLOW_BROKEN","TABLE_EMPTY_UNEXPECTED","DASHBOARD_WIDGET_EMPTY","CRUD_ACTION_MISSING","KPI_INVALID","CHART_NO_DATA","BROKEN_MENU_NAV"].includes(code)) {
    stages.add("ui"); stages.add("runtime");
  }
  if (["MULTI_TENANT_ISOLATION_MISSING","RLS_MISSING","PERMISSIONS_MISSING","INPUT_VALIDATION_MISSING","RATE_LIMIT_MISSING","SENSITIVE_DATA_EXPOSURE","RESPONSIVE_META_MISSING","SEO_METADATA_MISSING","A11Y_LABELS_MISSING","MISSING_API_LAYER","BACKEND_DISCONNECTED"].includes(code)) {
    stages.add("project"); stages.add("runtime");
  }
  reasons.push(`repair:${code} → ${[...stages].join(",")}`);
  return { repairable: true, stages: [...stages], reasons };
}

/**
 * Aplica reparo determinístico ao spec com base no NichePack.
 * Reexecuta somente os estágios impactados.
 */
export function applyRepair(
  prompt: string,
  spec: Record<string, unknown>,
  plan: RepairPlan,
): Record<string, unknown> {
  if (!plan.repairable) return spec;

  let out: Record<string, unknown> = { ...spec };

  const pack = detectNiche(prompt);
  if (pack) {
    if (plan.stages.includes("project")) {
      const rebuilt = renderProjectFromNiche(pack);
      out = { ...out, ...rebuilt };
    }
    if (plan.stages.includes("ui")) {
      const ui = renderUIBlueprint(pack, out as never);
      out = { ...out, ...(ui as unknown as Record<string, unknown>) };
    }
  }

  // Reparo determinístico dos findings de completude (não depende de nicho).
  try {
    const report = auditProjectCompleteness(out);
    const { spec: repaired, fixed } = autoRepairCompleteness(out, report);
    if (fixed.length) console.log(`[auto-repair] completeness fixes: ${fixed.join(",")}`);
    out = repaired;
  } catch (e) {
    console.warn("[auto-repair] completeness pass falhou:", (e as Error).message);
  }

  // Reparo funcional (Etapa 5.1).
  try {
    const freport = runFunctionalGate(out);
    const { spec: fixedSpec, fixed } = autoRepairFunctional(out, freport);
    if (fixed.length) console.log(`[auto-repair] functional fixes: ${fixed.join(",")}`);
    out = fixedSpec;
  } catch (e) {
    console.warn("[auto-repair] functional pass falhou:", (e as Error).message);
  }

  // Reparo empresarial (Etapa 5.2).
  try {
    const ereport = runEnterpriseGate(out);
    const { spec: fixedSpec, fixed } = autoRepairEnterprise(out, ereport);
    if (fixed.length) console.log(`[auto-repair] enterprise fixes: ${fixed.join(",")}`);
    out = fixedSpec;
  } catch (e) {
    console.warn("[auto-repair] enterprise pass falhou:", (e as Error).message);
  }

  // runtime é apenas revalidação; não muta spec.
  return out;
}

