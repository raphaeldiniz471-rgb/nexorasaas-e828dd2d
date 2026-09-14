import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import { assertCapability, loadWorkspaceContext, logActivity, logAudit } from "./workspace.server";

export type WorkspaceProject = {
  id: string;
  name: string;
  status: string | null;
  category: string | null;
  coverImageUrl: string | null;
  isArchived: boolean;
  isFavorite: boolean;
  tags: string[];
  folderId: string | null;
  assigneeId: string | null;
  deletedAt: string | null;
  publishedAt: string | null;
  updatedAt: string;
  createdAt: string;
};

function map(row: any): WorkspaceProject {
  return {
    id: row.id, name: row.name, status: row.status ?? null, category: row.category ?? null,
    coverImageUrl: row.cover_image_url ?? null, isArchived: !!row.is_archived,
    isFavorite: !!row.is_favorite, tags: row.tags ?? [], folderId: row.folder_id ?? null,
    assigneeId: row.assignee_id ?? null, deletedAt: row.deleted_at ?? null,
    publishedAt: row.published_at ?? null, updatedAt: row.updated_at, createdAt: row.created_at,
  };
}

const SELECT =
  "id,name,status,category,cover_image_url,is_archived,is_favorite,tags,folder_id,assignee_id,deleted_at,published_at,updated_at,created_at";

export const listWorkspaceProjects = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: {
    workspaceId: string; scope?: "active" | "archived" | "favorites" | "trash";
    term?: string; folderId?: string | null; tag?: string;
  }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "project.view");
    let q = supabase.from("ai_builder_projects").select(SELECT).eq("workspace_id", ctx.workspaceId);
    const scope = data.scope ?? "active";
    if (scope === "trash") q = q.not("deleted_at", "is", null);
    else {
      q = q.is("deleted_at", null);
      if (scope === "archived") q = q.eq("is_archived", true);
      else q = q.eq("is_archived", false);
      if (scope === "favorites") q = q.eq("is_favorite", true);
    }
    if (data.term?.trim()) q = q.ilike("name", `%${data.term.trim()}%`);
    if (data.folderId) q = q.eq("folder_id", data.folderId);
    if (data.tag) q = q.contains("tags", [data.tag]);
    const { data: rows, error } = await q.order("updated_at", { ascending: false }).limit(200);
    if (error) throw new Error(error.message);
    const { data: folders } = await supabase
      .from("nx_ws_folders").select("id,name").eq("workspace_id", ctx.workspaceId).order("name");
    const tags = new Set<string>();
    for (const r of rows ?? []) for (const t of r.tags ?? []) tags.add(t);
    return { role: ctx.role, projects: (rows ?? []).map(map), folders: folders ?? [], tags: [...tags].sort() };
  });

export const updateWorkspaceProject = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: {
    workspaceId: string; projectId: string; name?: string; isFavorite?: boolean;
    isArchived?: boolean; tags?: string[]; folderId?: string | null; assigneeId?: string | null;
  }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "project.update");
    const patch: Record<string, unknown> = {};
    if (data.name !== undefined) {
      const name = data.name.trim();
      if (!name) throw new Error("O projeto precisa de um nome.");
      patch["name"] = name;
    }
    if (data.isFavorite !== undefined) patch["is_favorite"] = data.isFavorite;
    if (data.isArchived !== undefined) patch["is_archived"] = data.isArchived;
    if (data.tags !== undefined) patch["tags"] = data.tags.map((t) => t.trim()).filter(Boolean).slice(0, 12);
    if (data.folderId !== undefined) patch["folder_id"] = data.folderId;
    if (data.assigneeId !== undefined) patch["assignee_id"] = data.assigneeId;
    const { data: row, error } = await supabase
      .from("ai_builder_projects").update(patch)
      .eq("id", data.projectId).eq("workspace_id", ctx.workspaceId)
      .select(SELECT).maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) throw new Error("Projeto não encontrado neste workspace.");
    await logActivity({
      workspaceId: ctx.workspaceId, actorId: context.userId,
      action: data.isArchived === true ? "project.archived" : data.isArchived === false ? "project.restored" : "project.updated",
      targetType: "project", targetId: data.projectId, targetLabel: row.name,
    });
    return map(row);
  });

export const trashWorkspaceProject = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; projectId: string; restore?: boolean }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "project.delete");
    const { data: row, error } = await supabase
      .from("ai_builder_projects")
      .update({ deleted_at: data.restore ? null : new Date().toISOString() })
      .eq("id", data.projectId).eq("workspace_id", ctx.workspaceId)
      .select("id,name").maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) throw new Error("Projeto não encontrado neste workspace.");
    await logActivity({ workspaceId: ctx.workspaceId, actorId: context.userId, action: data.restore ? "project.restored" : "project.trashed", targetType: "project", targetId: row.id, targetLabel: row.name });
    await logAudit({ workspaceId: ctx.workspaceId, actorId: context.userId, category: "project", event: data.restore ? "restored" : "trashed", resourceId: row.id, severity: "warning" });
    return { ok: true };
  });

export const purgeWorkspaceProject = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; projectId: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "project.delete");
    const { data: row } = await supabase
      .from("ai_builder_projects").select("id,name,deleted_at")
      .eq("id", data.projectId).eq("workspace_id", ctx.workspaceId).maybeSingle();
    if (!row) throw new Error("Projeto não encontrado neste workspace.");
    if (!row.deleted_at) throw new Error("Mova o projeto para a lixeira antes de excluir definitivamente.");
    const { error } = await supabase.from("ai_builder_projects").delete().eq("id", data.projectId);
    if (error) throw new Error(error.message);
    await logAudit({ workspaceId: ctx.workspaceId, actorId: context.userId, category: "project", event: "deleted.permanently", resourceId: row.id, severity: "critical", details: { name: row.name } });
    return { ok: true };
  });

export const moveProjectToWorkspace = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; projectId: string; targetWorkspaceId: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const from = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    const to = await loadWorkspaceContext({ supabase, workspaceId: data.targetWorkspaceId, userId: context.userId });
    assertCapability(from, "project.update");
    assertCapability(to, "project.create");
    const { error } = await supabase
      .from("ai_builder_projects").update({ workspace_id: to.workspaceId, folder_id: null })
      .eq("id", data.projectId).eq("workspace_id", from.workspaceId);
    if (error) throw new Error(error.message);
    await logAudit({ workspaceId: from.workspaceId, actorId: context.userId, category: "project", event: "moved", resourceId: data.projectId, details: { to: to.workspaceId } });
    return { ok: true };
  });

export const createWorkspaceFolder = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; name: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "project.update");
    const name = data.name.trim();
    if (!name) throw new Error("Informe o nome da pasta.");
    const { data: row, error } = await supabase
      .from("nx_ws_folders").insert({ workspace_id: ctx.workspaceId, name }).select("id,name").single();
    if (error) throw new Error(error.message);
    return row;
  });

export const deleteWorkspaceFolder = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; folderId: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "project.update");
    const { error } = await supabase.from("nx_ws_folders").delete()
      .eq("id", data.folderId).eq("workspace_id", ctx.workspaceId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
