import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import { z } from "zod";
import { consumeResource, getTemporalContext } from "@/lib/time-awareness.functions";


export type FinanceAnalysisResult = {
  summary: {
    totalSpent: number;
    totalReceived: number;
    balance: number;
    txCount: number;
    dailyAvg: number;
    weeklyAvg: number;
    monthlyAvg: number;
  };
  categories: { name: string; value: number; percentage: number }[];
  establishments: { name: string; total: number; count: number; avg: number }[];
  paymentMethods: { name: string; value: number; percentage: number }[];
  timeline: { date: string; amount: number }[];
  maioresCompras: { date: string; establishment: string; value: number }[];
  gastosRecorrentes: { name: string; value: number; frequency: string }[];
  insights: {
    positives: string[];
    negatives: string[];
    suggestions: string[];
  };
};

const OWNER_MONTHLY_LIMIT = 1000;

export const getFinanceUsage = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let isUnlimited = false;
    try {
      const { data } = await supabaseAdmin.rpc("nexora_is_unlimited" as never, {
        _user_id: context.userId,
      } as never);
      isUnlimited = data === true;
    } catch {
      isUnlimited = false;
    }

    // Leitura direta (não depende do contexto temporal) para nunca exibir limite errado.
    const { data: row } = await supabaseAdmin
      .from("resource_usage")
      .select("used_count, total_limit, next_reset_at")
      .eq("user_id", context.userId)
      .eq("resource_key", "finance_ai")
      .maybeSingle();

    if (isUnlimited) {
      // Garante persistência da cota soberana de 1000 avaliações mensais.
      if (!row) {
        try {
          await supabaseAdmin.rpc("nexora_resource_reset", {
            _user_id: context.userId,
            _resource_key: "finance_ai",
            _new_limit: OWNER_MONTHLY_LIMIT,
          });
        } catch { /* noop */ }
      } else if ((row.total_limit ?? 0) !== OWNER_MONTHLY_LIMIT) {
        try {
          await supabaseAdmin
            .from("resource_usage")
            .update({ total_limit: OWNER_MONTHLY_LIMIT, updated_at: new Date().toISOString() })
            .eq("user_id", context.userId)
            .eq("resource_key", "finance_ai");
        } catch { /* noop */ }
      }

      return {
        used_count: row?.used_count ?? 0,
        total_limit: OWNER_MONTHLY_LIMIT,
        next_reset_at: row?.next_reset_at,
        unlimited: true,
      };
    }

    let usage: { used: number; limit: number; nextResetAt?: string } | undefined;
    try {
      const ctx = await getTemporalContext();
      const r = ctx.resources["finance_ai"];
      if (r) usage = { used: r.used, limit: r.limit, nextResetAt: r.nextResetAt };
    } catch { /* noop */ }

    return {
      used_count: usage?.used ?? row?.used_count ?? 0,
      total_limit: usage?.limit ?? row?.total_limit ?? 1,
      next_reset_at: usage?.nextResetAt ?? row?.next_reset_at,
      unlimited: false,
    };
  });



export const getFinanceHistory = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data, error } = await supabase
      .from("finance_analyses")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data;
  });

export const analyzeFinanceFile = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { base64: string; fileName: string; mimeType?: string }) => z.object({
    base64: z.string().min(8).max(28_000_000),
    fileName: z.string().min(1).max(300),
    mimeType: z.string().max(200).optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { executeFinanceAnalysis } = await import("@/lib/financial-execution.server");
    const res = await executeFinanceAnalysis({
      base64: data.base64,
      fileName: data.fileName,
      mimeType: data.mimeType,
      userId,
      supabase,
      consumeQuota: async () => {
        try {
          const c = await consumeResource({ data: { resourceKey: "finance_ai", amount: 1 } });
          return !!c.ok;
        } catch (e: unknown) {
          const msg = String((e as Error)?.message ?? "");
          // Só bloqueia quando o backend confirma limite atingido.
          if (msg.includes("LIMIT_REACHED")) return false;
          // Falha de validação de cota não deve impedir a avaliação (fail-open).
          console.warn("[finance] quota validation unavailable, proceeding:", msg);
          return true;
        }
      },

    });
    if (!res.ok) throw new Error(res.status);
    return res.analysis;
  });
