/**
 * Nexora AI Gateway — núcleo central.
 *
 * Toda chamada de IA do app deve passar por `aiGateway.generate(...)`.
 * Responsabilidades:
 *  - Roteamento por taskType (simple | medium | complex)
 *  - Fallback automático entre modelos/providers
 *  - Retry com backoff em erros transientes (5xx/429/timeout)
 *  - Telemetria persistida em `ai_gateway_calls`
 *  - Tratamento uniforme de saldo esgotado (402)
 *
 * Providers atuais: Lovable AI Gateway (Gemini família).
 * Stubs prontos para OpenAI/Claude/Gemini direto (basta plugar a key).
 */
import { generateText, type LanguageModel } from "ai";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";

type GenerateTextReturn = Awaited<ReturnType<typeof generateText>>;

export type TaskType = "simple" | "medium" | "complex";
export type ProviderId = "lovable";

interface ChainEntry {
  provider: ProviderId;
  model: string;
}

const CHAINS: Record<TaskType, ChainEntry[]> = {
  simple: [
    { provider: "lovable", model: "google/gemini-2.5-flash-lite" },
    { provider: "lovable", model: "google/gemini-3-flash-preview" },
  ],
  medium: [
    { provider: "lovable", model: "google/gemini-3-flash-preview" },
    { provider: "lovable", model: "google/gemini-2.5-flash" },
    { provider: "lovable", model: "google/gemini-2.5-flash-lite" },
  ],
  complex: [
    { provider: "lovable", model: "google/gemini-2.5-pro" },
    { provider: "lovable", model: "google/gemini-3-flash-preview" },
    { provider: "lovable", model: "google/gemini-2.5-flash" },
  ],
};

function isTransient(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /\b(524|502|503|504|500|429|timeout|ETIMEDOUT|ECONNRESET|fetch failed|overloaded)\b/i.test(
    msg,
  );
}

function isOutOfCredits(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /Payment Required|402/i.test(msg);
}

function getModel(provider: ProviderId, model: string): LanguageModel {
  if (provider === "lovable") {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("LOVABLE_API_KEY missing");
    return createLovableAiGatewayProvider(key)(model);
  }
  throw new Error(`provider ${provider} não configurado`);
}

async function logCall(entry: {
  userId?: string | null;
  taskType: TaskType;
  provider: ProviderId;
  model: string;
  status: "success" | "error" | "fallback";
  latencyMs: number;
  attempt: number;
  errorCode?: string | null;
  costCredits?: number;
}) {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("ai_gateway_calls" as never).insert({
      user_id: entry.userId ?? null,
      task_type: entry.taskType,
      provider: entry.provider,
      model: entry.model,
      status: entry.status,
      latency_ms: Math.round(entry.latencyMs),
      attempt: entry.attempt,
      error_code: entry.errorCode ?? null,
      cost_credits: entry.costCredits ?? 0,
    } as never);
  } catch (err) {
    console.error("[ai-gateway] telemetry failed", err);
  }
}

export interface GenerateOptions {
  userId?: string | null;
  taskType: TaskType;
  /** Override completo da chain (raro). */
  chain?: ChainEntry[];
  /** Custo em créditos Nexora já cobrado (só para telemetria). */
  costCredits?: number;
  /** Args repassados ao `generateText` da AI SDK. */
  request: Omit<Parameters<typeof generateText>[0], "model">;
}

export interface GenerateResult<T = string> {
  text: string;
  output?: T;
  provider: ProviderId;
  model: string;
  attempts: number;
  latencyMs: number;
  raw: GenerateTextResult<never, never>;
}

/**
 * Gera texto usando a chain de fallback configurada para o taskType.
 * Lança o último erro se todos os modelos falharem.
 */
export async function generate(opts: GenerateOptions): Promise<GenerateResult> {
  const chain = opts.chain ?? CHAINS[opts.taskType];
  let lastErr: unknown;
  const startedAt = Date.now();

  for (let i = 0; i < chain.length; i++) {
    const { provider, model } = chain[i];
    const attemptStart = Date.now();
    try {
      const result = (await generateText({
        ...opts.request,
        model: getModel(provider, model),
      })) as GenerateTextResult<never, never>;
      const latency = Date.now() - attemptStart;
      await logCall({
        userId: opts.userId,
        taskType: opts.taskType,
        provider,
        model,
        status: i === 0 ? "success" : "fallback",
        latencyMs: latency,
        attempt: i + 1,
        costCredits: opts.costCredits,
      });
      return {
        text: result.text,
        output: (result as unknown as { experimental_output?: unknown }).experimental_output as
          | undefined,
        provider,
        model,
        attempts: i + 1,
        latencyMs: Date.now() - startedAt,
        raw: result,
      };
    } catch (err) {
      lastErr = err;
      const latency = Date.now() - attemptStart;
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[ai-gateway] ${provider}/${model} attempt ${i + 1} failed:`, msg);
      await logCall({
        userId: opts.userId,
        taskType: opts.taskType,
        provider,
        model,
        status: "error",
        latencyMs: latency,
        attempt: i + 1,
        errorCode: msg.slice(0, 200),
        costCredits: opts.costCredits,
      });

      if (isOutOfCredits(err)) throw err;
      if (!isTransient(err)) throw err;
      if (i < chain.length - 1) {
        await new Promise((r) => setTimeout(r, 400 * (i + 1)));
      }
    }
  }
  throw lastErr ?? new Error("ai-gateway: all models failed");
}

export const aiGateway = { generate };
