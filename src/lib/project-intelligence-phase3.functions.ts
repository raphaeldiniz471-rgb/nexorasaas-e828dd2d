/**
 * NEXORA — CRIADOR DE PROJETOS FASE 3: superfície RPC dos blocos 51-75.
 * Módulo fino: apenas server functions (a lógica vive nos *.server.ts).
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const projectInput = (d: unknown) => z.object({ projectId: z.string().uuid() }).parse(d);

/** 51/52 — monitoramento + health score. */
export const monitorProjectHealth = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(projectInput)
  .handler(async ({ data, context }) => {
    const m = await import("./project-brains/monitoring-brain.server");
    const db = context.supabase as any;
    const report = await m.monitorProject(db, data.projectId, context.userId);
    return { report, health: await m.computeHealthScore(db, data.projectId, context.userId) };
  });

/** 53 — alertas. */
export const listProjectAlerts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ status: z.enum(["open", "acknowledged", "resolved"]).optional() }).parse(d ?? {}))
  .handler(async ({ data, context }) => {
    const { listAlerts } = await import("./project-brains/monitoring-brain.server");
    return listAlerts(context.supabase as any, context.userId, data.status);
  });

export const updateProjectAlert = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), status: z.enum(["open", "acknowledged", "resolved"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const { updateAlertStatus } = await import("./project-brains/monitoring-brain.server");
    return updateAlertStatus(context.supabase as any, context.userId, data.id, data.status);
  });

/** 54 — auto-healing. */
export const autoHealProject = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(projectInput)
  .handler(async ({ data, context }) => {
    const { autoHeal } = await import("./project-brains/monitoring-brain.server");
    return autoHeal(context.supabase as any, data.projectId, context.userId);
  });

/** 55-60 — conhecimento do projeto. */
export const projectKnowledge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId: z.string().uuid(), refreshDocs: z.boolean().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const k = await import("./project-brains/knowledge-brain.server");
    const db = context.supabase as any;
    if (data.refreshDocs) await k.generateDocumentation(db, data.projectId, context.userId);
    const [docs, decisions, code, schema, deps] = await Promise.all([
      k.readDocumentation(db, data.projectId),
      k.listDecisions(db, data.projectId),
      k.analyzeGeneratedCode(db, data.projectId),
      k.mapSchemaFlow(db, data.projectId),
      k.analyzeDependencies(db, data.projectId),
    ]);
    return { docs, decisions, code, schema, dependencies: deps };
  });

export const searchInProject = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId: z.string().uuid(), query: z.string().trim().min(2).max(200) }).parse(d))
  .handler(async ({ data, context }) => {
    const { searchProject } = await import("./project-brains/knowledge-brain.server");
    return searchProject(context.supabase as any, data.projectId, data.query);
  });

export const logProjectDecision = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      projectId: z.string().uuid(),
      scope: z.string().trim().min(1).max(80),
      decision: z.string().trim().min(1).max(2000),
      rationale: z.string().trim().min(1).max(4000),
      alternatives: z.array(z.string().max(500)).optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { logDecision } = await import("./project-brains/knowledge-brain.server");
    return logDecision(context.supabase as any, context.userId, { ...data, decidedBy: "user" });
  });

/** 61-63, 69 — ecossistema. */
export const projectEcosystem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(projectInput)
  .handler(async ({ data, context }) => {
    const e = await import("./project-brains/ecosystem-brain.server");
    const db = context.supabase as any;
    const [exports_, webhooks, automations, integrations] = await Promise.all([
      e.describeExportTargets(db, data.projectId),
      e.listWebhooks(db, context.userId),
      e.listAutomations(db, context.userId),
      e.integrationOverview(db, context.userId, data.projectId),
    ]);
    return { exports: exports_, webhooks, automations, integrations };
  });

export const exportProject = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(projectInput)
  .handler(async ({ data, context }) => {
    const { exportProjectArtifact } = await import("./project-brains/ecosystem-brain.server");
    return exportProjectArtifact(context.supabase as any, data.projectId);
  });

export const saveProjectWebhook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      projectId: z.string().uuid().nullable().optional(),
      url: z.string().url().max(500),
      events: z.array(z.string().max(80)).min(1).max(20),
      secret: z.string().max(200).optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { createWebhook } = await import("./project-brains/ecosystem-brain.server");
    return createWebhook(context.supabase as any, context.userId, data as any);
  });

export const saveProjectAutomation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      projectId: z.string().uuid().nullable().optional(),
      name: z.string().trim().min(1).max(120),
      trigger: z.string().max(60),
      conditions: z.record(z.string(), z.any()).optional(),
      actions: z.array(z.record(z.string(), z.any())).min(1).max(10),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { createAutomation } = await import("./project-brains/ecosystem-brain.server");
    return createAutomation(context.supabase as any, context.userId, data as any);
  });

/** 64-68 — colaboração, permissões, auditoria e timeline. */
export const projectCollaboration = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(projectInput)
  .handler(async ({ data, context }) => {
    const c = await import("./project-brains/collaboration-brain.server");
    const db = context.supabase as any;
    const [comments, access, teams, timeline, audits] = await Promise.all([
      c.listComments(db, data.projectId),
      c.listProjectAccess(db, data.projectId),
      c.listTeams(db, context.userId),
      c.buildActivityTimeline(db, data.projectId),
      c.listAuditLogs(db, context.userId, 50),
    ]);
    return { comments, access, teams, timeline, audits };
  });

export const commentOnProject = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      projectId: z.string().uuid(),
      body: z.string().trim().min(1).max(4000),
      target: z.string().max(200).optional(),
      parentId: z.string().uuid().nullable().optional(),
      mentions: z.array(z.string().uuid()).max(20).optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { addComment } = await import("./project-brains/collaboration-brain.server");
    return addComment(context.supabase as any, context.userId, data);
  });

export const setProjectAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      projectId: z.string().uuid(),
      memberId: z.string().uuid(),
      role: z.enum(["owner", "admin", "developer", "designer", "editor", "viewer"]),
      revoke: z.boolean().optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const c = await import("./project-brains/collaboration-brain.server");
    const db = context.supabase as any;
    return data.revoke
      ? c.revokeProjectAccess(db, context.userId, data.projectId, data.memberId)
      : c.grantProjectAccess(db, context.userId, { projectId: data.projectId, memberId: data.memberId, role: data.role });
  });

/** 70-74 — economia, abuso e analytics. */
export const projectEconomics = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId: z.string().uuid(), days: z.number().int().min(1).max(180).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const e = await import("./project-brains/economics-brain.server");
    const db = context.supabase as any;
    const [costs, credits, billing, abuse, analytics] = await Promise.all([
      e.measureCosts(db, context.userId, data.days ?? 30),
      e.creditStatus(db, context.userId),
      e.billingOverview(db, context.userId),
      e.detectAbuse(db, context.userId),
      e.projectAnalytics(db, context.userId, data.projectId, data.days ?? 30),
    ]);
    return { costs, credits, billing, abuse, analytics };
  });

/** 75 — arquitetura de IA externa / MCP / API pública. */
export const externalApiArchitecture = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { externalArchitectureStatus } = await import("./project-brains/external-api-brain.server");
    return externalArchitectureStatus(context.supabase as any, context.userId);
  });

/** INTEGRAÇÃO FINAL — ciclo completo do Main Brain. */
export const runProjectMainBrainCycle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId: z.string().uuid(), prompt: z.string().trim().max(4000).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { runMainBrainCycle } = await import("./project-brains/main-brain.server");
    const run = await runMainBrainCycle(context.supabase as any, data.projectId, context.userId, data.prompt);
    return JSON.parse(JSON.stringify(run)) as Record<string, any>;
  });

export const projectControlCenterData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(projectInput)
  .handler(async ({ data, context }) => {
    const { projectControlCenter } = await import("./project-brains/main-brain.server");
    return projectControlCenter(context.supabase as any, data.projectId, context.userId);
  });
