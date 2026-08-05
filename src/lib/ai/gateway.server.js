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
import { generateText } from "ai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";
// Nexora — independente: OpenAI + Anthropic com chaves próprias da Nexora.
// Lovable AI Gateway permanece PROIBIDO (mem://constraints/zero-lovable).
const BASE_CHAINS = {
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
const breakers = new Map();
const BREAKER_THRESHOLD = 5;
const BREAKER_COOLDOWN_MS = 60000;
function breakerOpen(p) {
    const b = breakers.get(p);
    return !!b && b.openUntil > Date.now();
}
function breakerRecordFailure(p, permanent) {
    const b = breakers.get(p) ?? { failures: 0, openUntil: 0 };
    b.failures += permanent ? BREAKER_THRESHOLD : 1;
    if (b.failures >= BREAKER_THRESHOLD)
        b.openUntil = Date.now() + BREAKER_COOLDOWN_MS;
    breakers.set(p, b);
}
function breakerRecordSuccess(p) {
    breakers.set(p, { failures: 0, openUntil: 0 });
}
const registeredBrains = new Set();
function buildChain(taskType) {
    const hasAnthropic = !!process.env.ANTHROPIC_API_KEY;
    const hasOpenAI = !!process.env.OPENAI_API_KEY;
    const filtered = BASE_CHAINS[taskType].filter((e) => {
        if (breakerOpen(e.provider))
            return false;
        if (e.provider === "anthropic")
            return hasAnthropic;
        if (e.provider === "openai")
            return hasOpenAI;
        return false;
    });
    if (filtered.length)
        return filtered;
    // Fallback: se todos os breakers estão abertos, força reset para permitir recuperação.
    const anyKey = hasAnthropic || hasOpenAI;
    if (anyKey) {
        breakers.clear();
        return BASE_CHAINS[taskType].filter((e) => (e.provider === "anthropic" && hasAnthropic) ||
            (e.provider === "openai" && hasOpenAI));
    }
    throw new Error("[NEXORA] Nenhuma chave de IA configurada. Cadastre OPENAI_API_KEY ou ANTHROPIC_API_KEY.");
}
function isTransient(err) {
    const msg = err instanceof Error ? err.message : String(err);
    return /\b(524|502|503|504|500|429|timeout|ETIMEDOUT|ECONNRESET|fetch failed|overloaded)\b/i.test(msg);
}
function isProviderBillingError(err) {
    const msg = err instanceof Error ? err.message : String(err);
    return /Payment Required|402|quota|billing|credit balance|not enough credits|too low/i.test(msg);
}
function getModel(provider, model) {
    if (provider === "anthropic") {
        const key = process.env.ANTHROPIC_API_KEY;
        if (!key)
            throw new Error("ANTHROPIC_API_KEY missing");
        return createAnthropic({ apiKey: key })(model);
    }
    if (provider === "openai") {
        const key = process.env.OPENAI_API_KEY;
        if (!key)
            throw new Error("OPENAI_API_KEY missing");
        return createOpenAI({ apiKey: key })(model);
    }
    throw new Error(`[NEXORA] provider ${provider} não suportado.`);
}
const cacheStore = new Map();
const CACHE_MAX = 500;
function cacheKey(taskType, req) {
    // hash leve sem deps externas
    const s = `${taskType}::${JSON.stringify(req)}`;
    let h = 5381;
    for (let i = 0; i < s.length; i++)
        h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return `k${h}`;
}
function cacheGet(key) {
    const e = cacheStore.get(key);
    if (!e)
        return null;
    if (e.expires < Date.now()) {
        cacheStore.delete(key);
        return null;
    }
    return e.value;
}
function cacheSet(key, value, ttlMs) {
    if (cacheStore.size >= CACHE_MAX) {
        const first = cacheStore.keys().next().value;
        if (first)
            cacheStore.delete(first);
    }
    cacheStore.set(key, { value, expires: Date.now() + ttlMs });
}
// ---------- Rate limit por usuário (token bucket) ----------
const buckets = new Map();
const RATE_CAPACITY = 30; // 30 requisições
const RATE_REFILL_PER_SEC = 0.5; // ~30 req/min
function checkRate(userId) {
    if (!userId)
        return true;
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
async function logCall(entry) {
    try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        await supabaseAdmin.from("ai_gateway_calls").insert({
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
        });
    }
    catch (err) {
        console.error("[ai-gateway] telemetry failed", err);
    }
}
export async function generate(opts) {
    if (opts.rateLimit !== false && !checkRate(opts.userId)) {
        throw new Error("RATE_LIMIT: muitas requisições, tente em alguns segundos");
    }
    // Hard enforcement de regras do Cérebro (globais + por área).
    if (opts.ruleCategory) {
        const req = opts.request;
        let text = typeof req.prompt === "string" ? req.prompt : "";
        if (Array.isArray(req.messages)) {
            text += "\n" + req.messages.map((m) => (typeof m.content === "string" ? m.content : JSON.stringify(m.content ?? ""))).join("\n");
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
    // FASE 5 — Orchestrator awareness (recomendação, não substitui gateway).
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
            }
            catch (e) {
                console.warn("[ai-gateway] orchestrator log failed", e?.message);
            }
        })();
        // FASE 5.1 — Autoregistro do cérebro (fire-and-forget, dedup por sessão).
        if (!registeredBrains.has(`${opts.brainName}::${flow}`)) {
            registeredBrains.add(`${opts.brainName}::${flow}`);
            void (async () => {
                try {
                    const { registerBrain } = await import("@/lib/brain-registry.server");
                    await registerBrain({
                        brainName: opts.brainName,
                        flow: flow,
                        purpose: `Auto-registered on first execution (${opts.taskType})`,
                        active: true,
                    });
                }
                catch (e) {
                    console.warn("[ai-gateway] brain autoregister failed", e?.message);
                }
            })();
        }
    }
    // FASE 5 — Brain Memory injection: prepend contexto ao system prompt.
    const useMemory = opts.useMemory !== false && !!opts.brainName && !!flow;
    const requestBody = { ...opts.request };
    if (useMemory) {
        try {
            const { retrieveBrainMemory, formatMemoriesAsContext } = await import("@/lib/brain-memory.server");
            const mems = await retrieveBrainMemory({
                brainName: opts.brainName,
                flow: flow,
                niche: opts.niche,
                limit: 10,
            });
            const ctx = formatMemoriesAsContext(mems);
            if (ctx) {
                const currentSystem = requestBody.system ?? "";
                requestBody.system = currentSystem
                    ? `${ctx}\n\n---\n${currentSystem}`
                    : ctx;
            }
        }
        catch (e) {
            console.warn("[ai-gateway] memory prefetch failed", e?.message);
        }
    }
    // FASE 7.6 — Brain Runtime primeiro (fire-and-forget: registra trace, memória e KPI).
    if (opts.brainName && flow) {
        void (async () => {
            try {
                const { runBrainRuntime } = await import("@/lib/brain-runtime.server");
                const prompt = opts.request.prompt ?? "";
                await runBrainRuntime({
                    data: {
                        brainId: `brain_${opts.brainName.toLowerCase().replace(/\s+/g, "_")}`,
                        taskRef: flow,
                        objective: typeof prompt === "string" ? prompt.slice(0, 500) : flow,
                        domain: opts.ruleCategory ?? flow,
                        context: { niche: opts.niche, projectId: opts.projectId },
                        allowFallback: false,
                    },
                });
            }
            catch (e) {
                console.warn("[ai-gateway] brain runtime trace failed", e?.message);
            }
        })();
    }
    const ck = opts.cacheable ? cacheKey(opts.taskType, requestBody) : null;
    if (ck) {
        const hit = cacheGet(ck);
        if (hit)
            return { ...hit, cached: true };
    }
    const chain = opts.chain ?? buildChain(opts.taskType);
    if (!chain.length)
        throw new Error("ai-gateway: nenhum provider configurado");
    let lastErr;
    const startedAt = Date.now();
    for (let i = 0; i < chain.length; i++) {
        const { provider, model } = chain[i];
        const attemptStart = Date.now();
        try {
            const result = await generateText({
                ...requestBody,
                model: getModel(provider, model),
            });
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
            // FASE 5 — Cost tracking a partir do usage retornado pelo SDK.
            try {
                const usage = result.usage;
                const tokensInput = Number(usage?.promptTokens ?? usage?.inputTokens ?? 0);
                const tokensOutput = Number(usage?.completionTokens ?? usage?.outputTokens ?? 0);
                const { trackAICost } = await import("@/lib/cost-intelligence.server");
                trackAICost({
                    flow: flow ?? "unknown",
                    brain: opts.brainName ?? null,
                    model: `${provider}/${model}`,
                    tokensInput,
                    tokensOutput,
                    meta: {
                        provider,
                        userId: opts.userId ?? null,
                        projectId: opts.projectId ?? null,
                        attempts: i + 1,
                        latencyMs: latency,
                    },
                });
            }
            catch (e) {
                console.warn("[ai-gateway] cost tracking failed", e?.message);
            }
            const out = {
                text: result.text,
                output: result.output,
                provider,
                model,
                attempts: i + 1,
                latencyMs: Date.now() - startedAt,
                raw: result,
            };
            if (ck)
                cacheSet(ck, out, opts.cacheTtlMs ?? 3600000);
            // FASE 7.6 — KPI oficial de independência: cada chamada real ao provider = used_gateway.
            if (opts.brainName) {
                void (async () => {
                    try {
                        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
                        await supabaseAdmin.from("nexora_brain_execution_memory").insert({
                            brain_id: `brain_${opts.brainName.toLowerCase().replace(/\s+/g, "_")}`,
                            task_ref: flow ?? opts.taskType,
                            decisions: [`gateway:${provider}/${model}`, `attempts:${i + 1}`],
                            errors: [],
                            improvements: [],
                            alternatives: [],
                            duration_ms: Date.now() - startedAt,
                            quality: 0.7,
                            confidence: 0.7,
                            used_gateway: true,
                        });
                    }
                    catch { /* noop */ }
                })();
                // FASE 8.1 — Self-Growth ingest após fallback do gateway (aprende do output externo).
                void (async () => {
                    try {
                        const sg = await import("@/lib/brain-self-growth.server");
                        const brainId = `brain_${opts.brainName.toLowerCase().replace(/\s+/g, "_")}`;
                        await sg.knowledgeFactoryIngest({
                            brainId,
                            brainName: opts.brainName,
                            task: flow ?? opts.taskType, output: result.text ?? "", quality: 0.7,
                        });
                        await sg.selfGrowthTick(opts.brainName);
                    }
                    catch { /* noop */ }
                })();
            }
            return out;
        }
        catch (err) {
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
            // FASE 5.0 — Cost tracking também em falha (tokens=0, mantém histórico completo).
            try {
                const { trackAICost } = await import("@/lib/cost-intelligence.server");
                trackAICost({
                    flow: flow ?? "unknown",
                    brain: opts.brainName ?? null,
                    model: `${provider}/${model}`,
                    tokensInput: 0,
                    tokensOutput: 0,
                    meta: { provider, status: "error", errorCode: msg.slice(0, 200), attempts: i + 1, latencyMs: latency },
                });
            }
            catch { /* noop */ }
            // Retry inteligente: erros permanentes/billing/não-transientes → pula direto pro próximo provider.
            if ((permanent || isProviderBillingError(err) || !isTransient(err)) && i < chain.length - 1) {
                continue;
            }
            if (i < chain.length - 1) {
                await new Promise((r) => setTimeout(r, 400 * (i + 1)));
            }
        }
    }
    throw lastErr ?? new Error("ai-gateway: all models failed");
}
/**
 * Cadeia de modelos resolvida em runtime (para consumidores de streaming).
 * Nenhum caller escolhe provider/modelo — apenas a classe da tarefa.
 */
export function resolveChainModels(taskType) {
    return buildChain(taskType).map((e) => ({
        provider: e.provider,
        model: e.model,
        languageModel: getModel(e.provider, e.model),
    }));
}
/** Saúde/health-check dos providers (circuit breaker + chaves configuradas). */
export function getProviderHealth() {
    const cfg = {
        openai: !!process.env.OPENAI_API_KEY,
        anthropic: !!process.env.ANTHROPIC_API_KEY,
    };
    return ["openai", "anthropic"].map((p) => ({
        provider: p,
        configured: !!cfg[p],
        open: breakerOpen(p),
        failures: breakers.get(p)?.failures ?? 0,
    }));
}
export const aiGateway = { generate, resolveChainModels, getProviderHealth };
