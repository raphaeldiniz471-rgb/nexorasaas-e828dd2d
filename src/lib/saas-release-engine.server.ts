/**
 * C5.1 — SaaS Release Engine.
 *
 * Autoridade de versionamento e ambientes (development → staging → production)
 * dos SaaS gerados. Não altera Business Runtime nem o Hybrid Runtime:
 * apenas registra e promove releases sobre a arquitetura existente.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { createHash } from "crypto";
import { captureEvent } from "./saas-observability.server";

export type ReleaseEnvironment = "development" | "staging" | "production";
export type ReleaseStatus =
  | "draft"
  | "building"
  | "staging"
  | "production"
  | "failed"
  | "rolled_back";

export type SaasReleaseRecord = {
  id: string;
  projectId: string;
  tenantId: string;
  version: number;
  environment: ReleaseEnvironment;
  status: ReleaseStatus;
  buildHash: string | null;
  runtimeVersion: string | null;
  schemaVersion: number | null;
  manifest: Record<string, unknown>;
  gates: Record<string, unknown>;
  rollbackOf: number | null;
  createdBy: string | null;
  createdAt: string;
  publishedAt: string | null;
};

type Row = {
  id: string;
  project_id: string;
  tenant_id: string;
  version: number;
  environment: string;
  status: string;
  build_hash: string | null;
  runtime_version: string | null;
  schema_version: number | null;
  manifest: Record<string, unknown> | null;
  gates: Record<string, unknown> | null;
  rollback_of: number | null;
  created_by: string | null;
  created_at: string;
  published_at: string | null;
};

const toRelease = (r: Row): SaasReleaseRecord => ({
  id: r.id,
  projectId: r.project_id,
  tenantId: r.tenant_id,
  version: r.version,
  environment: r.environment as ReleaseEnvironment,
  status: r.status as ReleaseStatus,
  buildHash: r.build_hash,
  runtimeVersion: r.runtime_version,
  schemaVersion: r.schema_version,
  manifest: r.manifest ?? {},
  gates: r.gates ?? {},
  rollbackOf: r.rollback_of,
  createdBy: r.created_by,
  createdAt: r.created_at,
  publishedAt: r.published_at,
});

/** Hash determinístico do artefato publicado (manifest + schema + runtime). */
export function computeBuildHash(input: {
  manifest: unknown;
  schemaVersion?: number | null;
  runtimeVersion?: string | null;
}): string {
  const payload = JSON.stringify({
    manifest: input.manifest ?? null,
    schemaVersion: input.schemaVersion ?? null,
    runtimeVersion: input.runtimeVersion ?? null,
  });
  return createHash("sha256").update(payload).digest("hex").slice(0, 32);
}

async function nextVersion(supabase: SupabaseClient, projectId: string): Promise<number> {
  const { data } = await supabase
    .from("saas_releases")
    .select("version")
    .eq("project_id", projectId)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (((data as { version: number } | null)?.version ?? 0) as number) + 1;
}

/** Log operacional isolado por tenant/projeto/release. */
export async function logOperation(args: {
  supabase: SupabaseClient;
  projectId: string;
  tenantId: string;
  releaseId?: string | null;
  operation:
    | "deploy_started"
    | "deploy_completed"
    | "deploy_failed"
    | "rollback"
    | "migration"
    | "runtime_failure"
    | "health_check"
    | "domain";
  status?: "info" | "success" | "warning" | "error";
  message?: string;
  metadata?: Record<string, unknown>;
  actorId?: string | null;
}): Promise<void> {
  await args.supabase.from("saas_operation_logs").insert({
    project_id: args.projectId,
    tenant_id: args.tenantId,
    release_id: args.releaseId ?? null,
    operation: args.operation,
    status: args.status ?? "info",
    message: args.message ?? null,
    metadata: (args.metadata ?? {}) as never,
    actor_id: args.actorId ?? null,
  } as never);
}

/** Cria um release em `draft` no ambiente de desenvolvimento. */
export async function createRelease(args: {
  supabase: SupabaseClient;
  projectId: string;
  tenantId: string;
  manifest: unknown;
  gates?: Record<string, unknown>;
  runtimeVersion?: string | null;
  schemaVersion?: number | null;
  actorId?: string | null;
  notes?: string;
}): Promise<SaasReleaseRecord> {
  const version = await nextVersion(args.supabase, args.projectId);
  const buildHash = computeBuildHash({
    manifest: args.manifest,
    schemaVersion: args.schemaVersion ?? null,
    runtimeVersion: args.runtimeVersion ?? null,
  });
  const { data, error } = await args.supabase
    .from("saas_releases")
    .insert({
      project_id: args.projectId,
      tenant_id: args.tenantId,
      version,
      environment: "development",
      status: "draft",
      build_hash: buildHash,
      runtime_version: args.runtimeVersion ?? null,
      schema_version: args.schemaVersion ?? null,
      manifest: (args.manifest ?? {}) as never,
      gates: (args.gates ?? {}) as never,
      created_by: args.actorId ?? null,
      notes: args.notes ?? null,
    } as never)
    .select("*")
    .single();
  if (error) throw new Error(`RELEASE_CREATE_FAILED: ${error.message}`);
  const rel = toRelease(data as Row);
  await logOperation({
    supabase: args.supabase,
    projectId: args.projectId,
    tenantId: args.tenantId,
    releaseId: rel.id,
    operation: "deploy_started",
    message: `release v${version} criado`,
    metadata: { buildHash },
    actorId: args.actorId ?? null,
  });
  return rel;
}

async function setStatus(args: {
  supabase: SupabaseClient;
  releaseId: string;
  patch: Record<string, unknown>;
}): Promise<SaasReleaseRecord> {
  const { data, error } = await args.supabase
    .from("saas_releases")
    .update(args.patch as never)
    .eq("id", args.releaseId)
    .select("*")
    .single();
  if (error) throw new Error(`RELEASE_UPDATE_FAILED: ${error.message}`);
  return toRelease(data as Row);
}

/** development → staging (exige gates aprovados). */
export async function promoteToStaging(args: {
  supabase: SupabaseClient;
  release: SaasReleaseRecord;
  gates: Record<string, unknown>;
  gatesOk: boolean;
  actorId?: string | null;
}): Promise<SaasReleaseRecord> {
  if (!args.gatesOk) {
    const failed = await setStatus({
      supabase: args.supabase,
      releaseId: args.release.id,
      patch: { status: "failed", gates: args.gates },
    });
    await logOperation({
      supabase: args.supabase,
      projectId: args.release.projectId,
      tenantId: args.release.tenantId,
      releaseId: args.release.id,
      operation: "deploy_failed",
      status: "error",
      message: "quality gates reprovados — staging bloqueado",
      metadata: args.gates,
      actorId: args.actorId ?? null,
    });
    return failed;
  }
  const rel = await setStatus({
    supabase: args.supabase,
    releaseId: args.release.id,
    patch: { status: "staging", environment: "staging", gates: args.gates },
  });
  await logOperation({
    supabase: args.supabase,
    projectId: rel.projectId,
    tenantId: rel.tenantId,
    releaseId: rel.id,
    operation: "deploy_completed",
    status: "success",
    message: `v${rel.version} publicado em staging`,
    actorId: args.actorId ?? null,
  });
  return rel;
}

/** staging → production (exige aprovação explícita + health check saudável). */
export async function promoteToProduction(args: {
  supabase: SupabaseClient;
  release: SaasReleaseRecord;
  approved: boolean;
  healthOk: boolean;
  actorId?: string | null;
}): Promise<SaasReleaseRecord> {
  if (args.release.status !== "staging") {
    throw new Error("PROMOTION_REQUIRES_STAGING");
  }
  if (!args.approved) throw new Error("PROMOTION_REQUIRES_APPROVAL");
  if (!args.healthOk) throw new Error("PROMOTION_REQUIRES_HEALTHY_STAGING");

  // Somente um release de produção ativo por projeto.
  await args.supabase
    .from("saas_releases")
    .update({ status: "rolled_back" } as never)
    .eq("project_id", args.release.projectId)
    .eq("status", "production");

  const rel = await setStatus({
    supabase: args.supabase,
    releaseId: args.release.id,
    patch: {
      status: "production",
      environment: "production",
      published_at: new Date().toISOString(),
    },
  });
  await logOperation({
    supabase: args.supabase,
    projectId: rel.projectId,
    tenantId: rel.tenantId,
    releaseId: rel.id,
    operation: "deploy_completed",
    status: "success",
    message: `v${rel.version} promovido para produção`,
    actorId: args.actorId ?? null,
  });
  await captureEvent({
    supabase: args.supabase,
    projectId: rel.projectId,
    organizationId: rel.tenantId,
    actorId: args.actorId ?? null,
    eventType: "deployment",
    severity: "info",
    source: "release-engine",
    message: `release v${rel.version} em produção`,
    metadata: { buildHash: rel.buildHash },
  });
  return rel;
}

/** Rollback: restaura manifest, runtime e schema de uma versão anterior. */
export async function rollbackToVersion(args: {
  supabase: SupabaseClient;
  projectId: string;
  tenantId: string;
  targetVersion: number;
  reason: string;
  actorId?: string | null;
}): Promise<SaasReleaseRecord> {
  const { data: target } = await args.supabase
    .from("saas_releases")
    .select("*")
    .eq("project_id", args.projectId)
    .eq("version", args.targetVersion)
    .maybeSingle();
  if (!target) throw new Error(`ROLLBACK_TARGET_NOT_FOUND: v${args.targetVersion}`);
  const prev = toRelease(target as Row);

  await args.supabase
    .from("saas_releases")
    .update({ status: "rolled_back" } as never)
    .eq("project_id", args.projectId)
    .in("status", ["production", "staging"])
    .gt("version", args.targetVersion);

  const version = await nextVersion(args.supabase, args.projectId);
  const { data, error } = await args.supabase
    .from("saas_releases")
    .insert({
      project_id: args.projectId,
      tenant_id: args.tenantId,
      version,
      environment: "production",
      status: "production",
      published_at: new Date().toISOString(),
      build_hash: prev.buildHash,
      runtime_version: prev.runtimeVersion,
      schema_version: prev.schemaVersion,
      manifest: prev.manifest as never,
      gates: { rollback: true, from: args.targetVersion } as never,
      rollback_of: args.targetVersion,
      notes: args.reason,
      created_by: args.actorId ?? null,
    } as never)
    .select("*")
    .single();
  if (error) throw new Error(`ROLLBACK_FAILED: ${error.message}`);
  const rel = toRelease(data as Row);
  await logOperation({
    supabase: args.supabase,
    projectId: args.projectId,
    tenantId: args.tenantId,
    releaseId: rel.id,
    operation: "rollback",
    status: "warning",
    message: `rollback para v${args.targetVersion} (novo release v${version})`,
    metadata: { reason: args.reason, restored: { schemaVersion: prev.schemaVersion, runtimeVersion: prev.runtimeVersion } },
    actorId: args.actorId ?? null,
  });
  return rel;
}

export async function listReleases(args: {
  supabase: SupabaseClient;
  projectId: string;
  limit?: number;
}): Promise<SaasReleaseRecord[]> {
  const { data } = await args.supabase
    .from("saas_releases")
    .select("*")
    .eq("project_id", args.projectId)
    .order("version", { ascending: false })
    .limit(args.limit ?? 30);
  return ((data ?? []) as Row[]).map(toRelease);
}

export async function getActiveRelease(args: {
  supabase: SupabaseClient;
  projectId: string;
  environment?: ReleaseEnvironment;
}): Promise<SaasReleaseRecord | null> {
  const status = args.environment === "staging" ? "staging" : "production";
  const { data } = await args.supabase
    .from("saas_releases")
    .select("*")
    .eq("project_id", args.projectId)
    .eq("status", status)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data ? toRelease(data as Row) : null;
}
