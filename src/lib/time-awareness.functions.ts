import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import { z } from "zod";

export type TemporalCycle = {
  startAt: string;
  endAt: string;
  status: "active" | "expired" | "renewing";
  remainingSeconds: number;
  remainingDays: number;
};

export type ResourceState = {
  key: string;
  used: number;
  limit: number;
  remaining: number;
  cycleStartAt: string;
  cycleEndAt: string;
  nextResetAt: string;
};

export type TemporalContext = {
  now: string;
  timezone: string;
  date: string;
  timestamp: number;
  resources: Record<string, ResourceState>;
};

/**
 * Time Awareness Layer - Nexora
 * Centralized temporal logic and resource reset engine.
 */

export const getTemporalContext = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // 1. Backend source of truth for time
    const now = new Date();
    const nowIso = now.toISOString();

    // 1. Fetch user timezone/preferences
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("*")
      .eq("id", context.userId)
      .maybeSingle();

    const timezone = (profile as any)?.timezone || "UTC";

    // 2. Load current resource usages
    const { data: usages } = await supabaseAdmin
      .from("resource_usage")
      .select("*")
      .eq("user_id", context.userId);

    const resources: Record<string, ResourceState> = {};
    const resourcesToSync = ["finance_ai", "generations"];

    // Dono (owner): cota mensal soberana de 1000 usos, sem consumo real.
    const { data: isUnlimited } = await supabaseAdmin.rpc("nexora_is_unlimited" as never, {
      _user_id: context.userId,
    } as never);
    const OWNER_LIMIT = 1000;

    // Lazy Reset Logic for each resource
    for (const key of resourcesToSync) {
      const usage = usages?.find(u => u.resource_key === key);
      
      if (!usage || new Date(usage.next_reset_at) <= now) {
        const planLimit = isUnlimited === true ? OWNER_LIMIT : ["pro", "pro_plus"].includes((profile as any)?.plan) ? 20 : 1;
        // Nunca rebaixar uma cota já concedida (ex.: 1000 do dono) num reset de ciclo.
        const limit = Math.max(planLimit, usage?.total_limit ?? 0);

        const { data: newUsageData, error } = await supabaseAdmin.rpc("nexora_resource_reset", {
          _user_id: context.userId,
          _resource_key: key,
          _new_limit: limit
        });

        const newUsage = newUsageData as any;
        if (!error && newUsage) {
          resources[key] = {
            key,
            used: newUsage.used_count,
            limit: newUsage.total_limit,
            remaining: Math.max(0, newUsage.total_limit - newUsage.used_count),
            cycleStartAt: newUsage.cycle_start_at,
            cycleEndAt: newUsage.cycle_end_at,
            nextResetAt: newUsage.next_reset_at
          };
        }
      } else {
        const total = isUnlimited === true ? OWNER_LIMIT : usage.total_limit;
        resources[key] = {
          key,
          used: usage.used_count,
          limit: total,
          remaining: Math.max(0, total - usage.used_count),
          cycleStartAt: usage.cycle_start_at,
          cycleEndAt: usage.cycle_end_at,
          nextResetAt: usage.next_reset_at
        };
      }
    }

    return {
      now: nowIso,
      timezone,
      date: now.toLocaleDateString("pt-BR", { timeZone: timezone }),
      timestamp: now.getTime(),
      resources
    } satisfies TemporalContext;
  });

export const consumeResource = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { resourceKey: string; amount?: number }) => z.object({
    resourceKey: z.string(),
    amount: z.number().int().min(1).default(1)
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Dono (owner): uso ilimitado — nunca é bloqueado, mas o contador de uso é atualizado.
    let isUnlimited: boolean | null = null;
    try {
      const { data: rpcUnlimited } = await supabaseAdmin.rpc("nexora_is_unlimited" as never, {
        _user_id: context.userId,
      } as never);
      isUnlimited = rpcUnlimited === true;
    } catch {
      isUnlimited = null;
    }
    if (isUnlimited !== true) {
      // Fallback soberano: se a RPC falhar, valida o dono pelo e-mail autenticado.
      try {
        const { data: u } = await supabaseAdmin.auth.admin.getUserById(context.userId);
        if ((u?.user?.email ?? "").toLowerCase() === "raphaeldiniz471@gmail.com") isUnlimited = true;
      } catch { /* noop */ }
    }
    if (isUnlimited === true) {
      const OWNER_LIMIT = 1000;
      let used = 0;
      try {
        const { data: row } = await supabaseAdmin
          .from("resource_usage")
          .select("used_count")
          .eq("user_id", context.userId)
          .eq("resource_key", data.resourceKey)
          .maybeSingle();

        used = (row?.used_count ?? 0) + data.amount;

        if (row) {
          await supabaseAdmin
            .from("resource_usage")
            .update({ used_count: used, total_limit: OWNER_LIMIT, updated_at: new Date().toISOString() })
            .eq("user_id", context.userId)
            .eq("resource_key", data.resourceKey);
        } else {
          await supabaseAdmin.rpc("nexora_resource_reset", {
            _user_id: context.userId,
            _resource_key: data.resourceKey,
            _new_limit: OWNER_LIMIT,
          });
          await supabaseAdmin
            .from("resource_usage")
            .update({ used_count: used, updated_at: new Date().toISOString() })
            .eq("user_id", context.userId)
            .eq("resource_key", data.resourceKey);
        }
      } catch {
        // Nunca bloquear o dono por falha de contabilização.
      }
      return { ok: true, used, remaining: Number.MAX_SAFE_INTEGER, unlimited: true };
    }


    // Trigger lazy reset/context check
    let updated: any = null;
    let res: any = null;
    let lastError: any = null;

    // Optimistic locking com retry: uma leitura desatualizada não pode falhar a operação inteira.
    for (let attempt = 0; attempt < 3 && !updated; attempt++) {
      const ctx = await getTemporalContext();
      res = ctx.resources[data.resourceKey];
      if (!res) throw new Error("RESOURCE_NOT_FOUND");
      if (res.used + data.amount > res.limit) throw new Error("LIMIT_REACHED");

      const { data: row, error } = await supabaseAdmin
        .from("resource_usage")
        .update({
          used_count: res.used + data.amount,
          updated_at: new Date().toISOString()
        })
        .eq("user_id", context.userId)
        .eq("resource_key", data.resourceKey)
        .filter("used_count", "eq", res.used) // Optimistic locking
        .filter("total_limit", "gte", res.used + data.amount) // Server-side limit validation
        .select()
        .maybeSingle();

      lastError = error;
      updated = row ?? null;
    }

    if (!updated) throw lastError ?? new Error("RESOURCE_CONSUMPTION_CONFLICT");

    await supabaseAdmin.from("time_audit_logs").insert({
      user_id: context.userId,
      resource_key: data.resourceKey,
      action: "consumption",
      previous_state: res as any,
      new_state: updated as any,
      reason: `Consumed ${data.amount} units`
    });

    return {
      ok: true,
      used: updated.used_count,
      remaining: Math.max(0, updated.total_limit - updated.used_count)
    };
  });
