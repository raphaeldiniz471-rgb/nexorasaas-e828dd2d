/**
 * NEXORA — CRIADOR DE PROJETOS FASE 2: superfície RPC dos blocos 26-50.
 * Módulo fino: apenas server functions (a lógica vive nos *.server.ts).
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const projectInput = (d: unknown) => z.object({ projectId: z.string().uuid() }).parse(d);
const idInput = (d: unknown) => z.object({ id: z.string().uuid() }).parse(d);

/** 26/27 — testes reais + regressão. */
export const runProjectTestSuite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(projectInput)
  .handler(async ({ data, context }) => {
    const t = await import("./project-brains/testing-brain.server");
    const db = context.supabase as any;
    const run = await t.runProjectTests(db, data.projectId, context.userId);
    return { run, regression: await t.detectRegression(db, data.projectId, run) };
  });

export const listProjectTestRuns = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(projectInput)
  .handler(async ({ data, context }) => {
    const { listTestRuns } = await import("./project-brains/testing-brain.server");
    return listTestRuns(context.supabase as any, data.projectId);
  });

/** 28/29 — debug + auto-fix. */
export const debugProject = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ projectId: z.string().uuid(), error: z.string().trim().min(1).max(4000), autoFix: z.boolean().optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const b = await import("./project-brains/debug-brain.server");
    const db = context.supabase as any;
    return data.autoFix
      ? { mode: "auto_fix" as const, result: await b.autoFix(db, data.projectId, context.userId, data.error) }
      : { mode: "debug" as const, result: await b.debugProjectError(db, data.projectId, context.userId, data.error) };
  });

/** 30/31 — segurança. */
export const runProjectSecurityGate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(projectInput)
  .handler(async ({ data, context }) => {
    const s = await import("./project-brains/security-brain.server");
    const db = context.supabase as any;
    return { audit: await s.auditSecurity(db, data.projectId), gate: await s.runSecurityGate(db, data.projectId) };
  });

/** 32/33 — qualidade. */
export const runProjectQualityGate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(projectInput)
  .handler(async ({ data, context }) => {
    const { runQualityGate } = await import("./project-brains/quality-brain.server");
    return runQualityGate(context.supabase as any, data.projectId, context.userId);
  });

/** 34-37 — auditorias estáticas sobre a versão real. */
export const auditProjectExperience = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(projectInput)
  .handler(async ({ data, context }) => {
    const a = await import("./project-brains/audit-brains.server");
    const db = context.supabase as any;
    const [responsive, performance, seo, accessibility] = await Promise.all([
      a.auditResponsive(db, data.projectId),
      a.auditPerformance(db, data.projectId),
      a.auditSeo(db, data.projectId),
      a.auditAccessibility(db, data.projectId),
    ]);
    return { responsive, performance, seo, accessibility };
  });

/** 38-40 — versões, diff e rollback. */
export const listProjectVersionHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(projectInput)
  .handler(async ({ data, context }) => {
    const v = await import("./project-brains/version-brain.server");
    return v.listProjectVersions(context.supabase as any, data.projectId);
  });

export const diffProjectVersions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ projectId: z.string().uuid(), fromId: z.string().uuid(), toId: z.string().uuid() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const v = await import("./project-brains/version-brain.server");
    return v.diffVersions(context.supabase as any, data.projectId, data.fromId, data.toId);
  });

export const rollbackProjectVersion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId: z.string().uuid(), versionId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const v = await import("./project-brains/version-brain.server");
    return v.rollbackToVersion(context.supabase as any, data.projectId, context.userId, data.versionId);
  });

/** 41-45 — ambientes, deploy e pós-deploy. */
export const getProjectEnvironments = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(projectInput)
  .handler(async ({ data, context }) => {
    const d = await import("./project-brains/deployment-brain.server");
    return d.describeEnvironments(context.supabase as any, data.projectId);
  });

export const planProjectDeployment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ projectId: z.string().uuid(), target: z.enum(["development", "preview", "production"]).optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const d = await import("./project-brains/deployment-brain.server");
    return d.planDeployment(context.supabase as any, data.projectId, context.userId, data.target ?? "production");
  });

export const verifyProjectDeployment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(projectInput)
  .handler(async ({ data, context }) => {
    const d = await import("./project-brains/deployment-brain.server");
    return d.verifyDeployment(context.supabase as any, data.projectId);
  });

/** 46-50 — domínios. */
export const listMyDomains = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const d = await import("./project-brains/domain-brain.server");
    const db = context.supabase as any;
    return { domains: await d.listManagedDomains(db, context.userId), events: await d.listDomainEvents(db, context.userId) };
  });

export const addCustomDomain = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ domain: z.string().trim().min(4).max(253), projectId: z.string().uuid().nullable().optional(), isPrimary: z.boolean().optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const d = await import("./project-brains/domain-brain.server");
    return d.addManagedDomain(context.supabase as any, context.userId, {
      domain: data.domain,
      projectId: data.projectId ?? null,
      ...(data.isPrimary === undefined ? {} : { isPrimary: data.isPrimary }),
    });
  });

export const checkDomainHealth = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(idInput)
  .handler(async ({ data, context }) => {
    const d = await import("./project-brains/domain-brain.server");
    return d.diagnoseDomain(context.supabase as any, context.userId, data.id);
  });

export const provisionNexoraSubdomain = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(projectInput)
  .handler(async ({ data, context }) => {
    const d = await import("./project-brains/domain-brain.server");
    return d.ensureNexoraSubdomain(context.supabase as any, context.userId, data.projectId);
  });

export const updateDomainBinding = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        projectId: z.string().uuid().nullable().optional(),
        isPrimary: z.boolean().optional(),
        redirectTo: z.string().trim().max(253).nullable().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const d = await import("./project-brains/domain-brain.server");
    return d.updateManagedDomain(context.supabase as any, context.userId, {
      id: data.id,
      ...(data.projectId === undefined ? {} : { projectId: data.projectId }),
      ...(data.isPrimary === undefined ? {} : { isPrimary: data.isPrimary }),
      ...(data.redirectTo === undefined ? {} : { redirectTo: data.redirectTo }),
    });
  });

/** Catálogo completo dos 50 blocos. */
export const getProjectBrainRegistry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const r = await import("./project-brains/registry.server");
    return { phase: r.PROJECT_BRAIN_PHASE, blocks: r.PROJECT_BRAIN_REGISTRY };
  });
