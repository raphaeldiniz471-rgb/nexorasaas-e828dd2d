/**
 * NEXORA — AUDITORIA DE SEGURANÇA COM REDACTION.
 * Nunca registra senha, token completo, secret ou chave privada.
 */
const REDACT_KEYS =
  /(password|senha|token|secret|api[_-]?key|authorization|service[_-]?role|cookie|jwt|private[_-]?key|pepper)/i;

export function redact(value: unknown, depth = 0): unknown {
  if (depth > 4) return "[deep]";
  if (typeof value === "string") return value.length > 300 ? `${value.slice(0, 300)}…` : value;
  if (Array.isArray(value)) return value.slice(0, 25).map((v) => redact(v, depth + 1));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = REDACT_KEYS.test(k) ? "[REDACTED]" : redact(v, depth + 1);
    }
    return out;
  }
  return value;
}

/** Mascara IP para auditoria (IPv4 /24, IPv6 /48). */
export function maskIp(ip: string | null | undefined): string | null {
  if (!ip) return null;
  if (ip.includes(":")) return `${ip.split(":").slice(0, 3).join(":")}::/48`;
  const parts = ip.split(".");
  return parts.length === 4 ? `${parts[0]}.${parts[1]}.${parts[2]}.0/24` : null;
}

export type SecurityEventInput = {
  actorId?: string | null;
  event: string;
  resource?: string | null;
  resourceId?: string | null;
  outcome?: "allowed" | "denied" | "error";
  severity?: "info" | "warn" | "critical";
  ip?: string | null;
  details?: Record<string, unknown>;
};

/** Grava evento de segurança. Nunca lança: auditoria não pode quebrar o fluxo. */
export async function logSecurityAudit(input: SecurityEventInput): Promise<void> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.rpc("log_security_audit", {
      _actor: input.actorId ?? null,
      _event: input.event,
      _resource: input.resource ?? null,
      _resource_id: input.resourceId ?? null,
      _outcome: input.outcome ?? "allowed",
      _severity: input.severity ?? "info",
      _ip_masked: maskIp(input.ip),
      _details: (redact(input.details ?? {}) as Record<string, unknown>) ?? {},
    } as never);
  } catch (error) {
    console.error("[security-audit] falha ao registrar evento", (error as Error)?.message);
  }
}
