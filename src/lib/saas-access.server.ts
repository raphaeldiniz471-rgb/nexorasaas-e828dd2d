/**
 * C3 — SaaS End User Identity & Access (autoridade server-only).
 *
 * Resolve a identidade do usuário FINAL do SaaS (`saas_users`) a partir da
 * conta de login (`auth.users.id` → `saas_users.auth_user_id`) e devolve
 * tenant + role + permissions reais. Nenhuma decisão de permissão é tomada
 * aqui: o mapa resolvido é entregue ao Business Runtime.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

type Supa = SupabaseClient<any, any, any>;

export const SAAS_PERMISSION_KEYS = [
  "create",
  "read",
  "update",
  "delete",
  "approve",
  "manage_users",
  "financial_access",
] as const;

export type SaasPermissionKey = (typeof SAAS_PERMISSION_KEYS)[number];
export type SaasPermissions = Partial<Record<SaasPermissionKey, boolean>>;

export const SAAS_DEFAULT_ROLES: Array<{
  name: string;
  label: string;
  permissions: SaasPermissions;
}> = [
  { name: "owner", label: "Proprietário", permissions: { create: true, read: true, update: true, delete: true, approve: true, manage_users: true, financial_access: true } },
  { name: "admin", label: "Administrador", permissions: { create: true, read: true, update: true, delete: true, approve: true, manage_users: true, financial_access: true } },
  { name: "manager", label: "Gerente", permissions: { create: true, read: true, update: true, delete: false, approve: true, manage_users: false, financial_access: true } },
  { name: "employee", label: "Funcionário", permissions: { create: true, read: true, update: true, delete: false, approve: false, manage_users: false, financial_access: false } },
  { name: "viewer", label: "Visualizador", permissions: { create: false, read: true, update: false, delete: false, approve: false, manage_users: false, financial_access: false } },
];

export class SaasAccessError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(`SaasAccessError[${code}]: ${message}`);
    this.code = code;
  }
}

export type SaasAccess = {
  saasUserId: string;
  organizationId: string;
  tenantId: string;
  authUserId: string;
  email: string;
  name: string | null;
  status: string;
  role: string;
  permissions: SaasPermissions;
};

function inviteToken(): string {
  return `inv_${crypto.randomUUID().replace(/-/g, "")}`;
}

/** Permissões oficiais do papel dentro da organização (tabela `saas_roles`). */
export async function resolveRolePermissions(args: {
  supabase: Supa;
  organizationId: string;
  role: string;
}): Promise<SaasPermissions> {
  const { data } = await args.supabase
    .from("saas_roles")
    .select("permissions")
    .eq("organization_id", args.organizationId)
    .eq("tenant_id", args.organizationId)
    .eq("name", args.role)
    .maybeSingle();
  const fromDb = (data as { permissions?: SaasPermissions } | null)?.permissions;
  if (fromDb && Object.keys(fromDb).length) return fromDb;
  return SAAS_DEFAULT_ROLES.find((r) => r.name === args.role)?.permissions ?? {};
}

/** Garante os 5 papéis-base da organização. Idempotente. */
export async function ensureDefaultRoles(args: { supabase: Supa; organizationId: string }): Promise<void> {
  const rows = SAAS_DEFAULT_ROLES.map((r) => ({
    organization_id: args.organizationId,
    tenant_id: args.organizationId,
    name: r.name,
    label: r.label,
    permissions: r.permissions,
    is_system: true,
  }));
  await args.supabase.from("saas_roles").upsert(rows as never, { onConflict: "organization_id,name" });
}

/**
 * Resolve o usuário final do SaaS a partir da conta de login.
 * Bloqueia sem organização, sem role ou desativado — nunca cai na sessão
 * Nexora como substituto.
 */
export async function resolveSaasAccess(args: {
  supabase: Supa;
  authUserId: string;
  organizationId?: string | null;
}): Promise<SaasAccess> {
  if (!args.authUserId) throw new SaasAccessError("NO_AUTH_USER", "sessão ausente");

  let q = args.supabase
    .from("saas_users")
    .select("id, organization_id, tenant_id, email, name, status, role, permissions")
    .eq("auth_user_id", args.authUserId)
    .eq("status", "active");
  if (args.organizationId) q = q.eq("tenant_id", args.organizationId);

  const { data } = await q.order("created_at", { ascending: true }).limit(1);
  const row = ((data as unknown[] | null) ?? [])[0] as
    | {
        id: string;
        organization_id: string;
        tenant_id: string;
        email: string;
        name: string | null;
        status: string;
        role: string;
        permissions: SaasPermissions;
      }
    | undefined;

  if (!row) throw new SaasAccessError("NO_SAAS_USER", "conta sem usuário do SaaS nesta organização");
  if (!row.tenant_id) throw new SaasAccessError("NO_TENANT", "usuário sem organização");
  if (!row.role) throw new SaasAccessError("NO_ROLE", "usuário sem papel definido");

  const rolePerms = await resolveRolePermissions({
    supabase: args.supabase,
    organizationId: row.organization_id,
    role: row.role,
  });
  const permissions: SaasPermissions = { ...rolePerms, ...(row.permissions ?? {}) };

  return {
    saasUserId: row.id,
    organizationId: row.organization_id,
    tenantId: row.tenant_id,
    authUserId: args.authUserId,
    email: row.email,
    name: row.name,
    status: row.status,
    role: row.role,
    permissions,
  };
}

/** Lista usuários finais do tenant. */
export async function listTenantUsers(args: { supabase: Supa; tenantId: string }) {
  const { data, error } = await args.supabase
    .from("saas_users")
    .select("id, email, name, role, status, permissions, created_at, tenant_id")
    .eq("tenant_id", args.tenantId)
    .order("created_at", { ascending: true });
  if (error) throw new SaasAccessError("LIST_FAILED", error.message);
  return (data ?? []) as Array<{
    id: string; email: string; name: string | null; role: string; status: string;
    permissions: SaasPermissions; created_at: string; tenant_id: string;
  }>;
}

export async function listTenantInvitations(args: { supabase: Supa; tenantId: string }) {
  const { data, error } = await args.supabase
    .from("saas_invitations")
    .select("id, email, role, status, expires_at, created_at, tenant_id")
    .eq("tenant_id", args.tenantId)
    .order("created_at", { ascending: false });
  if (error) throw new SaasAccessError("LIST_INVITES_FAILED", error.message);
  return (data ?? []) as Array<{
    id: string; email: string; role: string; status: string; expires_at: string; created_at: string; tenant_id: string;
  }>;
}

export async function createInvitation(args: {
  supabase: Supa;
  tenantId: string;
  email: string;
  name?: string | null;
  role: string;
  invitedBy: string;
  ttlHours?: number;
}) {
  const email = args.email.trim().toLowerCase();
  const token = inviteToken();
  const expiresAt = new Date(Date.now() + (args.ttlHours ?? 72) * 3600_000).toISOString();
  const permissions = await resolveRolePermissions({
    supabase: args.supabase,
    organizationId: args.tenantId,
    role: args.role,
  });
  const { data, error } = await args.supabase
    .from("saas_invitations")
    .insert({
      organization_id: args.tenantId,
      tenant_id: args.tenantId,
      email,
      name: args.name ?? null,
      role: args.role,
      permissions,
      token,
      status: "pending",
      invited_by: args.invitedBy,
      expires_at: expiresAt,
    } as never)
    .select("id, email, role, status, expires_at, created_at, tenant_id")
    .maybeSingle();
  if (error || !data) throw new SaasAccessError("INVITE_FAILED", error?.message ?? "insert vazio");
  return {
    invitation: data as { id: string; email: string; role: string; status: string; expires_at: string; created_at: string; tenant_id: string },
    token,
  };
}

export async function refreshInvitation(args: { supabase: Supa; tenantId: string; invitationId: string }) {
  const token = inviteToken();
  const expiresAt = new Date(Date.now() + 72 * 3600_000).toISOString();
  const { error } = await args.supabase
    .from("saas_invitations")
    .update({ token, expires_at: expiresAt, status: "pending" } as never)
    .eq("id", args.invitationId)
    .eq("tenant_id", args.tenantId);
  if (error) throw new SaasAccessError("INVITE_RESEND_FAILED", error.message);
  return { token, expiresAt };
}

/** Aceite: cria o usuário final já vinculado ao tenant do convite. */
export async function acceptInvitation(args: {
  supabase: Supa;
  token: string;
  authUserId: string;
  authEmail: string;
  name?: string | null;
}): Promise<SaasAccess> {
  const { data: inv } = await args.supabase
    .from("saas_invitations")
    .select("id, organization_id, tenant_id, email, name, role, permissions, status, expires_at")
    .eq("token", args.token)
    .maybeSingle();
  if (!inv) throw new SaasAccessError("INVITE_NOT_FOUND", "convite inexistente");
  const i = inv as {
    id: string; organization_id: string; tenant_id: string; email: string; name: string | null;
    role: string; permissions: SaasPermissions; status: string; expires_at: string;
  };
  if (i.status !== "pending") throw new SaasAccessError("INVITE_ALREADY_USED", "convite já utilizado");
  if (new Date(i.expires_at).getTime() < Date.now()) throw new SaasAccessError("INVITE_EXPIRED", "convite expirado");
  if (i.email.toLowerCase() !== args.authEmail.trim().toLowerCase()) {
    throw new SaasAccessError("INVITE_EMAIL_MISMATCH", "convite emitido para outro e-mail");
  }

  const { data: existing } = await args.supabase
    .from("saas_users")
    .select("id")
    .eq("tenant_id", i.tenant_id)
    .eq("email", i.email)
    .maybeSingle();

  if (existing) {
    await args.supabase
      .from("saas_users")
      .update({ auth_user_id: args.authUserId, auth_reference: args.authUserId, role: i.role, permissions: i.permissions, status: "active", name: args.name ?? i.name } as never)
      .eq("id", (existing as { id: string }).id)
      .eq("tenant_id", i.tenant_id);
  } else {
    const { error } = await args.supabase.from("saas_users").insert({
      organization_id: i.organization_id,
      tenant_id: i.tenant_id,
      email: i.email,
      name: args.name ?? i.name,
      auth_user_id: args.authUserId,
      auth_reference: args.authUserId,
      role: i.role,
      permissions: i.permissions,
      status: "active",
      metadata: { origin: "invitation", invitation_id: i.id },
    } as never);
    if (error) throw new SaasAccessError("ACCEPT_FAILED", error.message);
  }

  await args.supabase
    .from("saas_invitations")
    .update({ status: "accepted", accepted_at: new Date().toISOString() } as never)
    .eq("id", i.id)
    .eq("tenant_id", i.tenant_id);

  return resolveSaasAccess({ supabase: args.supabase, authUserId: args.authUserId, organizationId: i.tenant_id });
}

export async function updateTenantUser(args: {
  supabase: Supa;
  tenantId: string;
  saasUserId: string;
  role?: string;
  status?: "active" | "disabled";
  permissions?: SaasPermissions;
}) {
  const patch: Record<string, unknown> = {};
  if (args.role) {
    patch.role = args.role;
    patch.permissions =
      args.permissions ??
      (await resolveRolePermissions({ supabase: args.supabase, organizationId: args.tenantId, role: args.role }));
  } else if (args.permissions) {
    patch.permissions = args.permissions;
  }
  if (args.status) patch.status = args.status;
  if (!Object.keys(patch).length) return;
  const { error } = await args.supabase
    .from("saas_users")
    .update(patch as never)
    .eq("id", args.saasUserId)
    .eq("tenant_id", args.tenantId);
  if (error) throw new SaasAccessError("UPDATE_FAILED", error.message);
}
