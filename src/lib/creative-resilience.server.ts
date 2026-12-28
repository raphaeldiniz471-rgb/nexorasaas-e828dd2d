/**
 * NEXORA CREATIVE RESILIENCE
 * ---------------------------------------------------------------------------
 * Blindagem nativa do Nexora Native Render Engine — sem IA externa.
 *  - Classificação determinística de falhas (transitória x terminal)
 *  - Retry com backoff exponencial + jitter
 *  - Circuit breaker persistido no banco (nexora_engine_breaker)
 *  - Lease lock de job (evita renderização duplicada / concorrência)
 */

export type FailureClass = "transient" | "terminal" | "blocked";

export type ClassifiedError = {
  kind: FailureClass;
  status: number;
  code: string;
  message: string;
  retryAfterMs: number;
};

const BREAKER_ID = "nexora-render-engine";
const OPEN_AFTER = 5;              // falhas consecutivas para abrir
const OPEN_FOR_MS = 5 * 60 * 1000; // meia-vida do disjuntor aberto

/** Classifica qualquer erro do motor de forma determinística. */
export function classifyError(e: unknown): ClassifiedError {
  const err = e as { status?: number; code?: string; message?: string };
  const status = Number(err?.status ?? 0);
  const code = String(err?.code ?? "engine_error");
  const message = String(err?.message ?? "Falha inesperada no motor Nexora.");
  const lower = `${code} ${message}`.toLowerCase();

  if (
    lower.includes("credit_balance") ||
    lower.includes("insufficient_quota") ||
    lower.includes("billing")
  ) {
    return { kind: "blocked", status: status || 402, code: "credits_exhausted", message, retryAfterMs: 0 };
  }
  if (status === 401 || status === 403 || lower.includes("no_key")) {
    return { kind: "blocked", status: status || 401, code: "engine_unauthorized", message, retryAfterMs: 0 };
  }
  if (status === 429) {
    return { kind: "transient", status, code: "rate_limited", message, retryAfterMs: 4000 };
  }
  if (status >= 500 || status === 0 || lower.includes("fetch") || lower.includes("network")) {
    return { kind: "transient", status: status || 503, code: "upstream_unavailable", message, retryAfterMs: 1500 };
  }
  return { kind: "terminal", status: status || 400, code, message, retryAfterMs: 0 };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Retry com backoff exponencial + jitter, apenas para falhas transitórias. */
export async function withRetry<T>(
  fn: () => Promise<T>,
  opts: { attempts?: number; baseMs?: number } = {},
): Promise<T> {
  const attempts = opts.attempts ?? 3;
  const explicitBase = opts.baseMs;
  const baseMs = explicitBase ?? 900;
  let last: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (e) {
      last = e;
      const c = classifyError(e);
      if (c.kind !== "transient" || i === attempts - 1) throw e;
      const step = explicitBase ?? (c.retryAfterMs || baseMs);
      const wait = Math.round(step * Math.pow(2, i) * (0.7 + Math.random() * 0.6));
      await sleep(Math.min(wait, 15000));
    }
  }
  throw last;
}

/* ========================= CIRCUIT BREAKER ========================= */

type BreakerRow = { state: string; failures: number; reopen_at: string | null; last_error: string | null };

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export async function breakerStatus(): Promise<{ open: boolean; reason: string | null }> {
  try {
    const db = await admin();
    const { data } = await db
      .from("nexora_engine_breaker")
      .select("state,failures,reopen_at,last_error")
      .eq("id", BREAKER_ID)
      .maybeSingle();
    const row = data as BreakerRow | null;
    if (!row || row.state !== "open") return { open: false, reason: null };
    const reopen = row.reopen_at ? Date.parse(row.reopen_at) : 0;
    if (reopen && Date.now() > reopen) {
      await db.from("nexora_engine_breaker")
        .update({ state: "half_open", updated_at: new Date().toISOString() } as never)
        .eq("id", BREAKER_ID);
      return { open: false, reason: null };
    }
    return { open: true, reason: row.last_error };
  } catch {
    return { open: false, reason: null };
  }
}

export async function recordSuccess(): Promise<void> {
  try {
    const db = await admin();
    await db.from("nexora_engine_breaker").upsert({
      id: BREAKER_ID, state: "closed", failures: 0, last_error: null,
      opened_at: null, reopen_at: null, updated_at: new Date().toISOString(),
    } as never);
  } catch { /* estado do disjuntor nunca derruba o job */ }
}

export async function recordFailure(c: ClassifiedError): Promise<void> {
  try {
    const db = await admin();
    const { data } = await db
      .from("nexora_engine_breaker").select("failures").eq("id", BREAKER_ID).maybeSingle();
    const failures = Number((data as { failures?: number } | null)?.failures ?? 0) + 1;
    const shouldOpen = c.kind === "blocked" || failures >= OPEN_AFTER;
    await db.from("nexora_engine_breaker").upsert({
      id: BREAKER_ID,
      state: shouldOpen ? "open" : "closed",
      failures,
      last_error: c.message.slice(0, 400),
      opened_at: shouldOpen ? new Date().toISOString() : null,
      reopen_at: shouldOpen ? new Date(Date.now() + OPEN_FOR_MS).toISOString() : null,
      updated_at: new Date().toISOString(),
    } as never);
  } catch { /* idem */ }
}

/* ========================= JOB LEASE LOCK ========================= */

const LEASE_MS = 90 * 1000;

/** Tenta adquirir a lease do job. Retorna o token ou null se outro tick detém o lock. */
export async function acquireLease(jobId: string): Promise<string | null> {
  const db = await admin();
  const token = crypto.randomUUID();
  const now = new Date();
  const { data } = await db
    .from("nexora_creative_jobs")
    .update({
      lock_token: token,
      locked_until: new Date(now.getTime() + LEASE_MS).toISOString(),
    } as never)
    .eq("id", jobId)
    .or(`locked_until.is.null,locked_until.lt.${now.toISOString()}`)
    .select("id")
    .maybeSingle();
  return data ? token : null;
}

export async function releaseLease(jobId: string, token: string): Promise<void> {
  try {
    const db = await admin();
    await db.from("nexora_creative_jobs")
      .update({ lock_token: null, locked_until: null } as never)
      .eq("id", jobId)
      .eq("lock_token", token);
  } catch { /* lease expira sozinha */ }
}
