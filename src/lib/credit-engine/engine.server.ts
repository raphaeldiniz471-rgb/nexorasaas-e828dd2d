/**
 * CREDIT ENGINE — autoridade única de consumo econômico da Nexora (server-only).
 *
 * Nenhuma funcionalidade implementa débito próprio: todas chamam
 * `reserveCredits` → executam → `confirmCredits` ou `releaseCredits`.
 * Custo, saldo, reserva, estorno e histórico vivem no banco (transacional,
 * idempotente, auditável). O frontend nunca é autoridade.
 */

import {
  buildIdempotencyKey,
  insufficientCreditsMessage,
  type OperationCode,
} from "./policy";

type Admin = Awaited<typeof import("@/integrations/supabase/client.server")>["supabaseAdmin"];

async function admin(): Promise<Admin> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export type WalletState = {
  free: number;
  purchased: number;
  reserved: number;
  total: number;
  nextResetAt: string;
  plan: "free" | "pro" | "pro_plus";
  unlimited: boolean;
};

export type ReserveInput = {
  userId: string;
  operation: OperationCode;
  idempotencyKey: string;
  projectId?: string | null;
  correlationId?: string | null;
  aiReference?: string | null;
  metadata?: Record<string, unknown>;
};

export type ReserveResult =
  | {
      ok: true;
      operationId: string;
      cost: number;
      unlimited: boolean;
      duplicate: boolean;
      balanceAfter: number;
    }
  | {
      ok: false;
      code: "NO_CREDITS" | "UNKNOWN_OPERATION" | "ENGINE_ERROR";
      message: string;
      cost: number;
      balance: number;
      nextResetAt: string | null;
    };

/** Garante a carteira e o ciclo de créditos (renovação real no servidor). */
export async function ensureWallet(userId: string): Promise<WalletState> {
  const db = await admin();
  await db.rpc("credit_wallet_ensure" as never, { _user_id: userId } as never);
  const [{ data: wallet }, { getBillingState }] = await Promise.all([
    db
      .from("nexora_credits")
      .select("daily_balance,bonus_balance,reserved_balance,daily_reset_at")
      .eq("user_id", userId)
      .maybeSingle(),
    import("@/lib/entitlements.server"),
  ]);
  const billing = await getBillingState(userId).catch(() => ({ plan: "free" as const }));
  const { data: unlimited } = await db.rpc("nexora_is_unlimited" as never, { _user_id: userId } as never);
  const row = wallet as { daily_balance?: number; bonus_balance?: number; reserved_balance?: number; daily_reset_at?: string } | null;
  const free = Number(row?.daily_balance ?? 0);
  const purchased = Number(row?.bonus_balance ?? 0);
  return {
    free,
    purchased,
    reserved: Number(row?.reserved_balance ?? 0),
    total: free + purchased,
    nextResetAt: row?.daily_reset_at ?? new Date().toISOString(),
    plan: (billing as { plan?: "free" | "pro" | "pro_plus" }).plan ?? "free",
    unlimited: Boolean(unlimited),
  };
}

/** Custo oficial de uma operação (catálogo do banco, nunca do cliente). */
export async function operationCost(operation: OperationCode): Promise<{
  cost: number;
  name: string;
  minCost: number | null;
  maxCost: number | null;
} | null> {
  const db = await admin();
  const { data } = await db
    .from("credit_operation_types" as never)
    .select("cost,name,min_cost,max_cost,active")
    .eq("code", operation)
    .maybeSingle();
  const t = data as { cost: number; name: string; min_cost: number | null; max_cost: number | null; active: boolean } | null;
  if (!t || !t.active) return null;
  return { cost: Number(t.cost), name: t.name, minCost: t.min_cost, maxCost: t.max_cost };
}

/** Estimativa mostrada antes de executar (custo, saldo atual, saldo depois). */
export async function estimateOperation(userId: string, operation: OperationCode) {
  const [wallet, type] = await Promise.all([ensureWallet(userId), operationCost(operation)]);
  const cost = type?.cost ?? 0;
  return {
    operation,
    name: type?.name ?? operation,
    cost: wallet.unlimited ? 0 : cost,
    balance: wallet.total,
    balanceAfter: wallet.unlimited ? wallet.total : wallet.total - cost,
    sufficient: wallet.unlimited || wallet.total >= cost,
    unlimited: wallet.unlimited,
    plan: wallet.plan,
    nextResetAt: wallet.nextResetAt,
  };
}

/** Reserva transacional e idempotente. Nada de custo relevante roda antes disso. */
export async function reserveCredits(input: ReserveInput): Promise<ReserveResult> {
  const db = await admin();
  const { data, error } = await db.rpc("credit_reserve" as never, {
    _user_id: input.userId,
    _code: input.operation,
    _idempotency_key: input.idempotencyKey,
    _project_id: input.projectId ?? null,
    _correlation_id: input.correlationId ?? null,
    _ai_reference: input.aiReference ?? null,
    _metadata: (input.metadata ?? {}) as never,
  } as never);

  if (error) {
    console.error("[credit-engine][reserve] falhou", {
      userId: input.userId,
      operation: input.operation,
      error: error.message,
    });
    const wallet = await ensureWallet(input.userId).catch(() => null);
    return {
      ok: false,
      code: "ENGINE_ERROR",
      message: "Não foi possível validar seus créditos agora. Tente novamente em instantes.",
      cost: 0,
      balance: wallet?.total ?? 0,
      nextResetAt: wallet?.nextResetAt ?? null,
    };
  }

  const r = (data ?? {}) as Record<string, unknown>;
  if (r["ok"] === true) {
    console.log("[credit-engine][reserved]", {
      userId: input.userId,
      operation: input.operation,
      operationId: r["operationId"],
      cost: r["cost"],
      correlationId: input.correlationId ?? null,
    });
    return {
      ok: true,
      operationId: String(r["operationId"]),
      cost: Number(r["cost"] ?? 0),
      unlimited: Boolean(r["unlimited"]),
      duplicate: Boolean(r["duplicate"]),
      balanceAfter: Number(r["balanceAfter"] ?? 0),
    };
  }

  const code = String(r["code"] ?? "ENGINE_ERROR");
  const cost = Number(r["cost"] ?? 0);
  const balance = Number(r["balance"] ?? 0);
  const nextResetAt = (r["nextResetAt"] as string | null) ?? null;
  const wallet = code === "NO_CREDITS" ? await ensureWallet(input.userId).catch(() => null) : null;
  console.warn("[credit-engine][denied]", { userId: input.userId, operation: input.operation, code, cost, balance });
  return {
    ok: false,
    code: code === "NO_CREDITS" || code === "UNKNOWN_OPERATION" ? (code as "NO_CREDITS" | "UNKNOWN_OPERATION") : "ENGINE_ERROR",
    message:
      code === "NO_CREDITS"
        ? insufficientCreditsMessage({ cost, balance, plan: wallet?.plan, nextResetAt })
        : code === "UNKNOWN_OPERATION"
          ? "Esta operação ainda não está habilitada na economia de créditos."
          : "Não foi possível validar seus créditos agora. Tente novamente em instantes.",
    cost,
    balance,
    nextResetAt,
  };
}

/** Confirma o consumo. `actualCost` menor gera estorno parcial automático. */
export async function confirmCredits(
  operationId: string,
  options: { actualCost?: number | null; aiReference?: string | null } = {},
): Promise<{ ok: boolean; consumed: number; refunded: number }> {
  const db = await admin();
  const { data, error } = await db.rpc("credit_confirm" as never, {
    _operation_id: operationId,
    _actual_cost: options.actualCost ?? null,
    _ai_reference: options.aiReference ?? null,
  } as never);
  if (error) {
    console.error("[credit-engine][confirm] falhou", { operationId, error: error.message });
    return { ok: false, consumed: 0, refunded: 0 };
  }
  const r = (data ?? {}) as Record<string, unknown>;
  console.log("[credit-engine][consumed]", { operationId, consumed: r["consumed"], refunded: r["refunded"] });
  return { ok: Boolean(r["ok"]), consumed: Number(r["consumed"] ?? 0), refunded: Number(r["refunded"] ?? 0) };
}

/** Estorna a reserva (total ou parcial) quando a operação não se concretiza. */
export async function releaseCredits(
  operationId: string,
  reason = "operation_failed",
  amount?: number | null,
): Promise<{ ok: boolean; released: number }> {
  const db = await admin();
  const { data, error } = await db.rpc("credit_release" as never, {
    _operation_id: operationId,
    _reason: reason,
    _amount: amount ?? null,
  } as never);
  if (error) {
    console.error("[credit-engine][release] falhou", { operationId, reason, error: error.message });
    return { ok: false, released: 0 };
  }
  const r = (data ?? {}) as Record<string, unknown>;
  console.log("[credit-engine][released]", { operationId, reason, released: r["released"] });
  return { ok: Boolean(r["ok"]), released: Number(r["released"] ?? 0) };
}

/** Concessão por pagamento confirmado no backend (nunca pelo frontend). */
export async function grantPurchasedCredits(input: {
  userId: string;
  amount: number;
  externalRef: string;
  description?: string;
  metadata?: Record<string, unknown>;
}): Promise<{ ok: boolean; granted: number; duplicate: boolean }> {
  const db = await admin();
  const { data, error } = await db.rpc("credit_grant_purchase" as never, {
    _user_id: input.userId,
    _amount: input.amount,
    _external_ref: input.externalRef,
    _description: input.description ?? "Compra de créditos",
    _metadata: (input.metadata ?? {}) as never,
  } as never);
  if (error) {
    console.error("[credit-engine][purchase] falhou", { userId: input.userId, error: error.message });
    return { ok: false, granted: 0, duplicate: false };
  }
  const r = (data ?? {}) as Record<string, unknown>;
  console.log("[credit-engine][granted]", {
    userId: input.userId,
    granted: r["granted"],
    duplicate: Boolean(r["duplicate"]),
    externalRef: input.externalRef,
  });
  return { ok: Boolean(r["ok"]), granted: Number(r["granted"] ?? 0), duplicate: Boolean(r["duplicate"]) };
}

/**
 * Execução guardada: reserva → executa → confirma, com estorno automático em
 * qualquer falha. É o caminho recomendado para novas funcionalidades.
 */
export async function withCredits<T>(
  input: ReserveInput,
  run: (ctx: { operationId: string; cost: number }) => Promise<T>,
): Promise<{ ok: true; result: T; operationId: string; cost: number } | { ok: false; denial: Extract<ReserveResult, { ok: false }> }> {
  const reservation = await reserveCredits(input);
  if (!reservation.ok) return { ok: false, denial: reservation };
  try {
    const result = await run({ operationId: reservation.operationId, cost: reservation.cost });
    await confirmCredits(reservation.operationId, { aiReference: input.aiReference ?? null });
    return { ok: true, result, operationId: reservation.operationId, cost: reservation.cost };
  } catch (e) {
    await releaseCredits(reservation.operationId, (e as Error)?.message?.slice(0, 180) || "operation_failed");
    throw e;
  }
}

export { buildIdempotencyKey };
