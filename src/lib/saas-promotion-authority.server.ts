/**
 * C6.5 — Promotion Authority.
 *
 * Somente `owner`/`admin` do tenant podem promover ou reverter releases.
 * Toda decisão fica registrada em `release_approval_logs`; rollback exige motivo.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export type ApprovalAction = "promote_staging" | "promote_production" | "rollback" | "denied";

export type ApproverCheck = { ok: boolean; role: string | null; detail: string };

/** Resolve o papel do ator dentro do tenant (owner da org ou membro owner/admin). */
export async function resolveApprover(args: {
  supabase: SupabaseClient;
  tenantId: string;
  actorId: string | null | undefined;
}): Promise<ApproverCheck> {
  if (!args.actorId) return { ok: false, role: null, detail: "PROMOTION_REQUIRES_AUTHENTICATED_ACTOR" };

  const { data: org } = await args.supabase
    .from("organizations")
    .select("owner_id")
    .eq("id", args.tenantId)
    .maybeSingle();
  if ((org as { owner_id?: string } | null)?.owner_id === args.actorId) {
    return { ok: true, role: "owner", detail: "owner do tenant" };
  }

  const { data: member } = await args.supabase
    .from("organization_members")
    .select("role")
    .eq("organization_id", args.tenantId)
    .eq("user_id", args.actorId)
    .maybeSingle();
  const role = (member as { role?: string } | null)?.role ?? null;
  if (role === "owner" || role === "admin") return { ok: true, role, detail: `membro ${role}` };
  return { ok: false, role, detail: "PROMOTION_FORBIDDEN: apenas owner/admin" };
}

export async function logApproval(args: {
  supabase: SupabaseClient;
  projectId: string;
  tenantId: string;
  releaseId?: string | null;
  approverId: string | null;
  approverRole?: string | null;
  action: ApprovalAction;
  reason?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await args.supabase.from("release_approval_logs").insert({
    project_id: args.projectId,
    tenant_id: args.tenantId,
    release_id: args.releaseId ?? null,
    approver_id: args.approverId,
    approver_role: args.approverRole ?? null,
    action: args.action,
    reason: args.reason ?? null,
    metadata: (args.metadata ?? {}) as never,
  } as never);
}

/** Guard único: valida autoridade e registra a tentativa (aprovada ou negada). */
export async function requireApproval(args: {
  supabase: SupabaseClient;
  projectId: string;
  tenantId: string;
  releaseId?: string | null;
  actorId: string | null | undefined;
  action: ApprovalAction;
  reason?: string | null;
}): Promise<ApproverCheck> {
  const check = await resolveApprover(args);
  if (args.action === "rollback" && !(args.reason ?? "").trim()) {
    await logApproval({ ...args, approverId: args.actorId ?? null, approverRole: check.role, action: "denied", reason: "ROLLBACK_REASON_REQUIRED" });
    return { ok: false, role: check.role, detail: "ROLLBACK_REASON_REQUIRED" };
  }
  await logApproval({
    ...args,
    approverId: args.actorId ?? null,
    approverRole: check.role,
    action: check.ok ? args.action : "denied",
    reason: check.ok ? args.reason ?? null : check.detail,
  });
  return check;
}

export async function listApprovals(args: {
  supabase: SupabaseClient;
  projectId: string;
  limit?: number;
}) {
  const { data } = await args.supabase
    .from("release_approval_logs")
    .select("id, release_id, approver_id, approver_role, action, reason, created_at")
    .eq("project_id", args.projectId)
    .order("created_at", { ascending: false })
    .limit(args.limit ?? 50);
  return data ?? [];
}
