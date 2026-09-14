import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";

export type CreditsState = {
  /** Créditos gratuitos do ciclo (não acumulam). */
  daily: number;
  /** Créditos comprados (nunca expiram na renovação). */
  bonus: number;
  reserved: number;
  total: number;
  nextResetAt: string;
  plan: "free" | "pro" | "pro_plus";
  unlimited: boolean;
  cycleAllowance: number;
  cycleLabel: string;
};

/**
 * Saldo oficial da carteira. Fonte única: Credit Engine no servidor
 * (renovação de ciclo garantida no backend, sem depender da interface).
 */
export const getCreditsState = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { ensureWallet } = await import("@/lib/credit-engine/engine.server");
    const { FREE_DAILY_CREDITS, PRO_MONTHLY_CREDITS, PRO_PLUS_MONTHLY_CREDITS } = await import("@/lib/credit-engine/policy");
    const w = await ensureWallet(context.userId);
    return {
      daily: w.free,
      bonus: w.purchased,
      reserved: w.reserved,
      total: w.total,
      nextResetAt: w.nextResetAt,
      plan: w.plan,
      unlimited: w.unlimited,
      cycleAllowance: w.plan === "pro_plus" ? PRO_PLUS_MONTHLY_CREDITS : w.plan === "pro" ? PRO_MONTHLY_CREDITS : FREE_DAILY_CREDITS,
      cycleLabel:
        w.plan === "pro_plus"
          ? "3.000 créditos por mês"
          : w.plan === "pro"
            ? "1.000 créditos por mês"
            : "100 créditos gratuitos todos os dias",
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
