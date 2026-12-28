/**
 * C5 — Server functions do ciclo de vida (deploy, promoção, rollback, domínios).
 * Somente o dono do projeto (RLS) pode operar.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const projectId = z.string().uuid();

/** Normaliza payloads para JSON serializável pelo RPC do TanStack. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ser = (v: unknown): any => JSON.parse(JSON.stringify(v ?? null));

async function assertProjectAccess(supabase: any, id: string) {
  const { data } = await supabase.from("projects").select("id").eq("id", id).maybeSingle();
  if (!data) throw new Error("PROJECT_FORBIDDEN: projeto inexistente ou sem acesso");
}

async function loadSpec(supabase: any, id: string) {
  const { data } = await supabase
    .from("system_specs")
    .select("manifest")
    .eq("project_id", id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data?.manifest ?? {}) as Record<string, unknown>;
}

/** Development → Quality Gates → Staging (nunca publica direto em produção). */
export const deploySaasToStaging = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId, tenantId: z.string().uuid().nullish(), runtimeVersion: z.string().nullish() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertProjectAccess(context.supabase, data.projectId);
    const { runDeploymentPipeline } = await import("./saas-deployment-pipeline.server");
    const spec = await loadSpec(context.supabase, data.projectId);
    return ser(await runDeploymentPipeline({
      supabase: context.supabase as never,
      projectId: data.projectId,
      tenantId: data.tenantId ?? null,
      spec,
      runtimeVersion: data.runtimeVersion ?? null,
      actorId: context.userId,
    }));
  });

/** Staging → Production com aprovação explícita. */
export const promoteSaasRelease = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId, tenantId: z.string().uuid(), releaseId: z.string().uuid(), approved: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertProjectAccess(context.supabase, data.projectId);
    const { promoteRelease } = await import("./saas-deployment-pipeline.server");
    const { data: row } = await context.supabase.from("saas_releases").select("*").eq("id", data.releaseId).maybeSingle();
    if (!row) return { ok: false as const, error: "RELEASE_NOT_FOUND" };
    const release = {
      id: (row as any).id,
      projectId: (row as any).project_id,
      tenantId: (row as any).tenant_id,
      version: (row as any).version,
      environment: (row as any).environment,
      status: (row as any).status,
      buildHash: (row as any).build_hash,
      runtimeVersion: (row as any).runtime_version,
      schemaVersion: (row as any).schema_version,
      manifest: (row as any).manifest ?? {},
      gates: (row as any).gates ?? {},
      rollbackOf: (row as any).rollback_of,
      createdBy: (row as any).created_by,
      createdAt: (row as any).created_at,
      publishedAt: (row as any).published_at,
    };
    try {
      const result = await promoteRelease({
        supabase: context.supabase as never,
        projectId: data.projectId,
        tenantId: data.tenantId,
        release,
        approved: data.approved,
        actorId: context.userId,
      });
      return { ok: true as const, ...ser(result) };
    } catch (e) {
      return { ok: false as const, error: (e as Error).message };
    }
  });

export const rollbackSaasRelease = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId, tenantId: z.string().uuid(), targetVersion: z.number().int().positive(), reason: z.string().min(3) }).parse(d))
  .handler(async ({ data, context }) => {
    await assertProjectAccess(context.supabase, data.projectId);
    const { rollbackDeployment } = await import("./saas-deployment-pipeline.server");
    const release = await rollbackDeployment({
      supabase: context.supabase as never,
      projectId: data.projectId,
      tenantId: data.tenantId,
      targetVersion: data.targetVersion,
      reason: data.reason,
      actorId: context.userId,
    });
    return { ok: true as const, release: ser(release) };
  });

export const listSaasReleases = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId }).parse(d))
  .handler(async ({ data, context }) => {
    await assertProjectAccess(context.supabase, data.projectId);
    const { listReleases } = await import("./saas-release-engine.server");
    const { listHealthChecks } = await import("./saas-health-monitor.server");
    return ser({
      releases: await listReleases({ supabase: context.supabase as never, projectId: data.projectId }),
      health: await listHealthChecks({ supabase: context.supabase as never, projectId: data.projectId }),
    });
  });

export const registerSaasDomain = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId, tenantId: z.string().uuid(), domain: z.string().min(3), isPrimary: z.boolean().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertProjectAccess(context.supabase, data.projectId);
    const { registerDomain } = await import("./saas-domain-engine.server");
    try {
      return { ok: true as const, domain: ser(await registerDomain({ supabase: context.supabase as never, ...data, actorId: context.userId })) };
    } catch (e) {
      return { ok: false as const, error: (e as Error).message };
    }
  });

export const verifySaasDomain = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId, domainId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertProjectAccess(context.supabase, data.projectId);
    const { verifyDomain } = await import("./saas-domain-engine.server");
    return ser(await verifyDomain({ supabase: context.supabase as never, domainId: data.domainId }));
  });

export const listSaasDomains = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId }).parse(d))
  .handler(async ({ data, context }) => {
    await assertProjectAccess(context.supabase, data.projectId);
    const { listDomains } = await import("./saas-domain-engine.server");
    return { domains: ser(await listDomains({ supabase: context.supabase as never, projectId: data.projectId })) };
  });

export const listSaasOperationLogs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId, limit: z.number().int().min(1).max(200).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertProjectAccess(context.supabase, data.projectId);
    const { data: logs } = await context.supabase
      .from("saas_operation_logs")
      .select("id, release_id, operation, status, message, metadata, created_at")
      .eq("project_id", data.projectId)
      .order("created_at", { ascending: false })
      .limit(data.limit ?? 50);
    return { logs: ser(logs ?? []) };
  });

/* ===================== C6 — Production Runtime Authority ===================== */

/** Vincula um domínio ao projeto e à release ativa (um domínio = um SaaS). */
export const bindSaasDomainRoute = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ projectId, tenantId: z.string().uuid(), domain: z.string().min(3), releaseId: z.string().uuid().nullish() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertProjectAccess(context.supabase, data.projectId);
    const { bindDomainRoute } = await import("./domain-runtime-router.server");
    try {
      return {
        ok: true as const,
        route: ser(
          await bindDomainRoute({
            supabase: context.supabase as never,
            domain: data.domain,
            projectId: data.projectId,
            tenantId: data.tenantId,
            activeReleaseId: data.releaseId ?? null,
          }),
        ),
      };
    } catch (e) {
      return { ok: false as const, error: (e as Error).message };
    }
  });

export const listSaasDomainRoutes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId }).parse(d))
  .handler(async ({ data, context }) => {
    await assertProjectAccess(context.supabase, data.projectId);
    const { listDomainRoutes } = await import("./domain-runtime-router.server");
    return { routes: ser(await listDomainRoutes({ supabase: context.supabase as never, projectId: data.projectId })) };
  });

/** Cria ambiente sandbox isolado (tenant, usuários e banco próprios, sem dados reais). */
export const createSaasSandbox = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId, tenantId: z.string().uuid(), label: z.string().max(60).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertProjectAccess(context.supabase, data.projectId);
    const { cloneSandboxEnvironment } = await import("./saas-environment-engine.server");
    try {
      return { ok: true as const, sandbox: ser(await cloneSandboxEnvironment({ supabase: context.supabase as never, ...data, actorId: context.userId })) };
    } catch (e) {
      return { ok: false as const, error: (e as Error).message };
    }
  });

export const listSaasEnvironments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId }).parse(d))
  .handler(async ({ data, context }) => {
    await assertProjectAccess(context.supabase, data.projectId);
    const { listEnvironments } = await import("./saas-environment-engine.server");
    return { environments: ser(await listEnvironments({ supabase: context.supabase as never, projectId: data.projectId })) };
  });

/** Estado real do runtime de produção (release imutável, domínio, backup, health). */
export const auditSaasProductionRuntime = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId, tenantId: z.string().uuid().nullish() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertProjectAccess(context.supabase, data.projectId);
    const { auditProductionRuntimeAuthority } = await import("./production-runtime-authority-gate.server");
    return ser(
      await auditProductionRuntimeAuthority({
        supabase: context.supabase as never,
        projectId: data.projectId,
        tenantId: data.tenantId ?? null,
      }),
    );
  });

/** Snapshot da release que o runtime público está servindo (nunca o draft). */
export const getActiveRuntimeSnapshot = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId, environment: z.enum(["production", "staging"]).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertProjectAccess(context.supabase, data.projectId);
    const { resolveRuntimeByProject } = await import("./saas-release-runtime.server");
    const res = await resolveRuntimeByProject({
      supabase: context.supabase as never,
      projectId: data.projectId,
      environment: data.environment ?? "production",
    });
    if (!res.ok) return { ok: false as const, code: res.code, detail: res.detail };
    const s = res.snapshot;
    return {
      ok: true as const,
      snapshot: ser({
        releaseId: s.releaseId,
        version: s.version,
        environment: s.environment,
        buildHash: s.buildHash,
        runtimeSignature: s.runtimeSignature,
        schemaVersion: s.schemaVersion,
        rules: s.executableRules.length,
      }),
    };
  });

export const listSaasReleaseApprovals = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId }).parse(d))
  .handler(async ({ data, context }) => {
    await assertProjectAccess(context.supabase, data.projectId);
    const { listApprovals } = await import("./saas-promotion-authority.server");
    return { approvals: ser(await listApprovals({ supabase: context.supabase as never, projectId: data.projectId })) };
  });

/** Restaura o snapshot de uma migração (rollback não destrutivo). */
export const restoreSaasMigrationSnapshot = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId, tenantId: z.string().uuid(), version: z.number().int().positive(), reason: z.string().min(3) }).parse(d))
  .handler(async ({ data, context }) => {
    await assertProjectAccess(context.supabase, data.projectId);
    const { requireApproval } = await import("./saas-promotion-authority.server");
    const auth = await requireApproval({
      supabase: context.supabase as never,
      projectId: data.projectId,
      tenantId: data.tenantId,
      actorId: context.userId,
      action: "rollback",
      reason: data.reason,
    });
    if (!auth.ok) return { ok: false as const, error: auth.detail };
    const { restoreSnapshot } = await import("./saas-migration-backup.server");
    return ser(await restoreSnapshot({ projectId: data.projectId, version: data.version, reason: data.reason }));
  });

export const listSaasMigrationBackups = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId }).parse(d))
  .handler(async ({ data, context }) => {
    await assertProjectAccess(context.supabase, data.projectId);
    const { listMigrationBackups } = await import("./saas-migration-backup.server");
    return { backups: ser(await listMigrationBackups(data.projectId)) };
  });
