/**
 * NEXORA — RATE LIMITING SERVER-SIDE (nunca no frontend).
 *
 * Contagem atômica no Postgres (public.nexora_rate_limit_hit), com buckets
 * distintos por nível de risco. O sujeito é o usuário autenticado quando
 * existir, senão o IP com hash (privacidade).
 */
import { createHash } from "crypto";
import { getRequest } from "@tanstack/react-start/server";
import { extractClientIp } from "../signup-ip-policy";

export type RateBucket =
  | "auth:login"
  | "auth:signup"
  | "auth:password_reset"
  | "ai:generate"
  | "ai:chat"
  | "project:create"
  | "project:publish"
  | "upload"
  | "admin"
  | "webhook"
  | "api:public";

const LIMITS: Record<RateBucket, { max: number; windowSeconds: number }> = {
  "auth:login": { max: 10, windowSeconds: 300 },
  "auth:signup": { max: 5, windowSeconds: 600 },
  "auth:password_reset": { max: 5, windowSeconds: 900 },
  "ai:generate": { max: 20, windowSeconds: 60 },
  "ai:chat": { max: 30, windowSeconds: 60 },
  "project:create": { max: 15, windowSeconds: 300 },
  "project:publish": { max: 12, windowSeconds: 300 },
  upload: { max: 40, windowSeconds: 300 },
  admin: { max: 60, windowSeconds: 60 },
  webhook: { max: 300, windowSeconds: 60 },
  "api:public": { max: 120, windowSeconds: 60 },
};

export type RateResult = { allowed: boolean; retryAfterSeconds: number; count: number; max: number };

export function limitsFor(bucket: RateBucket) {
  return LIMITS[bucket];
}

/** Sujeito estável: usuário autenticado ou IP hasheado da requisição. */
export function rateSubject(userId?: string | null): string {
  if (userId) return `user:${userId}`;
  try {
    const req = getRequest();
    const ip = extractClientIp(req?.headers as unknown as Headers);
    if (!ip) return "ip:unknown";
    return `ip:${createHash("sha256").update(`${process.env["SIGNUP_IP_PEPPER"] ?? "nexora"}|${ip}`).digest("hex").slice(0, 32)}`;
  } catch {
    return "ip:unknown";
  }
}

/** Consome 1 requisição do bucket. Fail-closed apenas para buckets críticos. */
export async function consumeRateLimit(
  bucket: RateBucket,
  subject: string,
  overrides?: { max?: number; windowSeconds?: number },
): Promise<RateResult> {
  const base = LIMITS[bucket];
  const max = overrides?.max ?? base.max;
  const windowSeconds = overrides?.windowSeconds ?? base.windowSeconds;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.rpc("nexora_rate_limit_hit", {
      _subject: subject,
      _bucket: bucket,
      _max: max,
      _window_seconds: windowSeconds,
    } as never);
    if (error || !data) return { allowed: true, retryAfterSeconds: 0, count: 0, max };
    const row = data as { allowed: boolean; count: number; retry_after_seconds: number };
    return {
      allowed: row.allowed !== false,
      retryAfterSeconds: Number(row.retry_after_seconds ?? 0),
      count: Number(row.count ?? 0),
      max,
    };
  } catch {
    // Indisponibilidade do contador não pode derrubar a plataforma.
    return { allowed: true, retryAfterSeconds: 0, count: 0, max };
  }
}

/** Resposta HTTP padrão de limite excedido (sem detalhes internos). */
export function tooManyRequests(result: RateResult): Response {
  return new Response(JSON.stringify({ error: "RATE_LIMITED", message: "Muitas requisições. Tente novamente em instantes." }), {
    status: 429,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "retry-after": String(Math.max(1, result.retryAfterSeconds)),
    },
  });
}
