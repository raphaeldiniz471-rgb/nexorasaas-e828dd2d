/**
 * C5.8 — SaaS Deployment Readiness Gate.
 *
 * Bloqueia publicação sem: usuário SaaS, tenant, schema, RLS, runtime,
 * dashboard, fluxo principal ou versão de release.
 * Não altera Business Runtime nem o Hybrid Runtime — apenas audita.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export type DeploymentGateFinding = { code: string; detail: string };
export type DeploymentGateResult = {
  ok: boolean;
  findings: DeploymentGateFinding[];
  answers: Record<string, boolean>;
};

type PageLike = { key?: string; name?: string; kind?: string; route?: string; path?: string };
type ManifestLike = { pages?: PageLike[]; screens?: PageLike[]; dashboards?: unknown[] };

type SpecLike = {
  frontend?: ManifestLike & { manifest?: ManifestLike };
  frontendManifest?: ManifestLike;
  database?: { tables?: Array<{ name: string; rlsEnabled?: boolean; policies?: unknown[] }> };
  executableRules?: unknown[];
  businessRules?: { rules?: unknown[] };
  materialization?: { gate?: { ok?: boolean } };
};

const pagesOf = (spec: SpecLike): PageLike[] => {
  const m = spec.frontend?.manifest ?? spec.frontend ?? spec.frontendManifest ?? {};
  return m.pages ?? m.screens ?? [];
};

const dashboardsOf = (spec: SpecLike): number => {
  const m = spec.frontend?.manifest ?? spec.frontend ?? spec.frontendManifest ?? {};
  return (m.dashboards ?? []).length;
};

export async function auditDeploymentReadiness(args: {
  supabase: SupabaseClient;
  projectId: string;
  tenantId?: string | null;
  spec: unknown;
  releaseVersion?: number | null;
}): Promise<DeploymentGateResult> {
  const spec = (args.spec ?? {}) as SpecLike;
  const findings: DeploymentGateFinding[] = [];
  const fail = (code: string, detail: string) => findings.push({ code, detail });

  // 1) Tenant
  let tenantId = args.tenantId ?? null;
  if (!tenantId) {
    const { data: org } = await args.supabase
      .from("organizations")
      .select("id")
      .eq("project_id", args.projectId)
      .eq("is_primary", true)
      .maybeSingle();
    tenantId = (org as { id: string } | null)?.id ?? null;
  }
  const tenantOk = Boolean(tenantId);
  if (!tenantOk) fail("NO_TENANT", "organização principal não provisionada");

  // 2) Usuário SaaS
  let saasUserOk = false;
  if (tenantId) {
    const { count } = await args.supabase
      .from("saas_users")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", tenantId)
      .eq("status", "active");
    saasUserOk = (count ?? 0) > 0;
  }
  if (!saasUserOk) fail("NO_SAAS_USER", "nenhum usuário final ativo no tenant");

  // 3) Schema + RLS
  const tables = spec.database?.tables ?? [];
  const schemaOk = tables.length > 0;
  if (!schemaOk) fail("NO_SCHEMA", "DatabaseManifest sem tabelas");
  const noRls = tables.filter((t) => t.rlsEnabled === false || !(t.policies?.length));
  const rlsOk = schemaOk && noRls.length === 0;
  if (schemaOk && !rlsOk) fail("NO_RLS", `tabelas sem RLS/policies: ${noRls.map((t) => t.name).slice(0, 5).join(", ")}`);

  // 4) Runtime (executable rules reais)
  const ruleCount = (spec.executableRules?.length ?? spec.businessRules?.rules?.length ?? 0) as number;
  const runtimeOk = ruleCount > 0;
  if (!runtimeOk) fail("NO_RUNTIME", "nenhuma ExecutableRule disponível para o Business Runtime");

  // 5) Dashboard + fluxo principal
  const pages = pagesOf(spec);
  const dashboardOk = pages.some((p) => /dashboard|overview|painel/i.test(`${p.key ?? ""}${p.kind ?? ""}${p.route ?? ""}`)) || dashboardsOf(spec) > 0;
  if (!dashboardOk) fail("NO_DASHBOARD", "FrontendManifest sem página de dashboard");
  const mainFlowOk = pages.filter((p) => !/dashboard|overview|painel|auth|login/i.test(`${p.key ?? p.name ?? ""}${p.route ?? p.path ?? ""}`)).length > 0;
  if (!mainFlowOk) fail("NO_MAIN_FLOW", "FrontendManifest sem fluxo principal além do dashboard");

  // 6) Release version
  const releaseOk = (args.releaseVersion ?? 0) > 0;
  if (!releaseOk) fail("NO_RELEASE_VERSION", "release não versionado");

  // 7) Materialização (C4) não pode estar reprovada
  const materializationOk = spec.materialization?.gate ? spec.materialization.gate.ok !== false : true;
  if (!materializationOk) fail("MATERIALIZATION_FAILED", "artifact_materialization_gate reprovado");

  const answers = {
    tenant: tenantOk,
    saasUser: saasUserOk,
    schema: schemaOk,
    rls: rlsOk,
    runtime: runtimeOk,
    dashboard: dashboardOk,
    mainFlow: mainFlowOk,
    releaseVersion: releaseOk,
    materialization: materializationOk,
  };
  return { ok: findings.length === 0, findings, answers };
}

/**
 * Versão estática (sem banco) usada dentro do saas-pipeline, onde não há
 * client Supabase. Valida schema, RLS, runtime, dashboard e fluxo principal.
 * Tenant/usuário SaaS/release são validados na publicação real.
 */
export function auditDeploymentReadinessStatic(specIn: unknown): DeploymentGateResult {
  const spec = (specIn ?? {}) as SpecLike;
  const findings: DeploymentGateFinding[] = [];
  const fail = (code: string, detail: string) => findings.push({ code, detail });

  const tables = spec.database?.tables ?? [];
  const schemaOk = tables.length > 0;
  if (!schemaOk) fail("NO_SCHEMA", "DatabaseManifest sem tabelas");
  const noRls = tables.filter((t) => t.rlsEnabled === false || !(t.policies?.length));
  const rlsOk = schemaOk && noRls.length === 0;
  if (schemaOk && !rlsOk) fail("NO_RLS", `tabelas sem RLS: ${noRls.map((t) => t.name).slice(0, 5).join(", ")}`);

  const ruleCount = (spec.executableRules?.length ?? spec.businessRules?.rules?.length ?? 0) as number;
  const runtimeOk = ruleCount > 0;
  if (!runtimeOk) fail("NO_RUNTIME", "nenhuma ExecutableRule disponível");

  const pages = pagesOf(spec);
  const dashboardOk = pages.some((p) => /dashboard|overview|painel/i.test(`${p.key ?? ""}${p.kind ?? ""}${p.route ?? ""}`)) || dashboardsOf(spec) > 0;
  if (!dashboardOk) fail("NO_DASHBOARD", "FrontendManifest sem dashboard");
  const mainFlowOk = pages.filter((p) => !/dashboard|overview|painel|auth|login/i.test(`${p.key ?? p.name ?? ""}${p.route ?? p.path ?? ""}`)).length > 0;
  if (!mainFlowOk) fail("NO_MAIN_FLOW", "FrontendManifest sem fluxo principal");

  const materializationOk = spec.materialization?.gate ? spec.materialization.gate.ok !== false : true;
  if (!materializationOk) fail("MATERIALIZATION_FAILED", "artifact_materialization_gate reprovado");

  return {
    ok: findings.length === 0,
    findings,
    answers: { schema: schemaOk, rls: rlsOk, runtime: runtimeOk, dashboard: dashboardOk, mainFlow: mainFlowOk, materialization: materializationOk },
  };
}
