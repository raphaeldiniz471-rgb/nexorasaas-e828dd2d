/**
 * APIs de leitura da economia de créditos para a interface.
 * Toda autoridade permanece no servidor: aqui só se lê estado e estimativa.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import { planCycleLabel, planDailyCredits, type OperationCode } from "./policy";

export const getCreditWallet = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { ensureWallet } = await import("./engine.server");
    const wallet = await ensureWallet(context.userId);
    return {
      ...wallet,
      cycleAllowance: planDailyCredits(wallet.plan),
      cycleLabel: planCycleLabel(wallet.plan),
    };
  });


export const estimateCreditOperation = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((input: { operation: string }) => ({ operation: String(input.operation) }))
  .handler(async ({ data, context }) => {
    const { estimateOperation } = await import("./engine.server");
    return estimateOperation(context.userId, data.operation as OperationCode);
  });

export const listCreditOperationTypes = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("credit_operation_types" as never)
      .select("code,name,description,category,cost,min_cost,max_cost,active")
      .eq("active", true)
      .order("cost");
    return data ?? [];
  });

export const listCreditEconomy = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [ledger, operations, grants] = await Promise.all([
      supabaseAdmin
        .from("nexora_credit_ledger")
        .select("id,delta,kind,entry_type,description,reason,created_at,balance_after,operation_id")
        .eq("user_id", context.userId)
        .order("created_at", { ascending: false })
        .limit(100),
      supabaseAdmin
        .from("credit_operations" as never)
        .select("id,operation_code,cost,consumed_amount,released_amount,state,project_id,created_at")
        .eq("user_id", context.userId)
        .order("created_at", { ascending: false })
        .limit(50),
      supabaseAdmin
        .from("credit_grants" as never)
        .select("id,source,amount,remaining,expires_at,created_at")
        .eq("user_id", context.userId)
        .gt("remaining", 0)
        .order("created_at", { ascending: false })
        .limit(50),
    ]);
    return {
      ledger: ledger.data ?? [],
      operations: operations.data ?? [],
      grants: grants.data ?? [],
    };
  });

/**
 * Estimativa para o pedido do usuário no Construtor: a classificação e o custo
 * são decididos aqui no servidor — o frontend só exibe o resultado.
 */
export const estimateBuilderMessage = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((input: { message: string; hasVersion?: boolean; composedApp?: boolean }) => ({
    message: String(input.message ?? "").slice(0, 4000),
    hasVersion: Boolean(input.hasVersion),
    composedApp: Boolean(input.composedApp),
  }))
  .handler(async ({ data, context }) => {
    const { classifyIntent } = await import("@/lib/ai-builder.functions");
    const { builderIntentOperation, OPERATION } = await import("./policy");
    const { estimateOperation } = await import("./engine.server");
    // This flag affects the quote only; the editor independently verifies the saved document before any debit.
    const mode = data.hasVersion && data.composedApp ? (await import("../nexora-engine-v2/universal/app-edit-ask")).appDesignMode(data.message) : null;
    if (mode === "local") return null;
    const intent = classifyIntent(data.message, data.hasVersion);
    const operation = mode === "redraw" ? OPERATION.VISUAL_SIMPLE : builderIntentOperation(intent);
    const estimate = await estimateOperation(context.userId, operation);
    return { ...estimate, intent, operation };
  });
