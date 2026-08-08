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
  .handler(async () => {
    const ctx = await getTemporalContext();
    const usage = ctx.resources["finance_ai"];
    
    return {
      used_count: usage?.used ?? 0,
      total_limit: usage?.limit ?? 1,
      next_reset_at: usage?.nextResetAt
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
  .inputValidator((d: { content: string; fileName: string }) => z.object({
    content: z.string().min(1).max(4_000_000),
    fileName: z.string(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // 1. Verificar limite via Time Awareness Layer
    const consumption = await consumeResource({ data: { resourceKey: "finance_ai", amount: 1 } });
    if (!consumption.ok) throw new Error("LIMIT_REACHED");



    // 2. Parsear e analisar o arquivo real
    const { parseStatement, analyzeTransactions } = await import("@/lib/finance-parser.server");
    const txs = parseStatement(data.content);
    if (txs.length === 0) throw new Error("NO_TRANSACTIONS");
    const analyzed = analyzeTransactions(txs);
    const { period, ...result } = analyzed;

    // 3. Detectar banco pelo conteúdo
    const head = data.content.slice(0, 4000).toLowerCase();
    const bank =
      ["nubank", "itau", "itaú", "bradesco", "santander", "banco do brasil", "caixa", "inter", "c6", "picpay", "mercado pago", "sicoob", "sicredi", "btg"]
        .find((b) => head.includes(b)) ?? null;

    // 4. Persistir análise
    const { error: createError } = await supabase.from("finance_analyses").insert({
      user_id: userId,
      file_url: data.fileName,
      file_name: data.fileName,
      status: "completed",
      analysis_result: JSON.parse(JSON.stringify(result)),
      bank_name: bank,
      period,
    });
    if (createError) throw createError;

    // 5. O uso já foi incrementado atomicamente pelo consumeResource no passo 1


    return { ...result, period } as FinanceAnalysisResult & { period: string };
  });
