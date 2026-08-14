import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireVerifiedAuth } from "./verified-auth.middleware";

// Schema para entrada de função
const ProjectIdSchema = z.object({ id: z.string() });
const ProjectCreateSchema = z.object({ name: z.string(), category: z.string().optional() });
const ProjectRenameSchema = z.object({ id: z.string(), name: z.string() });
const ProjectArchiveSchema = z.object({ id: z.string(), archived: z.boolean() });
const ChatBuilderSchema = z.object({ projectId: z.string(), message: z.string() });
const ProjectCategorySchema = z.object({ id: z.string(), category: z.string() });
const SetVersionSchema = z.object({ projectId: z.string(), versionId: z.string() });

export const listProjects = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ includeArchived: z.boolean().optional() }).parse(d))
  .middleware([requireVerifiedAuth])
  .handler(async ({ data, context }) => {
    let query = context.supabase
      .from("ai_builder_projects")
      .select("*")
      .eq("user_id", context.userId);
    
    if (data?.includeArchived === false) {
      query = query.eq("is_archived", false);
    }
    
    const { data: projects } = await query.order("updated_at", { ascending: false });
    return projects ?? [];
  });

export const createProject = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => ProjectCreateSchema.parse(d))
  .middleware([requireVerifiedAuth])
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("ai_builder_projects")
      .insert({
        name: data.name,
        category: data.category,
        user_id: context.userId,
      })
      .select("id, name, category")
      .single();
    if (error) throw error;
    return row;
  });

export const deleteProject = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => ProjectIdSchema.parse(d))
  .middleware([requireVerifiedAuth])
  .handler(async ({ data, context }) => {
    await context.supabase.from("ai_builder_projects").delete().eq("id", data.id).eq("user_id", context.userId);
    return { ok: true };
  });

export const renameProject = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => ProjectRenameSchema.parse(d))
  .middleware([requireVerifiedAuth])
  .handler(async ({ data, context }) => {
    await context.supabase.from("ai_builder_projects").update({ name: data.name }).eq("id", data.id);
    return { ok: true };
  });

export const duplicateProject = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => ProjectIdSchema.parse(d))
  .middleware([requireVerifiedAuth])
  .handler(async ({ data, context }) => {
     return { id: "new-id" };
  });

export const setProjectArchived = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => ProjectArchiveSchema.parse(d))
  .middleware([requireVerifiedAuth])
  .handler(async ({ data, context }) => {
    await context.supabase.from("ai_builder_projects").update({ is_archived: data.archived }).eq("id", data.id);
    return { ok: true };
  });

export const getProject = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => ProjectIdSchema.parse(d))
  .middleware([requireVerifiedAuth])
  .handler(async ({ data, context }) => {
    const { data: project } = await context.supabase
      .from("ai_builder_projects")
      .select("*")
      .eq("id", data.id)
      .single();
    
    const { data: versions } = await context.supabase
      .from("ai_builder_versions")
      .select("*")
      .eq("project_id", data.id)
      .order("created_at", { ascending: false });

    const { data: spec } = await context.supabase
      .from("system_specs")
      .select("*")
      .eq("project_id", data.id)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();

    return {
      project,
      versions: versions ?? [],
      current: versions?.[0] ?? null,
      systemSpec: spec
    };
  });

export const chatBuilder = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => ChatBuilderSchema.parse(d))
  .middleware([requireVerifiedAuth])
  .handler(async ({ data, context }) => {
    return { ok: true, message: "Processado" };
  });

export const setActiveVersion = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => SetVersionSchema.parse(d))
  .middleware([requireVerifiedAuth])
  .handler(async ({ data, context }) => {
    return { ok: true };
  });

export const setProjectCategory = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => ProjectCategorySchema.parse(d))
  .middleware([requireVerifiedAuth])
  .handler(async ({ data, context }) => {
    await context.supabase.from("ai_builder_projects").update({ category: data.category }).eq("id", data.id);
    return { ok: true };
  });

export const saveVisualEdit = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ projectId: z.string(), html: z.string() }).parse(d))
  .handler(async () => ({ ok: true }));

export const publishProject = createServerFn({ method: "POST" }).handler(async () => ({ ok: true }));
export const getProjectPublication = createServerFn({ method: "GET" }).handler(async () => ({ ok: true }));
export const unpublishProject = createServerFn({ method: "POST" }).handler(async () => ({ ok: true }));
export const setProjectCover = createServerFn({ method: "POST" }).handler(async () => ({ ok: true }));
export const uploadSiteMedia = createServerFn({ method: "POST" }).handler(async () => ({ ok: true }));

export const generateAndPersistSystem = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ projectId: z.string(), prompt: z.string(), category: z.string() }).parse(d))
  .handler(async () => ({ ok: true }));

export const saveWizardMasterDocument = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ projectId: z.string(), answers: z.record(z.unknown()), sourcePrompt: z.string() }).parse(d))
  .handler(async () => ({ ok: true }));

export const proposeEdit = createServerFn({ method: "POST" }).handler(async () => ({ ok: true }));
export const confirmEdit = createServerFn({ method: "POST" }).handler(async () => ({ ok: true }));
export const discardEdit = createServerFn({ method: "POST" }).handler(async () => ({ ok: true }));

export const orchestrateEdit = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ projectId: z.string(), prompt: z.string(), currentPageId: z.string().nullable().optional(), selectedComponentId: z.string().nullable().optional(), context: z.record(z.unknown()).optional() }).parse(d))
  .middleware([requireVerifiedAuth])
  .handler(async ({ data, context }) => {
    const { orchestrateEditHandler } = await import("./edit-orchestrator-brain.server");
    return orchestrateEditHandler({ data, context } as any);
});
