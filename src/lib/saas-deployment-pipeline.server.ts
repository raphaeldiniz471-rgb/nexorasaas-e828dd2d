/**
 * C5.3 — SaaS Deployment Pipeline.
 *
 * Validate Artifact → Validate Runtime → Validate Database → Validate Tenant
 * → Build Application → Generate Release → Publish (staging → production).
 *
 * Não altera Business Runtime nem o Hybrid Runtime (EAV/PHYSICAL).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { auditDeploymentReadiness, type DeploymentGateResult } from "./saas-deployment-readiness-gate.server";
import { monitorRelease, type ReleaseHealthReport } from "./saas-health-monitor.server";
import {
  computeBuildHash,
  createRelease,
  logOperation,
  promoteToProduction,
  promoteToStaging,
  rollbackToVersion,
  type SaasReleaseRecord,
} from "./saas-release-engine.server";
import { buildReleaseSnapshotPayload } from "./saas-release-runtime.server";
import { ensureEnvironment } from "./saas-environment-engine.server";
import { requireApproval } from "./saas-promotion-authority.server";
import { pointDomainsToRelease } from "./domain-runtime-router.server";

export type DeployStep = {
  step: string;
  ok: boolean;
  detail?: string;
};

export type DeploymentResult = {
  ok: boolean;
  steps: DeployStep[];
  gate: DeploymentGateResult | null;
  release: SaasReleaseRecord | null;
  health: ReleaseHealthReport | null;
  environment: "development" | "staging" | "production";
  blockedBy?: string;
};

async function resolveTenant(supabase: SupabaseClient, projectId: string, tenantId?: string | null) {
  if (tenantId) return tenantId;
  const { data } = await supabase
    .from("organizations")
    .select("id")
    .eq("project_id", projectId)
    .eq("is_primary", true)
    .maybeSingle();
  return (data as { id: string } | null)?.id ?? null;
}

/**
 * Executa o pipeline completo até staging. Produção exige `promote()`
 * (aprovação explícita) — nunca publica direto sem validação.
 */
export async function runDeploymentPipeline(args: {
  supabase: SupabaseClient;
  projectId: string;
  tenantId?: string | null;
  spec: unknown;
  runtimeVersion?: string | null;
  actorId?: string | null;
}): Promise<DeploymentResult> {
  const steps: DeployStep[] = [];
  const push = (step: string, ok: boolean, detail?: string) => {
    steps.push({ step, ok, detail });
    return ok;
  };
  const spec = (args.spec ?? {}) as Record<string, any>;

  const tenantId = await resolveTenant(args.supabase, args.projectId, args.tenantId);
  const stop = (blockedBy: string, gate: DeploymentGateResult | null = null): DeploymentResult => ({
    ok: false,
    steps,
    gate,
    release: null,
    health: null,
    environment: "development",
    blockedBy,
  });

  // 1) Validate Artifact — materialização C4 e schema aplicado
  const materialization = spec.materialization?.gate;
  if (!push("validate_artifact", materialization ? materialization.ok !== false : true, materialization ? undefined : "sem gate de materialização (modo EAV)")) {
    return stop("artifact_invalid");
  }
  const { data: schemaRow } = await args.supabase
    .from("saas_schema_versions")
    .select("version, status")
    .eq("project_id", args.projectId)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  const schema = (schemaRow as { version: number; status: string } | null) ?? null;
  if (schema && schema.status !== "applied") {
    push("validate_artifact_migration", false, `migração pendente v${schema.version} (${schema.status})`);
    return stop("migration_pending");
  }

  // 2) Validate Runtime
  const ruleCount = (spec.executableRules?.length ?? spec.businessRules?.rules?.length ?? 0) as number;
  if (!push("validate_runtime", ruleCount > 0, ruleCount > 0 ? `${ruleCount} regras executáveis` : "runtime sem ExecutableRule")) {
    return stop("runtime_invalid");
  }

  // 3) Validate Database
  const tables = (spec.database?.tables ?? []) as Array<{ name: string; rlsEnabled?: boolean; policies?: unknown[] }>;
  const dbOk = tables.length > 0 && tables.every((t) => t.rlsEnabled !== false && (t.policies?.length ?? 0) > 0);
  if (!push("validate_database", dbOk, dbOk ? `${tables.length} tabelas com RLS` : "schema ausente ou sem RLS")) {
    return stop("database_invalid");
  }

  // 4) Validate Tenant + auth
  if (!push("validate_tenant", Boolean(tenantId), tenantId ? undefined : "tenant não provisionado")) {
    return stop("tenant_missing");
  }
  const { count: userCount } = await args.supabase
    .from("saas_users")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", tenantId!)
    .eq("status", "active");
  if (!push("validate_auth", (userCount ?? 0) > 0, (userCount ?? 0) > 0 ? undefined : "nenhum usuário SaaS ativo")) {
    return stop("auth_missing");
  }

  // 4.1) Ambientes isolados (staging nunca compartilha dados com produção)
  await ensureEnvironment({ supabase: args.supabase, projectId: args.projectId, tenantId: tenantId!, kind: "production" });
  await ensureEnvironment({ supabase: args.supabase, projectId: args.projectId, tenantId: tenantId!, kind: "staging" });
  push("prepare_environments", true, "production + staging");

  // 5) Build Application
  const buildHash = computeBuildHash({
    manifest: spec.frontend?.manifest ?? spec.frontendManifest ?? spec,
    schemaVersion: schema?.version ?? null,
    runtimeVersion: args.runtimeVersion ?? null,
  });
  push("build_application", true, `build ${buildHash}`);

  // 6) Generate Release
  const release = await createRelease({
    supabase: args.supabase,
    projectId: args.projectId,
    tenantId: tenantId!,
    manifest: {
      ...(spec.frontend?.manifest ?? spec.frontendManifest ?? {}),
      snapshot: buildReleaseSnapshotPayload(spec),
    },
    runtimeVersion: args.runtimeVersion ?? null,
    schemaVersion: schema?.version ?? null,
    actorId: args.actorId ?? null,
  });
  push("generate_release", true, `v${release.version}`);

  // 7) Deployment Readiness Gate + publicação em staging
  const gate = await auditDeploymentReadiness({
    supabase: args.supabase,
    projectId: args.projectId,
    tenantId,
    spec,
    releaseVersion: release.version,
  });
  push("deployment_readiness_gate", gate.ok, gate.ok ? undefined : gate.findings.map((f) => f.code).join(" | "));

  const staged = await promoteToStaging({
    supabase: args.supabase,
    release,
    gates: { deployment_readiness: gate } as Record<string, unknown>,
    gatesOk: gate.ok,
    actorId: args.actorId ?? null,
  });
  if (!gate.ok) {
    return { ok: false, steps, gate, release: staged, health: null, environment: "development", blockedBy: "readiness_gate" };
  }
  push("publish_staging", true, `v${staged.version} em staging`);

  const health = await monitorRelease({
    supabase: args.supabase,
    projectId: args.projectId,
    tenantId: tenantId!,
    releaseId: staged.id,
    releaseSchemaVersion: staged.schemaVersion,
  });
  push("health_check", health.ok, health.ok ? `${health.latency}ms` : health.status);

  return { ok: gate.ok && health.ok, steps, gate, release: staged, health, environment: "staging" };
}

/** Aprovação explícita: staging → production (exige health saudável). */
export async function promoteRelease(args: {
  supabase: SupabaseClient;
  projectId: string;
  tenantId: string;
  release: SaasReleaseRecord;
  approved: boolean;
  actorId?: string | null;
}): Promise<{ release: SaasReleaseRecord; health: ReleaseHealthReport }> {
  const auth = await requireApproval({
    supabase: args.supabase,
    projectId: args.projectId,
    tenantId: args.tenantId,
    releaseId: args.release.id,
    actorId: args.actorId,
    action: "promote_production",
  });
  if (!auth.ok) throw new Error(auth.detail);

  const health = await monitorRelease({
    supabase: args.supabase,
    projectId: args.projectId,
    tenantId: args.tenantId,
    releaseId: args.release.id,
    releaseSchemaVersion: args.release.schemaVersion,
  });
  const release = await promoteToProduction({
    supabase: args.supabase,
    release: args.release,
    approved: args.approved,
    healthOk: health.ok,
    actorId: args.actorId ?? null,
  });
  // Domínios passam a servir exatamente esta release (nunca o draft).
  await pointDomainsToRelease({ supabase: args.supabase, projectId: args.projectId, releaseId: release.id });
  return { release, health };
}

/** Rollback operacional de produção para uma versão anterior. */
export async function rollbackDeployment(args: {
  supabase: SupabaseClient;
  projectId: string;
  tenantId: string;
  targetVersion: number;
  reason: string;
  actorId?: string | null;
}): Promise<SaasReleaseRecord> {
  const auth = await requireApproval({
    supabase: args.supabase,
    projectId: args.projectId,
    tenantId: args.tenantId,
    actorId: args.actorId,
    action: "rollback",
    reason: args.reason,
  });
  if (!auth.ok) throw new Error(auth.detail);

  const release = await rollbackToVersion(args);
  await pointDomainsToRelease({ supabase: args.supabase, projectId: args.projectId, releaseId: release.id });
  await logOperation({
    supabase: args.supabase,
    projectId: args.projectId,
    tenantId: args.tenantId,
    releaseId: release.id,
    operation: "deploy_completed",
    status: "warning",
    message: `produção restaurada a partir da v${args.targetVersion}`,
    actorId: args.actorId ?? null,
  });
  return release;
}
