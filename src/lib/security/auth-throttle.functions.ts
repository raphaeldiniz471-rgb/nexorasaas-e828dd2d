/**
 * NEXORA — FREIO SERVER-SIDE DE AUTENTICAÇÃO.
 *
 * O frontend nunca decide o limite: ele apenas consulta o backend antes de
 * tentar login / cadastro / recuperação de senha. A contagem é atômica no
 * Postgres por IP hasheado (e por usuário quando houver).
 */
import { createServerFn } from "@tanstack/react-start";

export type AuthThrottleAction = "login" | "signup" | "password_reset";

const BUCKET = {
  login: "auth:login",
  signup: "auth:signup",
  password_reset: "auth:password_reset",
} as const;

export type AuthThrottleResult = { allowed: boolean; retryAfterSeconds: number; message?: string };

export const guardAuthAttempt = createServerFn({ method: "POST" })
  .inputValidator((input: { action?: string } | undefined): { action: AuthThrottleAction } => {
    const action = String(input?.action ?? "login");
    if (action !== "login" && action !== "signup" && action !== "password_reset") {
      throw new Error("Ação inválida.");
    }
    return { action };
  })
  .handler(async ({ data }): Promise<AuthThrottleResult> => {
    const { consumeRateLimit, rateSubject } = await import("./rate-limit.server");
    const { logSecurityAudit } = await import("./audit-log.server");
    const result = await consumeRateLimit(BUCKET[data.action], rateSubject(null));
    if (result.allowed) return { allowed: true, retryAfterSeconds: 0 };

    await logSecurityAudit({
      event: `auth.throttled.${data.action}`,
      resource: "auth",
      outcome: "denied",
      severity: "warn",
      details: { count: result.count, max: result.max },
    });

    return {
      allowed: false,
      retryAfterSeconds: result.retryAfterSeconds,
      message: "Muitas tentativas. Aguarde alguns instantes e tente novamente.",
    };
  });
