/**
 * Autoridade de contexto do Workspace (server-side).
 * Nenhuma operação de Workspace pode rodar sem membership validada aqui.
 */
import { can, type WorkspaceCapability, type WorkspaceRole } from "./permissions";

export class WorkspaceAccessError extends Error {
  readonly code: "NOT_A_MEMBER" | "FORBIDDEN";
  constructor(code: "NOT_A_MEMBER" | "FORBIDDEN", message: string) {
    super(message);
    this.code = code;
  }
}

export type WorkspaceContext = {
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
  workspace: Record<string, unknown>;
};

/** Valida membership real (RLS + ownership) e devolve o contexto do ator. */
export async function loadWorkspaceContext(args: {
  supabase: any;
  workspaceId: string;
  userId: string;
}): Promise<WorkspaceContext> {
  const { supabase, workspaceId, userId } = args;
  if (!workspaceId) throw new WorkspaceAccessError("NOT_A_MEMBER", "Workspace não informado.");
  const { data: ws } = await supabase
    .from("nx_workspaces")
    .select("*")
    .eq("id", workspaceId)
    .is("deleted_at", null)
    .maybeSingle();
  if (!ws) throw new WorkspaceAccessError("NOT_A_MEMBER", "Você não tem acesso a este workspace.");

  let role: WorkspaceRole | null = ws.owner_id === userId ? "owner" : null;
  if (!role) {
    const { data: mem } = await supabase
      .from("nx_ws_members")
      .select("role")
      .eq("workspace_id", workspaceId)
      .eq("user_id", userId)
      .maybeSingle();
    role = (mem?.role as WorkspaceRole | undefined) ?? null;
  }
  if (!role) throw new WorkspaceAccessError("NOT_A_MEMBER", "Você não tem acesso a este workspace.");

  return { workspaceId, userId, role, workspace: ws as Record<string, unknown> };
}

export function assertCapability(ctx: WorkspaceContext, cap: WorkspaceCapability) {
  if (!can(ctx.role, cap)) {
    throw new WorkspaceAccessError("FORBIDDEN", "Sua função não permite esta ação.");
  }
}

/** Feed operacional (amigável). */
export async function logActivity(args: {
  workspaceId: string;
  actorId: string;
  action: string;
  targetType?: string;
  targetId?: string;
  targetLabel?: string;
  result?: "success" | "error";
  metadata?: Record<string, unknown>;
}) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.from("nx_ws_activity").insert({
    workspace_id: args.workspaceId,
    actor_id: args.actorId,
    action: args.action,
    target_type: args.targetType ?? null,
    target_id: args.targetId ?? null,
    target_label: args.targetLabel ?? null,
    result: args.result ?? "success",
    metadata: (args.metadata ?? {}) as never,
  });
}

/** Registro técnico/administrativo (separado da Atividade). */
export async function logAudit(args: {
  workspaceId: string;
  actorId: string;
  category: string;
  event: string;
  resource?: string;
  resourceId?: string;
  outcome?: string;
  severity?: "info" | "warning" | "critical";
  details?: Record<string, unknown>;
}) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.from("nx_ws_audit").insert({
    workspace_id: args.workspaceId,
    actor_id: args.actorId,
    category: args.category,
    event: args.event,
    resource: args.resource ?? null,
    resource_id: args.resourceId ?? null,
    outcome: args.outcome ?? "success",
    severity: args.severity ?? "info",
    details: (args.details ?? {}) as never,
  });
}

export async function notify(args: {
  workspaceId: string;
  userId: string;
  category: string;
  title: string;
  body?: string;
  link?: string;
}) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.from("nx_ws_notifications").insert({
    workspace_id: args.workspaceId,
    user_id: args.userId,
    category: args.category,
    title: args.title,
    body: args.body ?? null,
    link: args.link ?? null,
  });
}

export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "workspace";
}

export function derivePrefix(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  const letters = words.map((w) => w[0] ?? "").join("");
  const base = (letters.length >= 2 ? letters : name.replace(/[^A-Za-z0-9]/g, ""))
    .toUpperCase()
    .slice(0, 4);
  return base.length >= 2 ? base : "NX";
}

/** Prefixo: 2-6 caracteres alfanuméricos maiúsculos. */
export function validatePrefix(prefix: string): string {
  const value = prefix.trim().toUpperCase();
  if (!/^[A-Z0-9]{2,6}$/.test(value)) {
    throw new Error("O prefixo deve ter de 2 a 6 letras ou números (ex.: NXA).");
  }
  return value;
}
