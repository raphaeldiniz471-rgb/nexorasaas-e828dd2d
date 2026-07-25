/**
 * C2.7 — Server functions do Painel de Operações (SaaS gerados).
 * Todas escopadas por tenant via RLS do usuário autenticado.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const uuid = z.string().uuid();

export const listOperationalProjects = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("organizations")
      .select("id, name, project_id")
      .not("project_id", "is", null)
      .order("created_at", { ascending: false })
      .limit(50);
    return ((data ?? []) as Array<{ id: string; name: string; project_id: string }>).map((o) => ({
      organizationId: o.id,
      projectId: o.project_id,
      name: o.name,
    }));
  });

export const getOperationsOverview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ projectId: uuid, organizationId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const since = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
    const [health, events, errors, releases] = await Promise.all([
      context.supabase
        .from("saas_health_checks")
        .select("status, database_status, runtime_status, frontend_status, latency, last_check")
        .eq("project_id", data.projectId)
        .order("last_check", { ascending: false })
        .limit(1)
        .maybeSingle(),
      context.supabase
        .from("saas_observability_events")
        .select("id, event_type, severity, source, message, created_at")
        .eq("project_id", data.projectId)
        .order("created_at", { ascending: false })
        .limit(40),
      context.supabase
        .from("saas_error_logs")
        .select("id, error_code, component, route, created_at")
        .eq("project_id", data.projectId)
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(40),
      context.supabase
        .from("saas_deployments")
        .select("release_id, version, status, created_at, published_at, rollback_version")
        .eq("project_id", data.projectId)
        .order("version", { ascending: false })
        .limit(20),
    ]);
    return {
      health: health.data ?? null,
      events: events.data ?? [],
      errors24h: errors.data ?? [],
      releases: releases.data ?? [],
    };
  });

export const runHealthCheckNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ projectId: uuid, organizationId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const { runSaasHealthCheck } = await import("./saas-health-check.server");
    return runSaasHealthCheck({
      supabase: context.supabase as never,
      projectId: data.projectId,
      organizationId: data.organizationId,
    });
  });

export const rollbackToVersion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ projectId: uuid, organizationId: uuid, targetVersion: z.number().int().min(1), reason: z.string().min(3).max(300) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { rollbackRelease } = await import("./saas-deployment-engine.server");
    const r = await rollbackRelease({
      supabase: context.supabase as never,
      projectId: data.projectId,
      organizationId: data.organizationId,
      targetVersion: data.targetVersion,
      reason: data.reason,
      actorId: context.userId,
    });
    return {
      releaseId: r.releaseId,
      version: r.version,
      status: r.status,
      rollbackVersion: r.rollbackVersion,
      publishedAt: r.publishedAt,
    };
  });
