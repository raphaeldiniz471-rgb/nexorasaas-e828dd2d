/**
 * C3 — Server functions da camada de usuários finais do SaaS.
 *
 * A sessão Supabase identifica apenas a CONTA de login. O ator do SaaS é
 * sempre resolvido por `resolveSaasAccess` (saas_users) e toda decisão de
 * permissão é delegada ao avaliador do Business Runtime.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { evaluatePermissionMap } from "./business-runtime-engine.server";
import {
  SAAS_DEFAULT_ROLES,
  SaasAccessError,
  acceptInvitation,
  createInvitation,
  ensureDefaultRoles,
  listTenantInvitations,
  listTenantUsers,
  refreshInvitation,
  resolveSaasAccess,
  updateTenantUser,
  type SaasAccess,
} from "./saas-access.server";

/** Decisão de permissão SEMPRE pelo avaliador do Runtime. */
function assertPermission(access: SaasAccess, action: string, moduleId?: string) {
  const decision = evaluatePermissionMap(
    access.permissions as unknown as Record<string, { read?: boolean; write?: boolean; delete?: boolean }>,
    moduleId,
    action,
  );
  if (!decision.allowed) throw new SaasAccessError("PERMISSION_DENIED", decision.reason ?? action);
}

const roleEnum = z.enum(["owner", "admin", "manager", "employee", "viewer"]);

export const getMySaasAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ organizationId: z.string().uuid().optional() }).parse(d ?? {}))
  .handler(async ({ data, context }) => {
    try {
      const access = await resolveSaasAccess({
        supabase: context.supabase,
        authUserId: context.userId,
        organizationId: data.organizationId ?? null,
      });
      return { ok: true as const, access, roles: SAAS_DEFAULT_ROLES };
    } catch (e) {
      return { ok: false as const, code: (e as SaasAccessError).code ?? "UNKNOWN", message: (e as Error).message };
    }
  });

export const listSaasUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ organizationId: z.string().uuid().optional() }).parse(d ?? {}))
  .handler(async ({ data, context }) => {
    const access = await resolveSaasAccess({
      supabase: context.supabase,
      authUserId: context.userId,
      organizationId: data.organizationId ?? null,
    });
    assertPermission(access, "manage_users", "users");
    await ensureDefaultRoles({ supabase: context.supabase, organizationId: access.tenantId });
    const [users, invitations] = await Promise.all([
      listTenantUsers({ supabase: context.supabase, tenantId: access.tenantId }),
      listTenantInvitations({ supabase: context.supabase, tenantId: access.tenantId }),
    ]);
    return { access, users, invitations, roles: SAAS_DEFAULT_ROLES };
  });

export const inviteSaasMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        organizationId: z.string().uuid().optional(),
        email: z.string().trim().email().max(255),
        name: z.string().trim().max(120).optional(),
        role: roleEnum,
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const access = await resolveSaasAccess({
      supabase: context.supabase,
      authUserId: context.userId,
      organizationId: data.organizationId ?? null,
    });
    assertPermission(access, "manage_users", "users");
    const { invitation, token } = await createInvitation({
      supabase: context.supabase,
      tenantId: access.tenantId,
      email: data.email,
      name: data.name ?? null,
      role: data.role,
      invitedBy: access.saasUserId,
    });
    return { ok: true as const, invitation: invitation as { id: string; email: string; role: string; status: string; expires_at: string; created_at: string }, token };
  });

export const resendSaasInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ organizationId: z.string().uuid().optional(), invitationId: z.string().uuid() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const access = await resolveSaasAccess({
      supabase: context.supabase,
      authUserId: context.userId,
      organizationId: data.organizationId ?? null,
    });
    assertPermission(access, "manage_users", "users");
    const out = await refreshInvitation({
      supabase: context.supabase,
      tenantId: access.tenantId,
      invitationId: data.invitationId,
    });
    return { ok: true as const, ...out };
  });

export const updateSaasMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        organizationId: z.string().uuid().optional(),
        saasUserId: z.string().uuid(),
        role: roleEnum.optional(),
        status: z.enum(["active", "disabled"]).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const access = await resolveSaasAccess({
      supabase: context.supabase,
      authUserId: context.userId,
      organizationId: data.organizationId ?? null,
    });
    assertPermission(access, "manage_users", "users");
    await updateTenantUser({
      supabase: context.supabase,
      tenantId: access.tenantId,
      saasUserId: data.saasUserId,
      role: data.role,
      status: data.status,
    });
    return { ok: true as const };
  });

export const acceptSaasInvitation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ token: z.string().min(8).max(200), name: z.string().trim().max(120).optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const email = (context.claims as { email?: string } | undefined)?.email ?? "";
    try {
      const access = await acceptInvitation({
        supabase: context.supabase,
        token: data.token,
        authUserId: context.userId,
        authEmail: email,
        name: data.name ?? null,
      });
      return { ok: true as const, access };
    } catch (e) {
      return { ok: false as const, code: (e as SaasAccessError).code ?? "UNKNOWN", message: (e as Error).message };
    }
  });
