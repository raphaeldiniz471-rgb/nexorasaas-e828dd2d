import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import { assertCapability, loadWorkspaceContext, logActivity, logAudit, notify } from "./workspace.server";
import { ASSIGNABLE_ROLES, type WorkspaceRole } from "./permissions";

export type TeamMember = {
  id: string | null;
  userId: string;
  email: string | null;
  name: string | null;
  role: WorkspaceRole;
  isOwner: boolean;
  isGuest: boolean;
  groupName: string | null;
  lastSeenAt: string | null;
  createdAt: string | null;
};

export const listWorkspaceTeam = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "team.view");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: rows } = await supabase
      .from("nx_ws_members")
      .select("id,user_id,role,is_guest,group_name,last_seen_at,created_at")
      .eq("workspace_id", ctx.workspaceId).order("created_at");
    const ownerId = ctx.workspace["owner_id"] as string;
    const ids = [ownerId, ...(rows ?? []).map((r: any) => r.user_id).filter((id: string) => id !== ownerId)];

    const profiles = await supabase.from("profiles").select("id, full_name, last_seen_at").in("id", ids);
    const nameOf = new Map((profiles.data ?? []).map((p: any) => [p.id, p.full_name as string | null]));
    const seenOf = new Map((profiles.data ?? []).map((p: any) => [p.id, p.last_seen_at as string | null]));

    const emails = new Map<string, string | null>();
    for (const id of ids) {
      try {
        const { data: u } = await supabaseAdmin.auth.admin.getUserById(id);
        emails.set(id, u?.user?.email ?? null);
      } catch { emails.set(id, null); }
    }

    const members: TeamMember[] = [
      {
        id: null, userId: ownerId, email: emails.get(ownerId) ?? null, name: nameOf.get(ownerId) ?? null,
        role: "owner", isOwner: true, isGuest: false, groupName: null,
        lastSeenAt: seenOf.get(ownerId) ?? null, createdAt: ctx.workspace["created_at"] as string,
      },
      ...(rows ?? []).filter((r: any) => r.user_id !== ownerId).map((r: any) => ({
        id: r.id, userId: r.user_id, email: emails.get(r.user_id) ?? null,
        name: nameOf.get(r.user_id) ?? null, role: r.role as WorkspaceRole, isOwner: false,
        isGuest: !!r.is_guest, groupName: r.group_name ?? null,
        lastSeenAt: r.last_seen_at ?? seenOf.get(r.user_id) ?? null, createdAt: r.created_at,
      })),
    ];

    let invites: any[] = [];
    if (ctx.role === "owner" || ctx.role === "admin") {
      const { data: inv } = await supabase
        .from("nx_ws_invites").select("id,email,role,status,expires_at,created_at")
        .eq("workspace_id", ctx.workspaceId).neq("status", "accepted")
        .order("created_at", { ascending: false });
      invites = inv ?? [];
    }
    return { role: ctx.role, members, invites };
  });

export const inviteWorkspaceMember = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; email: string; role: WorkspaceRole }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "team.manage");
    const email = data.email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("Informe um e-mail válido.");
    if (!ASSIGNABLE_ROLES.includes(data.role)) throw new Error("Função inválida para convite.");

    const { data: existing } = await supabase
      .from("nx_ws_invites").select("id,status")
      .eq("workspace_id", ctx.workspaceId).eq("email", email).eq("status", "pending").maybeSingle();
    if (existing) throw new Error("Já existe um convite pendente para este e-mail.");

    const { data: row, error } = await supabase
      .from("nx_ws_invites")
      .insert({ workspace_id: ctx.workspaceId, email, role: data.role, invited_by: context.userId })
      .select("id,email,role,status,token,expires_at,created_at").single();
    if (error) throw new Error(error.message);
    await logActivity({ workspaceId: ctx.workspaceId, actorId: context.userId, action: "team.invited", targetType: "invite", targetId: row.id, targetLabel: email });
    await logAudit({ workspaceId: ctx.workspaceId, actorId: context.userId, category: "members", event: "invite.created", resourceId: row.id, details: { email, role: data.role } });
    return row;
  });

export const resendWorkspaceInvite = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; inviteId: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "team.manage");
    const { data: row, error } = await supabase
      .from("nx_ws_invites")
      .update({
        status: "pending",
        expires_at: new Date(Date.now() + 7 * 86400_000).toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.inviteId).eq("workspace_id", ctx.workspaceId)
      .select("id,email,role,status,token,expires_at").maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) throw new Error("Convite não encontrado.");
    await logAudit({ workspaceId: ctx.workspaceId, actorId: context.userId, category: "members", event: "invite.resent", resourceId: row.id });
    return row;
  });

export const cancelWorkspaceInvite = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; inviteId: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "team.manage");
    const { error } = await supabase
      .from("nx_ws_invites").update({ status: "cancelled", updated_at: new Date().toISOString() })
      .eq("id", data.inviteId).eq("workspace_id", ctx.workspaceId);
    if (error) throw new Error(error.message);
    await logAudit({ workspaceId: ctx.workspaceId, actorId: context.userId, category: "members", event: "invite.cancelled", resourceId: data.inviteId });
    return { ok: true };
  });

export const changeWorkspaceMemberRole = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; memberId: string; role: WorkspaceRole }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "team.manage");
    if (!ASSIGNABLE_ROLES.includes(data.role)) throw new Error("Função inválida.");
    const { data: row, error } = await supabase
      .from("nx_ws_members").update({ role: data.role })
      .eq("id", data.memberId).eq("workspace_id", ctx.workspaceId)
      .select("id,user_id,role").maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) throw new Error("Membro não encontrado.");
    await logAudit({ workspaceId: ctx.workspaceId, actorId: context.userId, category: "members", event: "role.changed", resourceId: row.user_id, details: { role: data.role }, severity: "warning" });
    await notify({ workspaceId: ctx.workspaceId, userId: row.user_id, category: "security", title: "Sua função no workspace mudou", body: `Nova função: ${data.role}` });
    return row;
  });

export const removeWorkspaceMember = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { workspaceId: string; memberId: string }) => d)
  .handler(async ({ data, context }) => {
    const supabase = context.supabase as any;
    const ctx = await loadWorkspaceContext({ supabase, workspaceId: data.workspaceId, userId: context.userId });
    assertCapability(ctx, "team.manage");
    const { data: row } = await supabase
      .from("nx_ws_members").select("user_id").eq("id", data.memberId).eq("workspace_id", ctx.workspaceId).maybeSingle();
    if (!row) throw new Error("Membro não encontrado.");
    const { error } = await supabase.from("nx_ws_members").delete()
      .eq("id", data.memberId).eq("workspace_id", ctx.workspaceId);
    if (error) throw new Error(error.message);
    await logActivity({ workspaceId: ctx.workspaceId, actorId: context.userId, action: "team.member_removed", targetType: "member", targetId: row.user_id });
    await logAudit({ workspaceId: ctx.workspaceId, actorId: context.userId, category: "members", event: "member.removed", resourceId: row.user_id, severity: "warning" });
    return { ok: true };
  });

/** Aceite de convite pelo próprio usuário (e-mail precisa coincidir). */
export const acceptWorkspaceInvite = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { token: string }) => d)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const email = (context.claims as { email?: string } | undefined)?.email?.toLowerCase();
    if (!email) throw new Error("Não foi possível confirmar seu e-mail.");
    const { data: invite } = await supabaseAdmin
      .from("nx_ws_invites").select("*").eq("token", data.token).maybeSingle();
    if (!invite) throw new Error("Convite inválido.");
    if (invite.status !== "pending") throw new Error("Este convite não está mais disponível.");
    if (new Date(invite.expires_at).getTime() < Date.now()) {
      await supabaseAdmin.from("nx_ws_invites").update({ status: "expired" }).eq("id", invite.id);
      throw new Error("Este convite expirou. Peça um novo convite.");
    }
    if (String(invite.email).toLowerCase() !== email) {
      throw new Error("Este convite foi enviado para outro e-mail.");
    }
    await supabaseAdmin.from("nx_ws_members").upsert(
      { workspace_id: invite.workspace_id, user_id: context.userId, role: invite.role },
      { onConflict: "workspace_id,user_id" },
    );
    await supabaseAdmin.from("nx_ws_invites")
      .update({ status: "accepted", updated_at: new Date().toISOString() }).eq("id", invite.id);
    await logActivity({ workspaceId: invite.workspace_id, actorId: context.userId, action: "team.joined", targetType: "member", targetId: context.userId, targetLabel: email });
    await logAudit({ workspaceId: invite.workspace_id, actorId: context.userId, category: "members", event: "invite.accepted", resourceId: invite.id });
    return { workspaceId: invite.workspace_id as string };
  });
