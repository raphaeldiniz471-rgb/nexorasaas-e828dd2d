/**
 * NEXORA — GUARD DE CONTAS POR IP (camada servidor).
 *
 * Toda criação de conta passa por aqui:
 *   reserve (lock atômico) → criação da conta → commit (IP ↔ conta)
 * Fluxos que criam a conta fora do nosso controle (OAuth) usam `enforce`,
 * que bloqueia e remove a conta recém-criada quando o IP já tem 2 contas.
 */
import { createHash, createHmac, randomUUID } from "node:crypto";
import { getRequest, getRequestHeader } from "@tanstack/react-start/server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { extractClientIp, blockedPayload, IP_LIMIT_CODE } from "./signup-ip-policy";

/** Pepper server-only — nunca sai do servidor, garante hash não reversível. */
function pepper(): string {
  return (
    process.env["SIGNUP_IP_PEPPER"] ??
    process.env["SUPABASE_SERVICE_ROLE_KEY"] ??
    process.env["SUPABASE_URL"] ??
    "nexora-signup-ip"
  );
}

export function hashIp(ip: string): string {
  return createHmac("sha256", pepper()).update(`ip:${ip}`).digest("hex");
}

export function hashDevice(signal: string | null | undefined): string | null {
  if (!signal) return null;
  const trimmed = signal.trim();
  if (trimmed.length < 8) return null;
  return createHash("sha256").update(`${pepper()}|device:${trimmed}`).digest("hex");
}

export type RequestIdentity = {
  ipHash: string | null;
  deviceHash: string | null;
  requestId: string;
};

/**
 * Identidade da requisição derivada apenas do servidor.
 * O cliente pode enviar `deviceSignal` (camada complementar), mas nunca o IP.
 */
export function requestIdentity(deviceSignal?: string | null): RequestIdentity {
  let ip: string | null = null;
  try {
    const request = getRequest();
    ip = extractClientIp(request.headers);
  } catch {
    ip = null;
  }
  const userAgent = (() => {
    try {
      return getRequestHeader("user-agent") ?? null;
    } catch {
      return null;
    }
  })();
  return {
    ipHash: ip ? hashIp(ip) : null,
    deviceHash: hashDevice(deviceSignal ? `${deviceSignal}|${userAgent ?? ""}` : userAgent),
    requestId: randomUUID(),
  };
}

type Rpc = { data: unknown; error: { message: string } | null };

async function rpc(fn: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const { data, error } = (await (supabaseAdmin as unknown as {
    rpc: (name: string, args: Record<string, unknown>) => Promise<Rpc>;
  }).rpc(fn, args)) as Rpc;
  if (error) throw new Error(`SIGNUP_IP_GUARD_FAILED: ${error.message}`);
  return (data ?? {}) as Record<string, unknown>;
}

export type ReserveResult =
  | { allowed: true; claim: string; ipHash: string; deviceHash: string | null; requestId: string }
  | { allowed: false; code: string; message: string; detail: string };

/** Reserva uma vaga para o IP antes de criar a conta (atômico no banco). */
export async function reserveSignupSlot(route: string, deviceSignal?: string | null): Promise<ReserveResult> {
  const identity = requestIdentity(deviceSignal);
  if (!identity.ipHash) {
    // Sem IP confiável não liberamos cadastro silenciosamente: registramos e bloqueamos.
    return { ...blockedPayload(IP_LIMIT_CODE), allowed: false } as ReserveResult;
  }
  const result = await rpc("signup_ip_reserve", {
    _ip_hash: identity.ipHash,
    _route: route,
    _device_hash: identity.deviceHash,
    _request_id: identity.requestId,
    _ttl_seconds: 600,
  });
  if (result["allowed"] !== true) {
    const code = String(result["code"] ?? IP_LIMIT_CODE);
    return { ...blockedPayload(code as typeof IP_LIMIT_CODE), allowed: false } as ReserveResult;
  }
  return {
    allowed: true,
    claim: String(result["claim"]),
    ipHash: identity.ipHash,
    deviceHash: identity.deviceHash,
    requestId: identity.requestId,
  };
}

export async function commitSignupSlot(claim: string, userId: string): Promise<void> {
  await rpc("signup_ip_commit", { _claim: claim, _user_id: userId });
}

export async function releaseSignupSlot(claim: string, reason: string): Promise<void> {
  try {
    await rpc("signup_ip_release", { _claim: claim, _reason: reason });
  } catch {
    /* a reserva expira sozinha */
  }
}

/** Contagem atual de contas para o IP da requisição (pré-checagem). */
export async function currentIpAccountCount(deviceSignal?: string | null): Promise<{ ipHash: string | null; count: number }> {
  const identity = requestIdentity(deviceSignal);
  if (!identity.ipHash) return { ipHash: null, count: 0 };
  const { data, error } = (await (supabaseAdmin as unknown as {
    rpc: (name: string, args: Record<string, unknown>) => Promise<Rpc>;
  }).rpc("signup_ip_count", { _ip_hash: identity.ipHash })) as Rpc;
  if (error) throw new Error(`SIGNUP_IP_GUARD_FAILED: ${error.message}`);
  return { ipHash: identity.ipHash, count: Number(data ?? 0) };
}

export type EnforceResult = { allowed: boolean; code: string };

/**
 * Fluxos alternativos (OAuth/magic link/convite): valida o vínculo IP ↔ conta
 * já criada. Quando bloqueado, a conta é removida imediatamente (nenhum
 * trial, perfil ou organização sobrevive) — via cascade em auth.users.
 */
/** Janela em que uma conta ainda é considerada "recém-criada" (cadastro em curso). */
const FRESH_SIGNUP_WINDOW_MS = 15 * 60 * 1000;

async function isFreshSignup(userId: string): Promise<boolean> {
  try {
    const { data } = await supabaseAdmin.auth.admin.getUserById(userId);
    const createdAt = data?.user?.created_at ? Date.parse(data.user.created_at) : NaN;
    if (Number.isNaN(createdAt)) return false;
    return Date.now() - createdAt <= FRESH_SIGNUP_WINDOW_MS;
  } catch {
    // Sem certeza de que é cadastro novo, nunca removemos a conta.
    return false;
  }
}

export async function enforceSignupForUser(
  userId: string,
  route: string,
  deviceSignal?: string | null,
): Promise<EnforceResult> {
  const identity = requestIdentity(deviceSignal);
  if (!identity.ipHash) return { allowed: true, code: "NO_TRUSTED_IP" };
  const result = await rpc("signup_ip_enforce", {
    _ip_hash: identity.ipHash,
    _user_id: userId,
    _route: route,
    _device_hash: identity.deviceHash,
    _request_id: identity.requestId,
  });
  if (result["allowed"] === true) return { allowed: true, code: String(result["code"] ?? "BOUND") };

  // Contas já existentes (login normal em rede compartilhada) NUNCA são
  // bloqueadas nem removidas: o limite vale apenas para cadastros em curso.
  if (!(await isFreshSignup(userId))) return { allowed: true, code: "EXISTING_ACCOUNT" };

  await deleteBlockedAccount(userId);
  return { allowed: false, code: String(result["code"] ?? IP_LIMIT_CODE) };
}

/** Remoção total da conta bloqueada (nunca deixa conta parcial nem trial ativo). */
export async function deleteBlockedAccount(userId: string): Promise<void> {
  try {
    await supabaseAdmin.from("billing_events").delete().eq("user_id", userId);
  } catch {
    /* auditoria não bloqueia a remoção */
  }
  try {
    await supabaseAdmin.auth.admin.deleteUser(userId);
  } catch {
    /* conta será reconciliada na próxima tentativa */
  }
}
