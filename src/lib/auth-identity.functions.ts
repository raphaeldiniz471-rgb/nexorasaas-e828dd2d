/**
 * AUTH — Bootstrap de identidade da conta (idempotente).
 *
 * auth.users → profiles → organization (pessoal) → organization_members(owner) → saas_users
 * Toda a criação acontece dentro da função SQL `ensure_account_identity()`
 * (SECURITY DEFINER, transacional e idempotente).
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type AccountIdentity = {
  userId: string;
  organizationId: string;
  membershipId: string;
  saasUserId: string;
  created: boolean;
};

export const ensureAccountIdentity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AccountIdentity> => {
    const supabase = context.supabase as unknown as {
      rpc: (fn: string) => Promise<{ data: unknown; error: { message: string } | null }>;
    };
    const { data, error } = await supabase.rpc("ensure_account_identity");
    if (error) throw new Error(`AUTH_IDENTITY_BOOTSTRAP_FAILED: ${error.message}`);
    const row = (data ?? {}) as Record<string, string | boolean>;
    return {
      userId: String(row.user_id ?? context.userId),
      organizationId: String(row.organization_id ?? ""),
      membershipId: String(row.membership_id ?? ""),
      saasUserId: String(row.saas_user_id ?? ""),
      created: Boolean(row.created),
    };
  });
