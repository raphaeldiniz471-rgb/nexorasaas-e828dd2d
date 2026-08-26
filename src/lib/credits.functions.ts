import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";

export type CreditsState = {
  daily: number;
  bonus: number;
  total: number;
  nextResetAt: string;
  plan: "free" | "pro";
};

export const getCreditsState = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.rpc("nexora_ensure_daily" as never, { _user_id: context.userId } as never);
    const { data: c } = await supabaseAdmin
      .from("nexora_credits")
      .select("daily_balance,bonus_balance,daily_reset_at")
      .eq("user_id", context.userId)
      .maybeSingle();
    // Plano efetivo (Pro pago, trial Pro ativo ou owner) resolvido no servidor.
    const { getBillingState } = await import("@/lib/entitlements.server");
    const billing = await getBillingState(context.userId);
    const daily = c?.daily_balance ?? 0;
    const bonus = c?.bonus_balance ?? 0;
    return {
      daily,
      bonus,
      total: daily + bonus,
      nextResetAt: c?.daily_reset_at ?? new Date().toISOString(),
      plan: ((p as { plan?: string } | null)?.plan === "pro" ? "pro" : "free") as "free" | "pro",
    } satisfies CreditsState;
  });

export const listPackages = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("nexora_credit_packages")
      .select("id,name,credits,price_brl,sort_order")
      .eq("active", true)
      .order("sort_order");
    return data ?? [];
  });

export const listLedger = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("nexora_credit_ledger")
      .select("id,delta,kind,description,created_at")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(50);
    return data ?? [];
  });

export const listPurchases = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("nexora_credit_purchases")
      .select("id,credits,amount,method,status,mp_payment_id,created_at,paid_at")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(50);
    return data ?? [];
  });
