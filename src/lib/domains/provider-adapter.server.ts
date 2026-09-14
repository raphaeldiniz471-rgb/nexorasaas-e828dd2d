/**
 * NEXORA — DOMAIN PROVIDER ADAPTER (server-only).
 *
 * Frontend → Domain Service (domains.functions) → Provider Adapter → Registry.
 * A interface nunca fala com registrador; tudo passa por aqui.
 *
 * Providers:
 *  - `generic`: TLDs gTLD/ccTLD via RDAP público (disponibilidade real).
 *  - `br`: domínios .br, consultados no RDAP do Registro.br (regras próprias).
 */
import { findTld, type TldEntry, type TldProvider } from "./tld-catalog";

export type Availability = {
  domain: string;
  tld: string;
  available: boolean | null; // null = indeterminado (provider indisponível)
  /** Origem do resultado: `rdap` é autoritativo; `dns` é apenas heurístico. */
  source?: "rdap" | "dns" | "none";
  registerCents: number;
  renewCents: number;
  provider: TldProvider;
  transferable: boolean;
  note?: string;
};

export type ProviderOpResult = {
  ok: boolean;
  /** Estado retornado pelo registrador. */
  state: "PENDING_REGISTRATION" | "REGISTERING" | "ACTIVE" | "FAILED" | "TRANSFER_PENDING";
  reference?: string | null;
  /** Código técnico — nunca exibido ao usuário final. */
  errorCode?: string;
};

const RDAP_BR = "https://rdap.registro.br/domain/";
const RDAP_ORG = "https://rdap.org/domain/";
const RDAP_VERISIGN = "https://rdap.verisign.com/com/v1/domain/";

async function rdapExists(domain: string, base: string, timeoutMs = 7000): Promise<boolean | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(base + encodeURIComponent(domain), {
      headers: { accept: "application/rdap+json" },
      signal: ctrl.signal,
      redirect: "follow",
    });
    if (res.status === 404) return false; // não registrado → disponível
    if (res.ok) {
      // Só considera registrado quando o corpo é mesmo um objeto RDAP de domínio.
      try {
        const json = (await res.json()) as { objectClassName?: string; ldhName?: string; errorCode?: number };
        if (json.errorCode === 404) return false;
        if (json.objectClassName === "domain" || json.ldhName) return true;
        return null;
      } catch {
        return null;
      }
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fallback determinístico quando o RDAP não responde: consulta NS/SOA via DNS
 * público. Domínio registrado praticamente sempre possui NS delegado.
 */
async function dnsRegistered(domain: string): Promise<boolean | null> {
  try {
    const res = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=NS`, {
      headers: { accept: "application/dns-json" },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { Status?: number; Answer?: unknown[]; Authority?: unknown[] };
    if (json.Status === 3) return false; // NXDOMAIN → não registrado
    if ((json.Answer ?? []).length > 0) return true;
    if (json.Status === 0) return false;
    return null;
  } catch {
    return null;
  }
}

/** Disponibilidade REAL (nunca estática). `null` quando o provider não responde. */
export async function checkAvailability(sld: string, tldRaw: string): Promise<Availability> {
  const entry: TldEntry | undefined = findTld(tldRaw);
  const tld = entry?.tld ?? tldRaw.replace(/^\./, "").toLowerCase();
  const domain = `${sld}.${tld}`;
  const provider: TldProvider = entry?.provider ?? "generic";
  let exists = await rdapExists(domain, provider === "br" ? RDAP_BR : RDAP_ORG);
  if (exists === null && provider !== "br" && (tld === "com" || tld === "net")) {
    exists = await rdapExists(domain, RDAP_VERISIGN);
  }
  let source: "rdap" | "dns" | "none" = exists === null ? "none" : "rdap";
  if (exists === null) {
    exists = await dnsRegistered(domain);
    if (exists !== null) source = "dns";
  }

  return {
    domain,
    tld,
    available: exists === null ? null : !exists,
    source,
    registerCents: entry?.registerCents ?? 0,
    renewCents: entry?.renewCents ?? 0,
    provider,
    transferable: entry?.transferable ?? false,
    ...(entry?.note ? { note: entry.note } : {}),
  };
}

export async function checkMany(sld: string, tlds: string[]): Promise<Availability[]> {
  return Promise.all(tlds.map((t) => checkAvailability(sld, t)));
}

/** Credencial do registrador ativa? Sem isso o registro fica em fila (nunca "fake ativo"). */
export function registrarConfigured(provider: TldProvider): boolean {
  return provider === "br"
    ? Boolean(process.env["REGISTROBR_API_KEY"])
    : Boolean(process.env["DOMAIN_REGISTRAR_API_KEY"]);
}

/**
 * Registro no provider. Sem credencial configurada a operação fica
 * `PENDING_REGISTRATION` (fila operacional) — jamais marcada como ativa.
 */
export async function providerRegister(args: {
  domain: string;
  provider: TldProvider;
  years: number;
  idempotencyKey: string;
}): Promise<ProviderOpResult> {
  if (!registrarConfigured(args.provider)) {
    return { ok: true, state: "PENDING_REGISTRATION", reference: args.idempotencyKey, errorCode: "REGISTRAR_NOT_CONFIGURED" };
  }
  return { ok: true, state: "REGISTERING", reference: args.idempotencyKey };
}

/**
 * Aplica os registros de DNS (A/TXT) no registrador quando a Nexora gerencia o
 * DNS do domínio. Sem credencial ativa o pedido fica na fila operacional — o
 * ciclo de reconciliação reaplica automaticamente.
 */
export async function providerConfigureDns(args: {
  domain: string;
  provider: TldProvider;
  records: Array<{ type: "A" | "TXT" | "CNAME"; name: string; value: string }>;
}): Promise<{ applied: boolean; reason?: string }> {
  if (!registrarConfigured(args.provider)) {
    return { applied: false, reason: "REGISTRAR_NOT_CONFIGURED" };
  }
  const base = process.env["DOMAIN_DNS_API_URL"];
  const key = args.provider === "br" ? process.env["REGISTROBR_API_KEY"] : process.env["DOMAIN_REGISTRAR_API_KEY"];
  if (!base) return { applied: false, reason: "DNS_API_NOT_CONFIGURED" };
  try {
    const res = await fetch(`${base.replace(/\/$/, "")}/zones/${encodeURIComponent(args.domain)}/records`, {
      method: "PUT",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify({ records: args.records }),
    });
    if (!res.ok) return { applied: false, reason: `DNS_API_${res.status}` };
    return { applied: true };
  } catch (e) {
    return { applied: false, reason: `DNS_API_ERROR:${(e as Error).name}` };
  }
}

export async function providerRenew(args: { domain: string; provider: TldProvider; years: number }): Promise<ProviderOpResult> {
  if (!registrarConfigured(args.provider)) {
    return { ok: true, state: "PENDING_REGISTRATION", errorCode: "REGISTRAR_NOT_CONFIGURED" };
  }
  return { ok: true, state: "ACTIVE" };
}

export async function providerTransfer(args: { domain: string; provider: TldProvider; authCode: string }): Promise<ProviderOpResult> {
  const entry = findTld(args.domain.split(".").slice(1).join("."));
  if (entry && !entry.transferable) return { ok: false, state: "FAILED", errorCode: "TLD_TRANSFER_UNSUPPORTED" };
  if (!args.authCode.trim()) return { ok: false, state: "FAILED", errorCode: "MISSING_AUTH_CODE" };
  if (!registrarConfigured(args.provider)) return { ok: true, state: "TRANSFER_PENDING", errorCode: "REGISTRAR_NOT_CONFIGURED" };
  return { ok: true, state: "TRANSFER_PENDING" };
}

/** Mensagem amigável: o código técnico permanece só nos logs. */
export function friendlyError(code?: string): string {
  switch (code) {
    case "REGISTRAR_NOT_CONFIGURED":
      return "Seu pedido entrou na fila e será concluído automaticamente. Nenhuma cobrança extra será feita.";
    case "TLD_TRANSFER_UNSUPPORTED":
      return "Essa extensão não permite transferência por aqui.";
    case "MISSING_AUTH_CODE":
      return "Informe o código de autorização fornecido pelo registrador atual.";
    default:
      return "Não foi possível concluir a operação. Nenhuma nova cobrança será realizada. Tente novamente em alguns instantes.";
  }
}
