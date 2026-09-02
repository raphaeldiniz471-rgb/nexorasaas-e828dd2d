/**
 * NEXORA — POLÍTICA DE CONTAS POR IP (núcleo puro, testável).
 *
 * Regra ABSOLUTA: um endereço IP pode possuir no máximo 5 contas Nexora.
 *   1ª conta → permitida
 *   2ª conta → permitida
 *   3ª conta → BLOQUEADA
 *
 * Este módulo não acessa banco nem rede: contém apenas normalização de IP,
 * extração confiável do IP a partir de headers de proxy confiáveis e a
 * decisão do limite. A execução transacional fica no banco (advisory lock).
 */

export const MAX_ACCOUNTS_PER_IP = 5;

export const IP_LIMIT_CODE = "IP_ACCOUNT_LIMIT" as const;
export const DEVICE_LIMIT_CODE = "DEVICE_ACCOUNT_LIMIT" as const;

export const IP_LIMIT_MESSAGE = "Máximo de contas atingido para este IP.";
export const IP_LIMIT_DETAIL =
  "Este endereço IP já possui o número máximo de contas permitido na Nexora.";

/** Headers preenchidos pela infraestrutura (edge) — nunca pelo cliente final. */
const TRUSTED_IP_HEADERS = [
  "cf-connecting-ip",
  "x-real-ip",
  "x-vercel-forwarded-for",
  "fly-client-ip",
] as const;

/** Normaliza o IP: minúsculas, sem porta, sem prefixo IPv4-mapeado, /64 em IPv6. */
export function normalizeIp(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let ip = raw.trim().toLowerCase();
  if (!ip) return null;
  if (ip.startsWith("[")) ip = ip.slice(1, ip.indexOf("]") > 0 ? ip.indexOf("]") : undefined);
  if (ip.startsWith("::ffff:")) ip = ip.slice(7);
  // IPv4 com porta (1.2.3.4:5678)
  if (/^\d{1,3}(\.\d{1,3}){3}:\d+$/.test(ip)) ip = ip.split(":")[0]!;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) {
    const parts = ip.split(".").map((p) => Number(p));
    if (parts.some((p) => Number.isNaN(p) || p < 0 || p > 255)) return null;
    return parts.join(".");
  }
  if (ip.includes(":")) {
    // IPv6 → agrupa por prefixo /64 (mesma assinatura de rede doméstica)
    const groups = ip.split(":").filter((g) => g !== "");
    if (groups.length === 0) return null;
    return groups.slice(0, 4).join(":");
  }
  return null;
}

/**
 * Extrai o IP real da requisição. Só considera headers definidos pela
 * infraestrutura; `x-forwarded-for` usa o primeiro elemento (cliente),
 * que na edge da Nexora é reescrito pelo proxy confiável.
 */
export function extractClientIp(headers: {
  get(name: string): string | null;
}): string | null {
  for (const header of TRUSTED_IP_HEADERS) {
    const ip = normalizeIp(headers.get(header));
    if (ip) return ip;
  }
  const xff = headers.get("x-forwarded-for");
  if (xff) {
    for (const candidate of xff.split(",")) {
      const ip = normalizeIp(candidate);
      if (ip) return ip;
    }
  }
  return null;
}

export type IpDecision =
  | { allowed: true }
  | { allowed: false; code: typeof IP_LIMIT_CODE | typeof DEVICE_LIMIT_CODE; message: string; detail: string };

/** Decisão determinística do limite (espelha `public.signup_ip_reserve`). */
export function decideSignup(input: {
  accountCount: number;
  pendingClaims?: number;
  deviceAccountCount?: number;
}): IpDecision {
  const total = input.accountCount + (input.pendingClaims ?? 0);
  if (total >= MAX_ACCOUNTS_PER_IP) {
    return { allowed: false, code: IP_LIMIT_CODE, message: IP_LIMIT_MESSAGE, detail: IP_LIMIT_DETAIL };
  }
  if ((input.deviceAccountCount ?? 0) >= MAX_ACCOUNTS_PER_IP) {
    return { allowed: false, code: DEVICE_LIMIT_CODE, message: IP_LIMIT_MESSAGE, detail: IP_LIMIT_DETAIL };
  }
  return { allowed: true };
}

/** Mensagem estruturada devolvida ao frontend. */
export function blockedPayload(code: typeof IP_LIMIT_CODE | typeof DEVICE_LIMIT_CODE) {
  return { ok: false as const, code, message: IP_LIMIT_MESSAGE, detail: IP_LIMIT_DETAIL };
}
