/**
 * NEXORA — CRIADOR DE PROJETOS FASE 1: superfície RPC dos 25 blocos.
 * Módulo fino: apenas server functions (a lógica vive nos *.server.ts).
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const projectInput = (d: unknown) => z.object({ projectId: z.string().uuid() }).parse(d);

export const getProjectOverview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(projectInput)
  .handler(async ({ data, context }) => {
    const { buildProjectOverview } = await import("./project-brains/project-brain.server");
    return buildProjectOverview(context.supabase as any, data.projectId);
  });

export const getProjectBrain = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(projectInput)
  .handler(async ({ data, context }) => {
    const { buildProjectBrain } = await import("./project-brains/project-brain.server");
    return buildProjectBrain(context.supabase as any, data.projectId);
  });

export const analyzeProjectBrains = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(projectInput)
  .handler(async ({ data, context }) => {
    const db = context.supabase as any;
    const d = await import("./project-brains/domain-brains.server");
    const [design, ux, component, frontend, backend, database, auth, api, integration] = await Promise.all([
      d.analyzeDesign(db, data.projectId),
      d.analyzeUx(db, data.projectId),
      d.analyzeComponents(db, data.projectId),
      d.analyzeFrontend(db, data.projectId),
      d.analyzeBackend(db, data.projectId),
      d.analyzeDatabase(db, data.projectId),
      d.analyzeAuth(db, data.projectId),
      d.analyzeApi(db, data.projectId),
      d.analyzeIntegrations(db, data.projectId),
    ]);
    return { design, ux, component, frontend, backend, database, auth, api, integration };
  });

export const getArchitectureMap = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(projectInput)
  .handler(async ({ data, context }) => {
    const { buildArchitectureMap } = await import("./project-brains/architecture-brain.server");
    return buildArchitectureMap(context.supabase as any, data.projectId);
  });

export const planProjectChange = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ projectId: z.string().uuid(), request: z.string().trim().min(3).max(4000) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const db = context.supabase as any;
    const a = await import("./project-brains/architecture-brain.server");
    const r = await import("./project-brains/requirements-brain.server");
    const [plan, impact] = await Promise.all([
      a.planArchitecturalChange(db, data.projectId, data.request),
      a.analyzeChangeImpact(db, data.projectId, { request: data.request }),
    ]);
    return { requirement: r.structureRequirement(data.request), plan, impact };
  });

export const createRequirementWithTasks = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ projectId: z.string().uuid(), prompt: z.string().trim().min(3).max(4000) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const db = context.supabase as any;
    const r = await import("./project-brains/requirements-brain.server");
    const t = await import("./project-brains/task-system.server");
    const { requirement, analysis } = await r.persistRequirement(db, context.userId, {
      projectId: data.projectId,
      prompt: data.prompt,
    });
    const tasks = await t.createTasksFromRequirement(db, context.userId, {
      projectId: data.projectId,
      requirementId: (requirement as any).id,
      title: analysis.data.title,
      layers: r.inferLayers(data.prompt),
      risk: analysis.data.risks.length ? "high" : "low",
      acceptanceCriteria: analysis.data.acceptanceCriteria,
    });
    return { requirement, analysis, tasks };
  });

export const getTaskGraph = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(projectInput)
  .handler(async ({ data, context }) => {
    const t = await import("./project-brains/task-system.server");
    const a = await import("./project-brains/agent-brain.server");
    const db = context.supabase as any;
    return { graph: await t.buildDependencyGraph(db, data.projectId), execution: await a.planAgentExecution(db, data.projectId) };
  });

export const moveTaskState = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        projectId: z.string().uuid(),
        taskId: z.string().uuid(),
        to: z.enum(["planning", "building", "testing", "completed", "blocked", "failed"]),
        result: z.record(z.string(), z.unknown()).optional(),
        error: z.string().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { transitionTask } = await import("./project-brains/task-system.server");
    return transitionTask(context.supabase as any, data);
  });

export const saveProjectMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        projectId: z.string().uuid(),
        category: z.enum(["decision", "design", "business", "feature", "integration", "user_preference", "problem", "solution"]),
        content: z.string().trim().min(1).max(4000),
        metadata: z.record(z.string(), z.unknown()).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { rememberProjectFact } = await import("./project-brains/project-brain.server");
    return rememberProjectFact(context.supabase as any, context.userId, data);
  });

export const listProjectMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ projectId: z.string().uuid(), category: z.string().optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { recallProjectMemory } = await import("./project-brains/project-brain.server");
    return recallProjectMemory(context.supabase as any, data.projectId, data.category);
  });

export const resolveComponentDecision = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ projectId: z.string().uuid(), type: z.string().trim().min(1).max(120) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { resolveComponentReuse } = await import("./project-brains/domain-brains.server");
    return resolveComponentReuse(context.supabase as any, data.projectId, data.type);
  });
