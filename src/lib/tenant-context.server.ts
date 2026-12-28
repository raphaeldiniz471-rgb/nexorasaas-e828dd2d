/**
 * C1 — Multi-Tenant Authority.
 *
 * TenantContext resolvido a partir do usuário autenticado + projeto (SaaS).
 * Nenhuma decisão do Business Runtime pode ser executada sem contexto.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export type TenantContext = {
  projectId: string;
  organizationId: string;
  /** alias oficial de organizationId (C1.1) */
  tenantId: string;
  userId: string;
  role: string;
  permissions: string[];
  /** C1.3 — identidade do ator (usuário final do SaaS ≠ usuário Nexora). */
  actorId: string;
  actorType: "saas_user" | "nexora_user";
  /** Permissões granulares do membership (organization_members.permissions). */
  actorPermissions: Record<string, { read?: boolean; write?: boolean; delete?: boolean }> | string[];
};

/** Normaliza tenantId a partir de organizationId. */
function ctx(input: Omit<TenantContext, "tenantId" | "actorId" | "actorType" | "actorPermissions">): TenantContext {
  return {
    ...input,
    tenantId: input.organizationId,
    actorId: input.userId,
    actorType: "nexora_user",
    actorPermissions: input.permissions,
  };
}

/**
 * C1.3 — resolve a identidade SaaS do ator dentro da organização.
 * Quando existe `saas_users` vinculado à identidade Nexora, o ator passa a
 * ser o usuário final do SaaS (`actorType = "saas_user"`).
 */
export async function attachActorIdentity(
  supabase: SupabaseClient,
  base: TenantContext,
): Promise<TenantContext> {
  try {
    const { data: su } = await supabase
      .from("saas_users")
      .select("id")
      .eq("organization_id", base.organizationId)
      .eq("auth_reference", base.userId)
      .eq("status", "active")
      .maybeSingle();
    if (!su) return base;
    const saasUserId = (su as { id: string }).id;
    const { data: mem } = await supabase
      .from("organization_members")
      .select("role, permissions")
      .eq("organization_id", base.organizationId)
      .eq("saas_user_id", saasUserId)
      .maybeSingle();
    const m = mem as { role?: string; permissions?: unknown } | null;
    return {
      ...base,
      actorId: saasUserId,
      actorType: "saas_user",
      role: m?.role ?? base.role,
      actorPermissions:
        m && m.permissions && typeof m.permissions === "object"
          ? (m.permissions as Record<string, { read?: boolean; write?: boolean }>)
          : base.permissions,
    };
  } catch {
    return base;
  }
}

export class MissingTenantContextError extends Error {
  readonly code = "MISSING_TENANT_CONTEXT";
  constructor(reason: string) {
    super(`MissingTenantContextError: ${reason}`);
  }
}

/**
 * Carrega o TenantContext do usuário atual no projeto informado.
 * Falha imediatamente quando o usuário não pertence a nenhuma organização
 * do projeto — nenhuma operação SaaS pode prosseguir "solta".
 */
async function loadTenantContextBase(args: {
  supabase: SupabaseClient;
  projectId: string;
  userId: string;
  organizationId?: string;
}): Promise<TenantContext> {
  const { supabase, projectId, userId } = args;
  if (!projectId) throw new MissingTenantContextError("projectId ausente");
  if (!userId) throw new MissingTenantContextError("userId ausente");

  // 1) tenta usar organização explícita, validando membership
  if (args.organizationId) {
    const { data: org } = await supabase
      .from("organizations")
      .select("id, owner_id, project_id")
      .eq("id", args.organizationId)
      .eq("project_id", projectId)
      .maybeSingle();
    if (!org) throw new MissingTenantContextError("organização não pertence ao projeto");
    const isOwner = (org as { owner_id: string }).owner_id === userId;
    if (isOwner) {
      return ctx({ projectId, organizationId: org.id as string, userId, role: "owner", permissions: ["*"] });
    }
    const { data: mem } = await supabase
      .from("organization_members")
      .select("role, permissions")
      .eq("organization_id", org.id)
      .eq("user_id", userId)
      .maybeSingle();
    if (!mem) throw new MissingTenantContextError("usuário não é membro da organização");
    return ctx({
      projectId,
      organizationId: org.id as string,
      userId,
      role: (mem as { role: string }).role,
      permissions: Array.isArray((mem as { permissions: unknown }).permissions)
        ? ((mem as { permissions: string[] }).permissions)
        : [],
    });
  }

  // 2) inferir organização default (owner do projeto ou primeira membership)
  const { data: ownedOrgs } = await supabase
    .from("organizations")
    .select("id")
    .eq("project_id", projectId)
    .eq("owner_id", userId)
    .limit(1);
  if (ownedOrgs && ownedOrgs.length > 0) {
    return ctx({ projectId, organizationId: (ownedOrgs[0] as { id: string }).id, userId, role: "owner", permissions: ["*"] });
  }
  const { data: memberships } = await supabase
    .from("organization_members")
    .select("organization_id, role, permissions, organizations!inner(project_id)")
    .eq("user_id", userId)
    .eq("organizations.project_id", projectId)
    .limit(1);
  if (memberships && memberships.length > 0) {
    const m = memberships[0] as { organization_id: string; role: string; permissions: unknown };
    return ctx({
      projectId,
      organizationId: m.organization_id,
      userId,
      role: m.role,
      permissions: Array.isArray(m.permissions) ? (m.permissions as string[]) : [],
    });
  }

  throw new MissingTenantContextError("usuário não pertence a nenhuma organização do projeto");
}

/**
 * C1.1 — Contexto inicial do tenant principal do projeto.
 * Usado pelo Runtime quando não há usuário/organização explícitos.
 */
async function getDefaultTenantContextBase(args: {
  supabase: SupabaseClient;
  projectId: string;
  userId?: string;
}): Promise<TenantContext> {
  const { supabase, projectId } = args;
  if (!projectId) throw new MissingTenantContextError("projectId ausente");

  const { data: org } = await supabase
    .from("organizations")
    .select("id, owner_id")
    .eq("project_id", projectId)
    .eq("is_primary", true)
    .maybeSingle();
  if (!org) throw new MissingTenantContextError("projeto sem organização principal (tenant não provisionado)");

  const o = org as { id: string; owner_id: string };
  const userId = args.userId ?? o.owner_id;
  if (!userId) throw new MissingTenantContextError("userId ausente");

  if (userId === o.owner_id) {
    return ctx({ projectId, organizationId: o.id, userId, role: "owner", permissions: ["*"] });
  }

  const { data: mem } = await supabase
    .from("organization_members")
    .select("role, permissions")
    .eq("organization_id", o.id)
    .eq("user_id", userId)
    .maybeSingle();
  if (!mem) throw new MissingTenantContextError("usuário não é membro da organização principal");
  const m = mem as { role: string; permissions: unknown };
  return ctx({
    projectId,
    organizationId: o.id,
    userId,
    role: m.role,
    permissions: Array.isArray(m.permissions) ? (m.permissions as string[]) : [],
  });
}

/**
 * Assertion helper: garante que um TenantContext arbitrário é válido antes
 * de qualquer efeito colateral do Runtime.
 */
export function assertTenantContext(c: Partial<TenantContext> | null | undefined): asserts c is TenantContext {
  if (!c) throw new MissingTenantContextError("contexto ausente");
  if (!c.projectId) throw new MissingTenantContextError("projectId ausente");
  if (!c.organizationId) throw new MissingTenantContextError("organizationId ausente");
  if (!c.userId) throw new MissingTenantContextError("userId ausente");
}

/** Contexto do usuário atual, já com identidade SaaS resolvida (C1.3). */
export async function loadTenantContext(args: {
  supabase: SupabaseClient;
  projectId: string;
  userId: string;
  organizationId?: string;
}): Promise<TenantContext> {
  return attachActorIdentity(args.supabase, await loadTenantContextBase(args));
}

/** Contexto default do tenant principal, já com identidade SaaS (C1.3). */
export async function getDefaultTenantContext(args: {
  supabase: SupabaseClient;
  projectId: string;
  userId?: string;
}): Promise<TenantContext> {
  return attachActorIdentity(args.supabase, await getDefaultTenantContextBase(args));
}
