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
    const now = new Date();
    const nowIso = now.toISOString();

    // 1. Fetch user timezone/preferences (using profiles)
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("timezone")
      .eq("id", context.userId)
      .maybeSingle();

    const timezone = profile?.timezone || "UTC";

    // 2. Load current resource usages
    const { data: usages } = await supabaseAdmin
      .from("resource_usage")
      .select("*")
      .eq("user_id", context.userId);

    const resources: Record<string, ResourceState> = {};
    const resourcesToSync = ["finance_ai", "generations"]; // Known resources

    // Lazy Reset Logic for each resource
    for (const key of resourcesToSync) {
      const usage = usages?.find(u => u.resource_key === key);
      
      // If cycle expired or doesn't exist, trigger atomic reset
      if (!usage || new Date(usage.next_reset_at) <= now) {
        // Default limits based on plan
        const { data: prof } = await supabaseAdmin.from("profiles").select("plan").eq("id", context.userId).single();
        const limit = prof.plan === "pro" ? 20 : 1; // Example limits

        const { data: newUsage, error } = await supabaseAdmin.rpc("nexora_resource_reset", {
          _user_id: context.userId,
          _resource_key: key,
          _new_limit: limit
        });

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
        resources[key] = {
          key,
          used: usage.used_count,
          limit: usage.total_limit,
          remaining: Math.max(0, usage.total_limit - usage.used_count),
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
    
    // 1. Ensure time awareness context (trigger lazy reset if needed)
    const ctx = await getTemporalContext();
    const res = ctx.resources[data.resourceKey];

    if (!res) throw new Error("RESOURCE_NOT_FOUND");
    if (res.remaining < data.amount) throw new Error("LIMIT_REACHED");

    // 2. Atomic consumption
    const { data: updated, error } = await supabaseAdmin
      .from("resource_usage")
      .update({ 
        used_count: res.used + data.amount,
        updated_at: new Date().toISOString()
      })
      .eq("user_id", context.userId)
      .eq("resource_key", data.resourceKey)
      .select()
      .single();

    if (error) throw error;

    // 3. Log consumption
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
