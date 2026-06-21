/**
 * Nexora AI Gateway — núcleo central universal.
 *
 * Toda chamada de IA do app deve passar por `aiGateway.generate(...)`.
 * Recursos:
 *  - Roteamento por taskType (simple | medium | complex)
 *  - Fallback multi-provider: Gemini → OpenAI → Claude (quando chave configurada)
 *  - Retry com backoff em erros transientes (5xx/429/timeout)
 *  - Cache opcional em memória (TTL configurável)
 *  - Rate limit por usuário (token bucket em memória)
 *  - Telemetria persistida em `ai_gateway_calls`
 *  - Tratamento uniforme de saldo esgotado (402)
 */
import { generateText, type LanguageModel } from "ai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";

type GenerateTextReturn = Awaited<ReturnType<typeof generateText>>;

export type TaskType = "simple" | "medium" | "complex";
export type ProviderId = "openai" | "gemini" | "anthropic" | "lovable";

interface ChainEntry {
  provider: ProviderId;
  model: string;
}

// Nexora — infraestrutura própria. Ordem: OpenAI → Gemini → Claude.
// "lovable" mantido apenas como fallback de emergência se nenhuma chave própria estiver presente.
const BASE_CHAINS: Record<TaskType, ChainEntry[]> = {
  simple: [
    { provider: "openai", model: "gpt-4o-mini" },
    { provider: "gemini", model: "gemini-2.0-flash" },
    { provider: "anthropic", model: "claude-3-5-haiku-20241022" },
  ],
  medium: [
    { provider: "openai", model: "gpt-4o-mini" },
    { provider: "gemini", model: "gemini-2.0-flash" },
    { provider: "anthropic", model: "claude-3-5-sonnet-20241022" },
  ],
  complex: [
    { provider: "openai", model: "gpt-4o" },
    { provider: "gemini", model: "gemini-1.5-pro" },
    { provider: "anthropic", model: "claude-3-5-sonnet-20241022" },
  ],
};

function buildChain(taskType: TaskType): ChainEntry[] {
  const hasOpenAI = !!process.env.OPENAI_API_KEY;
  const hasGemini = !!process.env.GEMINI_API_KEY;
  const hasAnthropic = !!process.env.ANTHROPIC_API_KEY;
  const filtered = BASE_CHAINS[taskType].filter((e) => {
    if (e.provider === "openai") return hasOpenAI;
    if (e.provider === "gemini") return hasGemini;
    if (e.provider === "anthropic") return hasAnthropic;
    return false;
  });
  if (filtered.length) return filtered;
  // último recurso: Lovable AI (se disponível)
  if (process.env.LOVABLE_API_KEY) {
    return [{ provider: "lovable", model: "google/gemini-3-flash-preview" }];
  }
  return [];
}

function isTransient(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /\b(524|502|503|504|500|429|timeout|ETIMEDOUT|ECONNRESET|fetch failed|overloaded)\b/i.test(msg);
}

function isOutOfCredits(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /Payment Required|402/i.test(msg);
}

function getModel(provider: ProviderId, model: string): LanguageModel {
  if (provider === "openai") {
    const key = process.env.OPENAI_API_KEY;
    if (!key) throw new Error("OPENAI_API_KEY missing");
    return createOpenAICompatible({
      name: "openai",
      baseURL: "https://api.openai.com/v1",
      headers: { Authorization: `Bearer ${key}` },
    })(model);
  }
  if (provider === "gemini") {
    const key = process.env.GEMINI_API_KEY;
    if (!key) throw new Error("GEMINI_API_KEY missing");
    // Google AI Studio expõe endpoint OpenAI-compatible.
    return createOpenAICompatible({
      name: "gemini",
      baseURL: "https://generativelanguage.googleapis.com/v1beta/openai",
      headers: { Authorization: `Bearer ${key}` },
    })(model);
  }
  if (provider === "anthropic") {
    const key = process.env.ANTHROPIC_API_KEY;
    if (!key) throw new Error("ANTHROPIC_API_KEY missing");
    return createOpenAICompatible({
      name: "anthropic",
      baseURL: "https://api.anthropic.com/v1",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01" },
    })(model);
  }
  if (provider === "lovable") {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("LOVABLE_API_KEY missing");
    return createLovableAiGatewayProvider(key)(model);
  }
  throw new Error(`provider ${provider} não configurado`);
}

// ---------- Cache em memória (TTL) ----------
type CacheEntry = { value: GenerateResult; expires: number };
const cacheStore = new Map<string, CacheEntry>();
const CACHE_MAX = 500;

function cacheKey(taskType: TaskType, req: unknown): string {
  // hash leve sem deps externas
  const s = `${taskType}::${JSON.stringify(req)}`;
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return `k${h}`;
}

function cacheGet(key: string): GenerateResult | null {
  const e = cacheStore.get(key);
  if (!e) return null;
  if (e.expires < Date.now()) {
    cacheStore.delete(key);
    return null;
  }
  return e.value;
}

function cacheSet(key: string, value: GenerateResult, ttlMs: number) {
  if (cacheStore.size >= CACHE_MAX) {
    const first = cacheStore.keys().next().value;
    if (first) cacheStore.delete(first);
  }
  cacheStore.set(key, { value, expires: Date.now() + ttlMs });
}

// ---------- Rate limit por usuário (token bucket) ----------
const buckets = new Map<string, { tokens: number; updated: number }>();
const RATE_CAPACITY = 30; // 30 requisições
const RATE_REFILL_PER_SEC = 0.5; // ~30 req/min

function checkRate(userId: string | null | undefined): boolean {
  if (!userId) return true;
  const now = Date.now();
  const b = buckets.get(userId) ?? { tokens: RATE_CAPACITY, updated: now };
  const elapsed = (now - b.updated) / 1000;
  b.tokens = Math.min(RATE_CAPACITY, b.tokens + elapsed * RATE_REFILL_PER_SEC);
  b.updated = now;
  if (b.tokens < 1) {
    buckets.set(userId, b);
    return false;
  }
  b.tokens -= 1;
  buckets.set(userId, b);
  return true;
}

async function logCall(entry: {
  userId?: string | null;
  taskType: TaskType;
  provider: ProviderId;
  model: string;
  status: "ok" | "error" | "fallback";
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
  chain?: ChainEntry[];
  costCredits?: number;
  /** Habilita cache em memória. */
  cacheable?: boolean;
  /** TTL do cache (ms). Default 1h. */
  cacheTtlMs?: number;
  /** Aplica rate limit por userId. Default true. */
  rateLimit?: boolean;
  request: Omit<Parameters<typeof generateText>[0], "model">;
}

export interface GenerateResult {
  text: string;
  output?: unknown;
  provider: ProviderId;
  model: string;
  attempts: number;
  latencyMs: number;
  cached?: boolean;
  raw: GenerateTextReturn;
}

export async function generate(opts: GenerateOptions): Promise<GenerateResult> {
  if (opts.rateLimit !== false && !checkRate(opts.userId)) {
    throw new Error("RATE_LIMIT: muitas requisições, tente em alguns segundos");
  }

  const ck = opts.cacheable ? cacheKey(opts.taskType, opts.request) : null;
  if (ck) {
    const hit = cacheGet(ck);
    if (hit) return { ...hit, cached: true };
  }

  const chain = opts.chain ?? buildChain(opts.taskType);
  if (!chain.length) throw new Error("ai-gateway: nenhum provider configurado");

  let lastErr: unknown;
  const startedAt = Date.now();

  for (let i = 0; i < chain.length; i++) {
    const { provider, model } = chain[i];
    const attemptStart = Date.now();
    try {
      const result = await generateText({
        ...opts.request,
        model: getModel(provider, model),
      } as Parameters<typeof generateText>[0]);
      const latency = Date.now() - attemptStart;
      await logCall({
        userId: opts.userId,
        taskType: opts.taskType,
        provider,
        model,
        status: i === 0 ? "ok" : "fallback",
        latencyMs: latency,
        attempt: i + 1,
        costCredits: opts.costCredits,
      });
      const out: GenerateResult = {
        text: result.text,
        output: (result as unknown as { output?: unknown }).output,
        provider,
        model,
        attempts: i + 1,
        latencyMs: Date.now() - startedAt,
        raw: result,
      };
      if (ck) cacheSet(ck, out, opts.cacheTtlMs ?? 3600_000);
      return out;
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
      if (!isTransient(err) && i < chain.length - 1) {
        // erros não transientes (ex: schema inválido, modelo recusou) → tenta próximo provider
        continue;
      }
      if (i < chain.length - 1) {
        await new Promise((r) => setTimeout(r, 400 * (i + 1)));
      }
    }
  }
  throw lastErr ?? new Error("ai-gateway: all models failed");
}

export const aiGateway = { generate };
