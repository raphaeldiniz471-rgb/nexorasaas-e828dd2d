/**
 * C5.6 — SaaS Health Monitor.
 *
 * Camada de monitoramento por release: reaproveita o health check operacional
 * (C2.3) e persiste o resultado em `saas_health_checks` vinculado ao release.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { runSaasHealthCheck, type SaasHealthReport } from "./saas-health-check.server";
import { logOperation } from "./saas-release-engine.server";

export type ReleaseHealthReport = SaasHealthReport & {
  releaseId: string | null;
  migrationsCompatible: boolean;
};

/** Monitora um release: app online, banco, runtime, migrations e latência. */
export async function monitorRelease(args: {
  supabase: SupabaseClient;
  projectId: string;
  tenantId: string;
  releaseId?: string | null;
  releaseSchemaVersion?: number | null;
}): Promise<ReleaseHealthReport> {
  const startedAt = Date.now();
  const base = await runSaasHealthCheck({
    supabase: args.supabase,
    projectId: args.projectId,
    organizationId: args.tenantId,
    persist: false,
  });

  // Compatibilidade de migrations: schema aplicado × schema do release.
  const { data: schema } = await args.supabase
    .from("saas_schema_versions")
    .select("version, status")
    .eq("project_id", args.projectId)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  const applied = (schema as { version: number; status: string } | null) ?? null;
  const migrationsCompatible =
    args.releaseSchemaVersion == null
      ? applied == null || applied.status === "applied"
      : applied != null && applied.status === "applied" && applied.version >= args.releaseSchemaVersion;

  // C6.6 — domain check: todo domínio ativo precisa apontar para uma release.
  const { data: routes } = await args.supabase
    .from("saas_domain_routes")
    .select("domain, active_release_id, status")
    .eq("project_id", args.projectId);
  const routeList = (routes ?? []) as Array<{ domain: string; active_release_id: string | null; status: string }>;
  const orphanDomains = routeList.filter((r) => r.status !== "disabled" && !r.active_release_id);
  const domainOk = orphanDomains.length === 0;

  const checks = [
    ...base.checks,
    { area: "migrations_compatible", ok: migrationsCompatible, detail: migrationsCompatible ? undefined : `schema aplicado v${applied?.version ?? 0} × release v${args.releaseSchemaVersion ?? 0}` },
    { area: "domain", ok: domainOk, detail: domainOk ? `${routeList.length} domínio(s) roteado(s)` : `sem release: ${orphanDomains.map((d) => d.domain).join(", ")}` },
  ];
  const errors = checks.filter((c) => !c.ok).map((c) => ({ area: c.area, detail: c.detail ?? "falha" }));
  const latency = Date.now() - startedAt;
  const ok = base.ok && migrationsCompatible && domainOk;
  const status = ok ? base.status : base.status === "down" ? "down" : "degraded";

  await args.supabase.from("saas_health_checks").insert({
    project_id: args.projectId,
    organization_id: args.tenantId,
    release_id: args.releaseId ?? null,
    status,
    database_status: base.databaseStatus,
    runtime_status: base.runtimeStatus,
    frontend_status: base.frontendStatus,
    details: { checks } as never,
    errors: errors as never,
    latency,
  } as never);

  await logOperation({
    supabase: args.supabase,
    projectId: args.projectId,
    tenantId: args.tenantId,
    releaseId: args.releaseId ?? null,
    operation: "health_check",
    status: ok ? "success" : "error",
    message: `health check ${status} (${latency}ms)`,
    metadata: { errors },
  });

  return { ...base, ok, status, latency, checks, errors: undefined as never, releaseId: args.releaseId ?? null, migrationsCompatible } as ReleaseHealthReport;
}

export async function listHealthChecks(args: {
  supabase: SupabaseClient;
  projectId: string;
  limit?: number;
}) {
  const { data } = await args.supabase
    .from("saas_health_checks")
    .select("id, release_id, status, latency, errors, last_check, created_at")
    .eq("project_id", args.projectId)
    .order("created_at", { ascending: false })
    .limit(args.limit ?? 20);
  return data ?? [];
}
