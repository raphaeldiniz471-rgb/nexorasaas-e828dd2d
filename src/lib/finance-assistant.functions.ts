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

export const getFinanceUsage = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: isUnlimited } = await supabaseAdmin.rpc("nexora_is_unlimited" as never, {
      _user_id: context.userId,
    } as never);

    const ctx = await getTemporalContext();
    const usage = ctx.resources["finance_ai"];

    return {
      used_count: usage?.used ?? 0,
      total_limit: isUnlimited === true ? 1000 : (usage?.limit ?? 1),
      next_reset_at: usage?.nextResetAt,
      unlimited: isUnlimited === true,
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
        } catch {
          return false;
        }
      },
    });
    if (!res.ok) throw new Error(res.status);
    return res.analysis;
  });
