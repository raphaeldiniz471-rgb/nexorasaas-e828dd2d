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
};

/** Normaliza tenantId a partir de organizationId. */
function ctx(input: Omit<TenantContext, "tenantId">): TenantContext {
  return { ...input, tenantId: input.organizationId };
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
export async function loadTenantContext(args: {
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
export async function getDefaultTenantContext(args: {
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
