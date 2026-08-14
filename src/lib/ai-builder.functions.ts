import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireVerifiedAuth } from "./verified-auth.middleware";

// Mocks para resolver erros de compilação no ai-builder.tsx
// Estas funções devem ser implementadas com lógica real conforme a evolução do projeto

export const listProjects = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("ai_builder_projects")
      .select("*")
      .eq("user_id", context.userId)
      .order("updated_at", { ascending: false });
    return data ?? [];
  });

export const createProject = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ name: z.string(), category: z.string().optional() }).parse(d))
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
  .inputValidator((d) => z.object({ id: z.string() }).parse(d))
  .middleware([requireVerifiedAuth])
  .handler(async ({ data, context }) => {
    await context.supabase.from("ai_builder_projects").delete().eq("id", data.id).eq("user_id", context.userId);
    return { ok: true };
  });

export const renameProject = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string(), name: z.string() }).parse(d))
  .middleware([requireVerifiedAuth])
  .handler(async ({ data, context }) => {
    await context.supabase.from("ai_builder_projects").update({ name: data.name }).eq("id", data.id);
    return { ok: true };
  });

export const duplicateProject = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string() }).parse(d))
  .middleware([requireVerifiedAuth])
  .handler(async ({ data, context }) => {
     // Lógica de duplicação
     return { id: "new-id" };
  });

export const setProjectArchived = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string(), archived: z.boolean() }).parse(d))
  .middleware([requireVerifiedAuth])
  .handler(async ({ data, context }) => {
    await context.supabase.from("ai_builder_projects").update({ archived: data.archived }).eq("id", data.id);
    return { ok: true };
  });

export const getProject = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: z.string() }).parse(d))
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
  .inputValidator((d) => z.object({ projectId: z.string(), message: z.string() }).parse(d))
  .middleware([requireVerifiedAuth])
  .handler(async ({ data, context }) => {
    // Esta função seria o chatBuilder original do ai-builder.functions.ts
    return { ok: true, message: "Processado" };
  });

export const setActiveVersion = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ projectId: z.string(), versionId: z.string() }).parse(d))
  .middleware([requireVerifiedAuth])
  .handler(async ({ data, context }) => {
    return { ok: true };
  });

export const setProjectCategory = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string(), category: z.string() }).parse(d))
  .middleware([requireVerifiedAuth])
  .handler(async ({ data, context }) => {
    await context.supabase.from("ai_builder_projects").update({ category: data.category }).eq("id", data.id);
    return { ok: true };
  });

export const saveVisualEdit = createServerFn({ method: "POST" }).handler(async () => ({ ok: true }));

// Exportando as funções que faltavam para satisfazer o BuilderPage
export const publishProject = createServerFn({ method: "POST" }).handler(async () => ({ ok: true }));
export const getProjectPublication = createServerFn({ method: "GET" }).handler(async () => ({ ok: true }));
export const unpublishProject = createServerFn({ method: "POST" }).handler(async () => ({ ok: true }));
export const setProjectCover = createServerFn({ method: "POST" }).handler(async () => ({ ok: true }));
export const uploadSiteMedia = createServerFn({ method: "POST" }).handler(async () => ({ ok: true }));
export const generateAndPersistSystem = createServerFn({ method: "POST" }).handler(async () => ({ ok: true }));
export const saveWizardMasterDocument = createServerFn({ method: "POST" }).handler(async () => ({ ok: true }));
export const proposeEdit = createServerFn({ method: "POST" }).handler(async () => ({ ok: true }));
export const confirmEdit = createServerFn({ method: "POST" }).handler(async () => ({ ok: true }));
export const discardEdit = createServerFn({ method: "POST" }).handler(async () => ({ ok: true }));
export const orchestrateEdit = createServerFn({ method: "POST" }).handler(async ({ data, context }) => {
    const { orchestrateEditHandler } = await import("./edit-orchestrator-brain.server");
    return orchestrateEditHandler({ data, context } as any);
});
