/**
 * Nexora AI Gateway — núcleo central universal.
 *
 * Toda chamada de IA do app deve passar por `aiGateway.generate(...)`.
 * Recursos:
 *  - Roteamento por taskType (simple | medium | complex)
 *  - Fallback multi-provider: OpenAI → Claude (quando chave configurada)
 *  - Retry com backoff em erros transientes (5xx/429/timeout)
 *  - Cache opcional em memória (TTL configurável)
 *  - Rate limit por usuário (token bucket em memória)
 *  - Telemetria persistida em `ai_gateway_calls`
 *  - Tratamento uniforme de saldo esgotado (402)
 */
import { generateText, type LanguageModel } from "ai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";
import { dedupedCall } from "@/lib/ai-request-dedup.server";
import { nativeSynthesize, resolveAiMode } from "@/lib/ai/native-sovereign.server";


type GenerateTextReturn = Awaited<ReturnType<typeof generateText>>;

export type TaskType = "simple" | "medium" | "complex";
export type ProviderId = "openai" | "anthropic";

export interface ChainEntry {
  provider: ProviderId;
  model: string;
}

// Nexora — independente: OpenAI + Anthropic com chaves próprias da Nexora.
// Lovable AI Gateway permanece PROIBIDO (mem://constraints/zero-lovable).
const BASE_CHAINS: Record<TaskType, ChainEntry[]> = {
  simple: [
    { provider: "openai", model: "gpt-4o-mini" },
    { provider: "anthropic", model: "claude-3-5-haiku-20241022" },
  ],
  medium: [
    { provider: "openai", model: "gpt-4o-mini" },
    { provider: "anthropic", model: "claude-3-5-sonnet-20241022" },
  ],
  complex: [
    { provider: "anthropic", model: "claude-3-5-sonnet-20241022" },
    { provider: "openai", model: "gpt-4o" },
  ],
};

// ---------- Circuit breaker por provider (in-memory) ----------
type BreakerState = { failures: number; openUntil: number };
const breakers = new Map<ProviderId, BreakerState>();
const BREAKER_THRESHOLD = 5;
const BREAKER_COOLDOWN_MS = 60_000;

function breakerOpen(p: ProviderId): boolean {
  const b = breakers.get(p);
  return !!b && b.openUntil > Date.now();
}
function breakerRecordFailure(p: ProviderId, permanent: boolean): void {
  const b = breakers.get(p) ?? { failures: 0, openUntil: 0 };
  b.failures += permanent ? BREAKER_THRESHOLD : 1;
  if (b.failures >= BREAKER_THRESHOLD) b.openUntil = Date.now() + BREAKER_COOLDOWN_MS;
  breakers.set(p, b);
}
function breakerRecordSuccess(p: ProviderId): void {
  breakers.set(p, { failures: 0, openUntil: 0 });
}
const registeredBrains = new Set<string>();

function buildChain(taskType: TaskType): ChainEntry[] {
  const hasAnthropic = !!process.env.ANTHROPIC_API_KEY;
  const hasOpenAI = !!process.env.OPENAI_API_KEY;
  const filtered = BASE_CHAINS[taskType].filter((e) => {
    if (breakerOpen(e.provider)) return false;
    if (e.provider === "anthropic") return hasAnthropic;
    if (e.provider === "openai") return hasOpenAI;
    return false;
  });
  if (filtered.length) return filtered;
  // Fallback: se todos os breakers estão abertos, força reset para permitir recuperação.
  const anyKey = hasAnthropic || hasOpenAI;
  if (anyKey) {
    breakers.clear();
    return BASE_CHAINS[taskType].filter((e) =>
      (e.provider === "anthropic" && hasAnthropic) ||
      (e.provider === "openai" && hasOpenAI),
    );
  }
  throw new Error(
    "[NEXORA] Nenhuma chave de IA configurada. Cadastre OPENAI_API_KEY ou ANTHROPIC_API_KEY.",
  );
}


function isTransient(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /\b(524|502|503|504|500|429|timeout|ETIMEDOUT|ECONNRESET|fetch failed|overloaded)\b/i.test(
    msg,
  );
}

function isProviderBillingError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /Payment Required|402|quota|billing|credit balance|not enough credits|too low/i.test(msg);
}

function getModel(provider: ProviderId, model: string): LanguageModel {
  if (provider === "anthropic") {
    const key = process.env.ANTHROPIC_API_KEY;
    if (!key) throw new Error("ANTHROPIC_API_KEY missing");
    return createAnthropic({ apiKey: key })(model);
  }
  if (provider === "openai") {
    const key = process.env.OPENAI_API_KEY;
    if (!key) throw new Error("OPENAI_API_KEY missing");
    return createOpenAI({ apiKey: key })(model);
  }
  throw new Error(`[NEXORA] provider ${provider} não suportado.`);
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
  brain?: string | null;
  flow?: string | null;
  native?: boolean;
  quality?: number | null;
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
      brain: entry.brain ?? null,
      flow: entry.flow ?? null,
      native: entry.native ?? false,
      quality: entry.quality ?? null,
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
  /** Categoria para hard-enforcement das regras do Cérebro (ex: 'landing', 'chatbot'). */
  ruleCategory?: string;
  /** Rótulo da ação bloqueada (para o log de violações). */
  ruleAction?: string;
  /** FASE 5 — flow/brain para memória + orquestração + custo. */
  flow?: string;
  brainName?: string;
  niche?: string;
  projectId?: string | null;
  /** Se true, prefixa memórias relevantes no system prompt. Default true quando brainName+flow. */
  useMemory?: boolean;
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
  const systemSpecVersion = (opts.request as any)?.systemSpecVersion ?? "0";
  const traceId = (opts as any).traceId;

  // FASE 9 — AI REQUEST DEDUP & CACHE SNAPSHOTS
  const ck = opts.cacheable ? cacheKey(opts.taskType, opts.request) : null;

  return dedupedCall(
    {
      projectId: opts.projectId,
      agent: opts.brainName ?? "unknown",
      operation: opts.flow ?? opts.taskType,
      input: opts.request,
      systemSpecVersion,
      traceId,
    },
    async () => {
      if (opts.rateLimit !== false && !checkRate(opts.userId)) {
        throw new Error("RATE_LIMIT: muitas requisições, tente em alguns segundos");
      }

      // 1. Check local cache first if applicable (redundancy for dedup)
      if (ck) {
        const hit = cacheGet(ck);
        if (hit) return { ...hit, cached: true };
      }

      // 2. Rules enforcement
      if (opts.ruleCategory) {
        const req = opts.request as { prompt?: string; messages?: Array<{ role?: string; content?: unknown }> };
        let text = typeof req.prompt === "string" ? req.prompt : "";
        if (Array.isArray(req.messages)) {
          // Prompts de sistema são instruções internas: não devem ser avaliados
          // pelas regras de bloqueio (falso positivo por palavras-chave).
          text += "\n" + req.messages
            .filter((m) => m?.role !== "system")
            .map((m) => (typeof m.content === "string" ? m.content : JSON.stringify(m.content ?? ""))).join("\n");
        }
        if (text.trim()) {
          const { enforceRules } = await import("@/lib/nexora-brain-enforce.server");
          await enforceRules({
            category: opts.ruleCategory,
            text,
            userId: opts.userId ?? null,
            action: opts.ruleAction,
          });
        }
      }

      // 3. Orchestrator log & Brain Autoregister
      const flow = opts.flow ?? opts.ruleCategory ?? opts.taskType;
      if (opts.brainName && flow) {
        void (async () => {
          try {
            const { orchestrateTask } = await import("@/lib/ai-orchestrator.server");
            await orchestrateTask({
              flow,
              brainName: opts.brainName,
              niche: opts.niche,
              includeMemory: false,
              evolutionAware: true,
            });
          } catch {}
        })();
        if (!registeredBrains.has(`${opts.brainName}::${flow}`)) {
          registeredBrains.add(`${opts.brainName}::${flow}`);
          void (async () => {
            try {
              const { registerBrain } = await import("@/lib/brain-registry.server");
              await registerBrain({
                brainName: opts.brainName!,
                flow,
                purpose: `Auto-registered on first execution (${opts.taskType})`,
                active: true,
              });
            } catch {}
          })();
        }
      }

      // 4. Memory Injection
      const requestBody = { ...(opts.request as Record<string, unknown>) } as Parameters<typeof generateText>[0];
      if (opts.useMemory !== false && opts.brainName && flow) {
        try {
          const { retrieveBrainMemory, formatMemoriesAsContext } = await import("@/lib/brain-memory.server");
          const mems = await retrieveBrainMemory({ brainName: opts.brainName, flow, niche: opts.niche, limit: 10 });
          const ctx = formatMemoriesAsContext(mems);
          if (ctx) {
            const currentSystem = (requestBody as { system?: string }).system ?? "";
            (requestBody as { system?: string }).system = currentSystem ? `${ctx}\n\n---\n${currentSystem}` : ctx;
          }
        } catch {}
      }

      // 5. Core execution
      const result = await coreGenerate(opts, requestBody, ck, flow);
      return result;
    }
  );
}

async function coreGenerate(
  opts: GenerateOptions,
  requestBody: Parameters<typeof generateText>[0],
  ck: string | null,
  flow: string | undefined
): Promise<GenerateResult> {
  const startedAt = Date.now();

  const nativeResult = (reason: string): GenerateResult => {
    const text = nativeSynthesize({
      request: requestBody,
      flow: flow ?? opts.flow ?? null,
      brainName: opts.brainName ?? null,
    });
    void logCall({
      userId: opts.userId,
      taskType: opts.taskType,
      provider: "openai",
      model: `native:${reason}`,
      status: "fallback",
      latencyMs: Date.now() - startedAt,
      attempt: 0,
      costCredits: 0,
      brain: opts.brainName ?? null,
      flow: flow ?? null,
      native: true,
    });
    const out: GenerateResult = {
      text,
      provider: "openai",
      model: "nexora-native",
      attempts: 0,
      latencyMs: Date.now() - startedAt,
      raw: { text, native: true } as unknown as GenerateTextReturn,
    };
    if (ck) cacheSet(ck, out, Math.min(opts.cacheTtlMs ?? 600_000, 600_000));
    return out;
  };

  // Soberania: modo nativo nunca toca em provider externo.
  if (resolveAiMode() === "native") return nativeResult("mode");

  let chain: ChainEntry[];
  try {
    chain = opts.chain ?? buildChain(opts.taskType);
  } catch {
    return nativeResult("no_provider");
  }
  if (!chain.length) return nativeResult("empty_chain");

  let lastErr: unknown;
  for (let i = 0; i < chain.length; i++) {
    const { provider, model } = chain[i];
    const attemptStart = Date.now();
    try {
      const result = await generateText({
        ...requestBody,
        model: getModel(provider, model),
      } as Parameters<typeof generateText>[0]);
      
      const latency = Date.now() - attemptStart;
      breakerRecordSuccess(provider);
      
      await logCall({
        userId: opts.userId,
        taskType: opts.taskType,
        provider,
        model,
        status: i === 0 ? "ok" : "fallback",
        latencyMs: latency,
        attempt: i + 1,
        costCredits: opts.costCredits,
        brain: opts.brainName ?? null,
        flow: flow ?? null,
        native: false,
      });

      // Cost tracking
      try {
        const usage = (result as any).usage;
        const tokensInput = Number(usage?.promptTokens ?? usage?.inputTokens ?? 0);
        const tokensOutput = Number(usage?.completionTokens ?? usage?.outputTokens ?? 0);
        const { trackAICost } = await import("@/lib/cost-intelligence.server");
        trackAICost({
          flow: flow ?? "unknown",
          brain: opts.brainName ?? null,
          model: `${provider}/${model}`,
          tokensInput,
          tokensOutput,
          meta: { provider, userId: opts.userId ?? null, projectId: opts.projectId ?? null, attempts: i + 1, latencyMs: latency },
        });
      } catch {}

      const out: GenerateResult = {
        text: result.text,
        output: (result as any).output,
        provider,
        model,
        attempts: i + 1,
        latencyMs: Date.now() - startedAt,
        raw: result,
      };
      
      if (ck) cacheSet(ck, out, opts.cacheTtlMs ?? 3600_000);

      // Brain execution memory log
      if (opts.brainName) {
        void (async () => {
          try {
            const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
            await supabaseAdmin.from("nexora_brain_execution_memory").insert({
              brain_id: `brain_${opts.brainName!.toLowerCase().replace(/\s+/g, "_")}`,
              task_ref: flow ?? opts.taskType,
              decisions: [`gateway:${provider}/${model}`, `attempts:${i + 1}`] as never,
              errors: [] as never,
              improvements: [] as never,
              alternatives: [] as never,
              duration_ms: Date.now() - startedAt,
              quality: 0.7,
              confidence: 0.7,
              used_gateway: true,
            });
          } catch {}
        })();
      }
      
      return out;
    } catch (err) {
      lastErr = err;
      const latency = Date.now() - attemptStart;
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[ai-gateway] ${provider}/${model} attempt ${i + 1} failed:`, msg);
      
      const permanent = isProviderBillingError(err) || /401|403|invalid.*key|unauthorized/i.test(msg);
      breakerRecordFailure(provider, permanent);
      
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
        brain: opts.brainName ?? null,
        flow: flow ?? null,
        native: false,
      });

      if ((permanent || isProviderBillingError(err) || !isTransient(err)) && i < chain.length - 1) {
        continue;
      }
      if (i < chain.length - 1) {
        await new Promise((r) => setTimeout(r, 400 * (i + 1)));
      }
    }
  }
  // Nenhum provider respondeu: o sistema continua funcional pelo motor nativo.
  console.error("[ai-gateway] todos os providers falharam; usando motor nativo", lastErr);
  return nativeResult("all_failed");
}


/**
 * Cadeia de modelos resolvida em runtime (para consumidores de streaming).
 * Nenhum caller escolhe provider/modelo — apenas a classe da tarefa.
 */
export function resolveChainModels(taskType: TaskType): Array<{
  provider: ProviderId;
  model: string;
  languageModel: LanguageModel;
}> {
  // Soberania: sem chave ou em modo nativo, devolve cadeia vazia (o caller
  // deve seguir pelo motor nativo em vez de lançar erro).
  if (resolveAiMode() === "native") return [];
  try {
    return buildChain(taskType).map((e) => ({
      provider: e.provider,
      model: e.model,
      languageModel: getModel(e.provider, e.model),
    }));
  } catch {
    return [];
  }
}

/** Saúde/health-check dos providers (circuit breaker + chaves configuradas). */
export function getProviderHealth(): Array<{
  provider: ProviderId;
  configured: boolean;
  open: boolean;
  failures: number;
}> {
  const cfg: Record<string, boolean> = {
    openai: !!process.env.OPENAI_API_KEY,
    anthropic: !!process.env.ANTHROPIC_API_KEY,
  };
  return (["openai", "anthropic"] as ProviderId[]).map((p) => ({
    provider: p,
    configured: !!cfg[p],
    open: breakerOpen(p),
    failures: breakers.get(p)?.failures ?? 0,
  }));
}

export const aiGateway = { generate, resolveChainModels, getProviderHealth };
