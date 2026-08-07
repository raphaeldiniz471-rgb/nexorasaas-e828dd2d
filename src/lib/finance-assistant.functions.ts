import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";
import { z } from "zod";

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
    const { supabase, userId } = context;
    const { data, error } = await supabase
      .from("finance_usage")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      // Inicializa usage se não existir
      const { data: newData, error: initError } = await supabase
        .from("finance_usage")
        .insert({ user_id: userId, used_count: 0, total_limit: 1 })
        .select()
        .single();
      if (initError) throw initError;
      return newData;
    }
    return data;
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
  .inputValidator((d: { fileUrl: string; fileName: string }) => z.object({
    fileUrl: z.string(),
    fileName: z.string(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // 1. Verificar limite
    const { data: usage, error: usageError } = await supabase
      .from("finance_usage")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();

    if (usageError) throw usageError;
    const currentUsedCount = usage?.used_count ?? 0;
    const currentTotalLimit = usage?.total_limit ?? 1;

    if (currentUsedCount >= currentTotalLimit) {
      throw new Error("LIMIT_REACHED");
    }

    // 2. Criar registro de análise
    const { data: analysis, error: createError } = await supabase
      .from("finance_analyses")
      .insert({
        user_id: userId,
        file_url: data.fileUrl,
        file_name: data.fileName,
        status: "processing"
      })
      .select()
      .single();

    if (createError) throw createError;

    // 3. Simular processamento de IA (Em um cenário real, isso seria uma chamada para um LLM)
    // Para o MVP, vamos gerar dados simulados baseados em um "extrato" fictício
    // Em uma iteração futura, integraríamos com um parser de PDF/CSV + GPT-4o
    
    await new Promise(resolve => setTimeout(resolve, 3000)); // Simula tempo de análise

    const result: FinanceAnalysisResult = {
      summary: {
        totalSpent: 4250.80,
        totalReceived: 6500.00,
        balance: 2249.20,
        txCount: 48,
        dailyAvg: 141.69,
        weeklyAvg: 991.85,
        monthlyAvg: 4250.80
      },
      categories: [
        { name: "Alimentação", value: 1200.50, percentage: 28.2 },
        { name: "Moradia", value: 1500.00, percentage: 35.3 },
        { name: "Transporte", value: 450.30, percentage: 10.6 },
        { name: "Saúde", value: 300.00, percentage: 7.1 },
        { name: "Lazer", value: 500.00, percentage: 11.8 },
        { name: "Outros", value: 300.00, percentage: 7.0 }
      ],
      establishments: [
        { name: "iFood", total: 450.00, count: 12, avg: 37.50 },
        { name: "Uber", total: 320.00, count: 15, avg: 21.33 },
        { name: "Pão de Açúcar", total: 850.00, count: 4, avg: 212.50 },
        { name: "Netflix", total: 55.90, count: 1, avg: 55.90 }
      ],
      paymentMethods: [
        { name: "PIX", value: 1500.00, percentage: 35.3 },
        { name: "Cartão de Crédito", value: 2500.00, percentage: 58.8 },
        { name: "Boleto", value: 250.80, percentage: 5.9 }
      ],
      timeline: [
        { date: "2026-08-01", amount: 150.00 },
        { date: "2026-08-05", amount: 1200.00 },
        { date: "2026-08-10", amount: 45.00 },
        { date: "2026-08-15", amount: 800.00 },
        { date: "2026-08-20", amount: 300.00 },
        { date: "2026-08-25", amount: 150.00 },
        { date: "2026-08-30", amount: 1605.80 }
      ],
      maioresCompras: [
        { date: "2026-08-05", establishment: "Aluguel", value: 1500.00 },
        { date: "2026-08-30", establishment: "Apple Store", value: 1200.00 },
        { date: "2026-08-15", establishment: "Supermercado", value: 450.00 }
      ],
      gastosRecorrentes: [
        { name: "Netflix", value: 55.90, frequency: "Mensal" },
        { name: "Spotify", value: 21.90, frequency: "Mensal" },
        { name: "Academia", value: 119.90, frequency: "Mensal" }
      ],
      insights: {
        positives: [
          "Você economizou 15% a mais que no mês passado.",
          "Sua reserva de emergência está crescendo de forma constante."
        ],
        negatives: [
          "Seus gastos com Delivery (iFood) representam 10% do seu orçamento.",
          "Grande parte dos seus gastos estão concentrados no cartão de crédito (58%)."
        ],
        suggestions: [
          "Se reduzir o iFood em 30%, você economiza R$ 135,00 por mês.",
          "Considere cancelar assinaturas que você não utiliza há mais de 3 meses."
        ]
      }
    };

    // 4. Atualizar análise com resultado e status completed
    await supabase
      .from("finance_analyses")
      .update({
        status: "completed",
        analysis_result: result,
        bank_name: "Nubank", // Extraído ficticiamente
        period: "Agosto 2026"
      })
      .eq("id", analysis.id);

    // 5. Incrementar uso
    await supabase
      .from("finance_usage")
      .update({ used_count: currentUsedCount + 1 })
      .eq("user_id", userId);

    return result;
  });
