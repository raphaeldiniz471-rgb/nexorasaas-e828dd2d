/**
 * C2.3 — SaaS Health Check.
 *
 * Valida o estado operacional de um SaaS publicado:
 * banco acessível, Runtime carregando com regras reais, tenant isolado
 * e último deploy válido. Persiste em `saas_health_checks`.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { captureEvent } from "./saas-observability.server";

export type HealthStatus = "healthy" | "degraded" | "down";

export type SaasHealthReport = {
  ok: boolean;
  status: HealthStatus;
  databaseStatus: HealthStatus;
  runtimeStatus: HealthStatus;
  frontendStatus: HealthStatus;
  latency: number;
  checks: Array<{ area: string; ok: boolean; detail?: string }>;
  lastCheck: string;
};

export async function runSaasHealthCheck(args: {
  supabase: SupabaseClient;
  projectId: string;
  organizationId?: string;
  persist?: boolean;
}): Promise<SaasHealthReport> {
  const { supabase, projectId } = args;
  const startedAt = Date.now();
  const checks: SaasHealthReport["checks"] = [];
  const add = (area: string, ok: boolean, detail?: string) => checks.push({ area, ok, detail });

  // 1) Banco acessível
  let databaseStatus: HealthStatus = "healthy";
  const { error: dbErr } = await supabase
    .from("saas_entity_defs")
    .select("id", { count: "exact", head: true })
    .eq("project_id", projectId);
  if (dbErr) {
    databaseStatus = "down";
    add("database", false, dbErr.message);
  } else {
    add("database", true);
  }

  // 2) Tenant isolado (organização principal provisionada)
  const { data: org } = await supabase
    .from("organizations")
    .select("id")
    .eq("project_id", projectId)
    .eq("is_primary", true)
    .maybeSingle();
  const organizationId = args.organizationId ?? (org as { id: string } | null)?.id;
  add("tenant_isolated", Boolean(organizationId), organizationId ? undefined : "organização principal ausente");

  // 3) Runtime carregando com regras reais
  let runtimeStatus: HealthStatus = "healthy";
  let ruleCount = 0;
  try {
    const { loadBusinessRuntime } = await import("./business-runtime-factory.server");
    const loaded = await loadBusinessRuntime({ supabase, projectId });
    ruleCount = loaded.runtime.ruleCount;
    if (!ruleCount) {
      runtimeStatus = "degraded";
      add("runtime_rules", false, "runtime sem ExecutableRule[]");
    } else {
      add("runtime_rules", true, `rules=${ruleCount}`);
    }
    add("runtime", true, loaded.runtime.signature);
  } catch (e) {
    runtimeStatus = "down";
    add("runtime", false, (e as Error).message);
  }

  // 4) Frontend/último deploy válido
  let frontendStatus: HealthStatus = "healthy";
  const { data: dep } = await supabase
    .from("saas_deployments")
    .select("status, version, release_id")
    .eq("project_id", projectId)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  const lastDeploy = dep as { status: string; version: number; release_id: string } | null;
  if (!lastDeploy) {
    frontendStatus = "degraded";
    add("last_deploy", false, "nenhum release registrado");
  } else if (lastDeploy.status === "failed") {
    frontendStatus = "down";
    add("last_deploy", false, `release ${lastDeploy.release_id} falhou`);
  } else {
    add("last_deploy", true, `${lastDeploy.release_id} (${lastDeploy.status})`);
  }

  const latency = Date.now() - startedAt;
  const worst = [databaseStatus, runtimeStatus, frontendStatus];
  const status: HealthStatus = worst.includes("down")
    ? "down"
    : worst.includes("degraded") || checks.some((c) => !c.ok)
      ? "degraded"
      : "healthy";
  const lastCheck = new Date().toISOString();
  const report: SaasHealthReport = {
    ok: status === "healthy",
    status,
    databaseStatus,
    runtimeStatus,
    frontendStatus,
    latency,
    checks,
    lastCheck,
  };

  if (args.persist !== false && organizationId) {
    await supabase.from("saas_health_checks").insert({
      project_id: projectId,
      organization_id: organizationId,
      status,
      database_status: databaseStatus,
      runtime_status: runtimeStatus,
      frontend_status: frontendStatus,
      details: { checks, ruleCount } as never,
      latency,
      last_check: lastCheck,
    } as never);
    await captureEvent({
      supabase,
      projectId,
      organizationId,
      eventType: status === "healthy" ? "info" : "warning",
      severity: status === "down" ? "critical" : status === "degraded" ? "warning" : "info",
      source: "health-check",
      message: `health_check=${status} latency=${latency}ms`,
      metadata: { checks },
    });
  }

  return report;
}
