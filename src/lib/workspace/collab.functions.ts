import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import { assertCapability, loadWorkspaceContext, logActivity, logAudit, notify } from "./workspace.server";

/** Atividade: feed amigável (o que aconteceu). */
export const workspaceActivity = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; limit?: number }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    const { data: rows } = await supabase
      .from("nx_ws_activity").select("*").eq("workspace_id", ctx.workspaceId)
      .order("created_at", { ascending: false }).limit(Math.min(data.limit ?? 100, 300));
    const ids = [...new Set((rows ?? []).map((r: any) => r.actor_id).filter(Boolean))];
    const names = new Map<string, string | null>();
    if (ids.length) {
      const { data: profiles } = await supabase.from("profiles").select("id, full_name").in("id", ids);
      for (const p of profiles ?? []) names.set(p.id, p.full_name);
    }
    return {
      role: ctx.role,
      items: (rows ?? []).map((r: any) => ({
        id: r.id, at: r.created_at, action: r.action, result: r.result,
        targetType: r.target_type, targetId: r.target_id, targetLabel: r.target_label,
        actorId: r.actor_id, actorName: r.actor_id ? names.get(r.actor_id) ?? null : null,
        metadata: r.metadata,
      })),
    };
  });

/** Auditoria: registro técnico (quem, o quê, quando, resultado). */
export const workspaceAudit = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; category?: string; severity?: string; limit?: number }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "audit.view");
    let q = supabase.from("nx_ws_audit").select("*").eq("workspace_id", ctx.workspaceId);
    if (data.category) q = q.eq("category", data.category);
    if (data.severity) q = q.eq("severity", data.severity);
    const { data: rows, error } = await q
      .order("created_at", { ascending: false }).limit(Math.min(data.limit ?? 200, 500));
    if (error) throw new Error(error.message);
    return { role: ctx.role, items: rows ?? [] };
  });

/** Notificações do usuário dentro do workspace. */
export const workspaceNotifications = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    const { data: rows } = await supabase
      .from("nx_ws_notifications").select("*")
      .eq("workspace_id", ctx.workspaceId).eq("user_id", context.userId)
      .order("created_at", { ascending: false }).limit(100);
    return {
      role: ctx.role,
      items: rows ?? [],
      unread: (rows ?? []).filter((r: any) => !r.read_at).length,
    };
  });

export const markWorkspaceNotifications = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; ids?: string[]; all?: boolean }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    let q = supabase.from("nx_ws_notifications").update({ read_at: new Date().toISOString() })
      .eq("workspace_id", ctx.workspaceId).eq("user_id", context.userId).is("read_at", null);
    if (!data.all && data.ids?.length) q = q.in("id", data.ids);
    const { error } = await q;
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Colaboração: comentários por projeto. */
export const listWorkspaceComments = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; resourceId?: string; status?: "open" | "resolved" }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    let q = supabase.from("nx_ws_comments").select("*").eq("workspace_id", ctx.workspaceId);
    if (data.resourceId) q = q.eq("resource_id", data.resourceId);
    if (data.status) q = q.eq("status", data.status);
    const { data: rows } = await q.order("created_at", { ascending: false }).limit(200);
    const ids = [...new Set((rows ?? []).map((r: any) => r.author_id))];
    const names = new Map<string, string | null>();
    if (ids.length) {
      const { data: profiles } = await supabase.from("profiles").select("id, full_name").in("id", ids);
      for (const p of profiles ?? []) names.set(p.id, p.full_name);
    }
    const { data: projects } = await supabase
      .from("ai_builder_projects").select("id,name").eq("workspace_id", ctx.workspaceId).is("deleted_at", null);
    return {
      role: ctx.role,
      userId: context.userId,
      projects: projects ?? [],
      items: (rows ?? []).map((r: any) => ({ ...r, authorName: names.get(r.author_id) ?? null })),
    };
  });

export const createWorkspaceComment = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; resourceId: string; body: string; resourceType?: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "comment.create");
    const body = data.body.trim();
    if (!body) throw new Error("Escreva um comentário.");
    const { data: row, error } = await supabase.from("nx_ws_comments").insert({
      workspace_id: ctx.workspaceId, resource_type: data.resourceType ?? "project",
      resource_id: data.resourceId, author_id: context.userId, body,
    }).select("*").single();
    if (error) throw new Error(error.message);
    await logActivity({ workspaceId: ctx.workspaceId, actorId: context.userId, action: "comment.created", targetType: "project", targetId: data.resourceId });
    return row;
  });

export const resolveWorkspaceComment = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; id: string; resolved: boolean }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    const { data: row, error } = await supabase.from("nx_ws_comments")
      .update({
        status: data.resolved ? "resolved" : "open",
        resolved_at: data.resolved ? new Date().toISOString() : null,
      })
      .eq("id", data.id).eq("workspace_id", ctx.workspaceId).select("*").maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) throw new Error("Comentário não encontrado.");
    return row;
  });

export const deleteWorkspaceComment = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; id: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    const { error } = await supabase.from("nx_ws_comments").delete()
      .eq("id", data.id).eq("workspace_id", ctx.workspaceId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Compartilhamento: links públicos somente leitura. */
export const listWorkspaceShares = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    const { data: rows } = await supabase
      .from("nx_ws_shares").select("*").eq("workspace_id", ctx.workspaceId)
      .order("created_at", { ascending: false }).limit(200);
    const { data: projects } = await supabase
      .from("ai_builder_projects").select("id,name,preview_token")
      .eq("workspace_id", ctx.workspaceId).is("deleted_at", null);
    return { role: ctx.role, shares: rows ?? [], projects: projects ?? [] };
  });

export const createWorkspaceShare = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; resourceId: string; expiresInDays?: number }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "share.manage");
    const { data: project } = await supabase
      .from("ai_builder_projects").select("id,name,preview_token")
      .eq("id", data.resourceId).eq("workspace_id", ctx.workspaceId).maybeSingle();
    if (!project) throw new Error("Projeto não encontrado neste workspace.");
    const expires = data.expiresInDays
      ? new Date(Date.now() + Math.min(data.expiresInDays, 365) * 86400_000).toISOString()
      : null;
    const { data: row, error } = await supabase.from("nx_ws_shares").insert({
      workspace_id: ctx.workspaceId, resource_type: "project", resource_id: project.id,
      mode: "view", created_by: context.userId, expires_at: expires,
    }).select("*").single();
    if (error) throw new Error(error.message);
    await logAudit({ workspaceId: ctx.workspaceId, actorId: context.userId, category: "sharing", event: "link.created", resourceId: project.id, details: { expires } });
    return { ...row, previewToken: project.preview_token, projectName: project.name };
  });

export const revokeWorkspaceShare = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; id: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "share.manage");
    const { error } = await supabase.from("nx_ws_shares")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", data.id).eq("workspace_id", ctx.workspaceId);
    if (error) throw new Error(error.message);
    await logAudit({ workspaceId: ctx.workspaceId, actorId: context.userId, category: "sharing", event: "link.revoked", resourceId: data.id, severity: "warning" });
    return { ok: true };
  });

/** Aviso interno para todos os membros (usado por automações e avisos de equipe). */
export const broadcastWorkspaceNotice = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; title: string; body?: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "team.manage");
    const { data: members } = await supabase
      .from("nx_ws_members").select("user_id").eq("workspace_id", ctx.workspaceId);
    const targets = new Set<string>([ctx.workspace["owner_id"] as string, ...(members ?? []).map((m: any) => m.user_id)]);
    for (const userId of targets) {
      await notify({ workspaceId: ctx.workspaceId, userId, category: "team", title: data.title, body: data.body ?? undefined });
    }
    return { ok: true, sent: targets.size };
  });
