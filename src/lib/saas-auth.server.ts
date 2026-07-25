/**
 * C1.3 — SaaS Auth Service.
 *
 * Identidade dos usuários FINAIS de cada SaaS gerado (`saas_users`),
 * completamente separada da identidade Nexora (`auth.users`).
 *
 * Nunca misturar: `auth.uid()` identifica o usuário Nexora; o usuário do SaaS
 * é sempre `saas_users.id` com `actorType = "saas_user"`.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { RuntimePermissionMap } from "./business-runtime-engine.server";

type Supa = SupabaseClient<any, any, any>;

export type SaasUserRole = "owner" | "admin" | "manager" | "employee" | "viewer";

export const SAAS_USER_ROLES: SaasUserRole[] = ["owner", "admin", "manager", "employee", "viewer"];

export type SaasUser = {
  id: string;
  organization_id: string;
  email: string;
  name: string | null;
  status: string;
  auth_reference: string | null;
  metadata: Record<string, unknown>;
};

export type SaasUserSession = {
  id: string;
  user_id: string;
  organization_id: string;
  token_reference: string;
  expires_at: string;
};

export class SaasAuthError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(`SaasAuthError[${code}]: ${message}`);
    this.code = code;
  }
}

function token(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, "")}`;
}

/** Cria (ou recupera) um usuário final do SaaS dentro de uma organização. */
export async function createSaasUser(args: {
  supabase: Supa;
  organizationId: string;
  email: string;
  name?: string | null;
  /** referência opcional para a identidade Nexora que opera este usuário */
  authReference?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<SaasUser> {
  const { supabase, organizationId } = args;
  const email = (args.email || "").trim().toLowerCase();
  if (!organizationId) throw new SaasAuthError("ORG_REQUIRED", "organizationId ausente");
  if (!email) throw new SaasAuthError("EMAIL_REQUIRED", "email ausente");

  const existing = await findSaasUserByEmail({ supabase, organizationId, email });
  if (existing) return existing;

  const { data, error } = await supabase
    .from("saas_users")
    .insert({
      organization_id: organizationId,
      tenant_id: organizationId,
      email,
      name: args.name ?? null,
      auth_reference: args.authReference ?? null,
      status: "active",
      metadata: args.metadata ?? {},
    } as never)
    .select("id, organization_id, email, name, status, auth_reference, metadata")
    .maybeSingle();

  if (error || !data) {
    const retry = await findSaasUserByEmail({ supabase, organizationId, email });
    if (retry) return retry;
    throw new SaasAuthError("SAAS_USER_CREATE_FAILED", error?.message ?? "insert vazio");
  }
  return data as SaasUser;
}

export async function findSaasUserByEmail(args: {
  supabase: Supa;
  organizationId: string;
  email: string;
}): Promise<SaasUser | null> {
  const { data } = await args.supabase
    .from("saas_users")
    .select("id, organization_id, email, name, status, auth_reference, metadata")
    .eq("organization_id", args.organizationId)
    .eq("email", args.email.trim().toLowerCase())
    .maybeSingle();
  return (data as SaasUser | null) ?? null;
}

/** Usuário SaaS atual da organização, resolvido pela referência de auth Nexora. */
export async function getCurrentSaasUser(args: {
  supabase: Supa;
  organizationId: string;
  authReference: string;
}): Promise<SaasUser | null> {
  const { data } = await args.supabase
    .from("saas_users")
    .select("id, organization_id, email, name, status, auth_reference, metadata")
    .eq("organization_id", args.organizationId)
    .eq("auth_reference", args.authReference)
    .eq("status", "active")
    .maybeSingle();
  return (data as SaasUser | null) ?? null;
}

/** Abre uma sessão do usuário final (isolada da sessão Nexora). */
export async function loginSaasUser(args: {
  supabase: Supa;
  organizationId: string;
  email: string;
  ttlSeconds?: number;
}): Promise<{ user: SaasUser; session: SaasUserSession }> {
  const user = await findSaasUserByEmail(args);
  if (!user) throw new SaasAuthError("SAAS_USER_NOT_FOUND", "usuário não pertence a esta organização");
  if (user.status !== "active") throw new SaasAuthError("SAAS_USER_DISABLED", "usuário desativado");

  const expires = new Date(Date.now() + (args.ttlSeconds ?? 60 * 60 * 8) * 1000).toISOString();
  const { data, error } = await args.supabase
    .from("saas_user_sessions")
    .insert({
      user_id: user.id,
      organization_id: user.organization_id,
      token_reference: token("sst"),
      expires_at: expires,
    } as never)
    .select("id, user_id, organization_id, token_reference, expires_at")
    .maybeSingle();
  if (error || !data) throw new SaasAuthError("SESSION_CREATE_FAILED", error?.message ?? "insert vazio");
  return { user, session: data as SaasUserSession };
}

export async function logoutSaasUser(args: {
  supabase: Supa;
  tokenReference: string;
}): Promise<void> {
  await args.supabase
    .from("saas_user_sessions")
    .update({ revoked_at: new Date().toISOString() } as never)
    .eq("token_reference", args.tokenReference);
}

export async function disableSaasUser(args: {
  supabase: Supa;
  organizationId: string;
  saasUserId: string;
}): Promise<void> {
  await args.supabase
    .from("saas_users")
    .update({ status: "disabled" } as never)
    .eq("id", args.saasUserId)
    .eq("organization_id", args.organizationId);
  await args.supabase
    .from("saas_user_sessions")
    .update({ revoked_at: new Date().toISOString() } as never)
    .eq("user_id", args.saasUserId)
    .eq("organization_id", args.organizationId);
}

/** Convite de usuário para a organização (papel + permissões reais). */
export async function inviteSaasUser(args: {
  supabase: Supa;
  organizationId: string;
  email: string;
  role: SaasUserRole;
  permissions?: RuntimePermissionMap;
  ttlHours?: number;
}): Promise<{ id: string; token: string; expiresAt: string }> {
  const expiresAt = new Date(Date.now() + (args.ttlHours ?? 72) * 3600 * 1000).toISOString();
  const inviteToken = token("inv");
  const { data, error } = await args.supabase
    .from("saas_user_invites")
    .insert({
      organization_id: args.organizationId,
      email: args.email.trim().toLowerCase(),
      role: args.role,
      permissions: args.permissions ?? {},
      token: inviteToken,
      status: "pending",
      expires_at: expiresAt,
    } as never)
    .select("id")
    .maybeSingle();
  if (error || !data) throw new SaasAuthError("INVITE_CREATE_FAILED", error?.message ?? "insert vazio");
  return { id: (data as { id: string }).id, token: inviteToken, expiresAt };
}

/** Aceite do convite: cria o usuário SaaS e a membership da organização. */
export async function acceptSaasUserInvite(args: {
  supabase: Supa;
  token: string;
  name?: string | null;
  authReference?: string | null;
}): Promise<{ user: SaasUser; membershipId: string }> {
  const { data: invite } = await args.supabase
    .from("saas_user_invites")
    .select("id, organization_id, email, role, permissions, status, expires_at")
    .eq("token", args.token)
    .maybeSingle();
  if (!invite) throw new SaasAuthError("INVITE_NOT_FOUND", "convite inexistente");
  const inv = invite as {
    id: string; organization_id: string; email: string; role: string;
    permissions: RuntimePermissionMap; status: string; expires_at: string;
  };
  if (inv.status !== "pending") throw new SaasAuthError("INVITE_ALREADY_USED", "convite já utilizado");
  if (new Date(inv.expires_at).getTime() < Date.now()) throw new SaasAuthError("INVITE_EXPIRED", "convite expirado");

  const user = await createSaasUser({
    supabase: args.supabase,
    organizationId: inv.organization_id,
    email: inv.email,
    name: args.name ?? null,
    authReference: args.authReference ?? null,
  });

  const membershipId = await upsertOrganizationMembership({
    supabase: args.supabase,
    organizationId: inv.organization_id,
    saasUserId: user.id,
    userId: args.authReference ?? null,
    role: inv.role,
    permissions: inv.permissions ?? {},
  });

  await args.supabase
    .from("saas_user_invites")
    .update({ status: "accepted", accepted_at: new Date().toISOString() } as never)
    .eq("id", inv.id);

  return { user, membershipId };
}

/** Membership real da organização, ancorada na identidade SaaS. */
export async function upsertOrganizationMembership(args: {
  supabase: Supa;
  organizationId: string;
  saasUserId: string;
  userId?: string | null;
  role: string;
  permissions: RuntimePermissionMap | string[];
}): Promise<string> {
  const { supabase, organizationId, saasUserId } = args;
  const { data: existing } = await supabase
    .from("organization_members")
    .select("id")
    .eq("organization_id", organizationId)
    .eq("saas_user_id", saasUserId)
    .maybeSingle();
  if (existing) {
    await supabase
      .from("organization_members")
      .update({ role: args.role, permissions: args.permissions } as never)
      .eq("id", (existing as { id: string }).id);
    return (existing as { id: string }).id;
  }
  const { data, error } = await supabase
    .from("organization_members")
    .insert({
      organization_id: organizationId,
      saas_user_id: saasUserId,
      user_id: args.userId ?? null,
      role: args.role,
      permissions: args.permissions,
    } as never)
    .select("id")
    .maybeSingle();
  if (error || !data) throw new SaasAuthError("MEMBERSHIP_CREATE_FAILED", error?.message ?? "insert vazio");
  return (data as { id: string }).id;
}
