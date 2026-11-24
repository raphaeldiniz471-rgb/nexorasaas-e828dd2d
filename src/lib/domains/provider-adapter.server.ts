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
import { mapWithConcurrency } from "../async-pool";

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
      signal: AbortSignal.timeout(7000),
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
  return mapWithConcurrency(tlds, 6, (t) => checkAvailability(sld, t));
}

/** Credencial do registrador ativa? Sem isso o registro fica em fila (nunca "fake ativo"). */
export function registrarConfigured(_provider?: TldProvider): boolean {
  return Boolean(process.env["OPENPROVIDER_USERNAME"] && process.env["OPENPROVIDER_PASSWORD"]);
}

/**
 * Registro REAL no registrador. Sem credencial a operação fica
 * `PENDING_REGISTRATION` (fila operacional) — jamais marcada como ativa.
 */
export async function providerRegister(args: {
  domain: string;
  provider: TldProvider;
  years: number;
  idempotencyKey: string;
  registrant?: import("./registrar-payload").Registrant | null;
}): Promise<ProviderOpResult> {
  if (!registrarConfigured(args.provider)) {
    return { ok: true, state: "PENDING_REGISTRATION", reference: args.idempotencyKey, errorCode: "REGISTRAR_NOT_CONFIGURED" };
  }
  if (!args.registrant) return { ok: false, state: "FAILED", errorCode: "MISSING_REGISTRANT" };
  const opr = await import("./registrar-openprovider.server");
  try {
    // Idempotência: se já existe na conta do registrador, não registra de novo.
    const existing = await opr.opDomainState(args.domain).catch(() => null);
    if (existing) return { ok: true, state: existing.state, reference: existing.id };
    const handle = await opr.opCreateCustomer(args.registrant);
    const r = await opr.opRegister({ domain: args.domain, years: args.years, handle, document: args.registrant.document });
    return { ok: true, state: r.state, reference: r.id };
  } catch (e) {
    console.error("[registrar] register", (e as Error).message);
    return { ok: false, state: "PENDING_REGISTRATION", reference: args.idempotencyKey, errorCode: "REGISTRAR_ERROR" };
  }
}

/** Consulta o estado atual no registrador (usado pela reconciliação). */
export async function providerDomainState(domain: string) {
  if (!registrarConfigured()) return null;
  const opr = await import("./registrar-openprovider.server");
  return opr.opDomainState(domain).catch(() => null);
}

/** Aplica a zona DNS no registrador (Nexora gerencia o DNS). */
export async function providerConfigureDns(args: {
  domain: string;
  provider: TldProvider;
  records: Array<{ type: "A" | "TXT" | "CNAME"; name: string; value: string }>;
}): Promise<{ applied: boolean; reason?: string }> {
  if (!registrarConfigured(args.provider)) return { applied: false, reason: "REGISTRAR_NOT_CONFIGURED" };
  try {
    const opr = await import("./registrar-openprovider.server");
    await opr.opApplyZone(args.domain, args.records);
    return { applied: true };
  } catch (e) {
    return { applied: false, reason: (e as Error).message.slice(0, 80) };
  }
}

export async function providerRenew(args: { domain: string; provider: TldProvider; years: number }): Promise<ProviderOpResult> {
  if (!registrarConfigured(args.provider)) {
    return { ok: true, state: "PENDING_REGISTRATION", errorCode: "REGISTRAR_NOT_CONFIGURED" };
  }
  try {
    const opr = await import("./registrar-openprovider.server");
    await opr.opRenew(args.domain, args.years);
    return { ok: true, state: "ACTIVE" };
  } catch (e) {
    console.error("[registrar] renew", (e as Error).message);
    return { ok: false, state: "FAILED", errorCode: "REGISTRAR_ERROR" };
  }
}

export async function providerTransfer(args: {
  domain: string;
  provider: TldProvider;
  authCode: string;
  registrant?: import("./registrar-payload").Registrant | null;
}): Promise<ProviderOpResult> {
  const entry = findTld(args.domain.split(".").slice(1).join("."));
  if (entry && !entry.transferable) return { ok: false, state: "FAILED", errorCode: "TLD_TRANSFER_UNSUPPORTED" };
  if (!args.authCode.trim()) return { ok: false, state: "FAILED", errorCode: "MISSING_AUTH_CODE" };
  if (!registrarConfigured(args.provider) || !args.registrant) return { ok: true, state: "TRANSFER_PENDING", errorCode: "REGISTRAR_NOT_CONFIGURED" };
  try {
    const opr = await import("./registrar-openprovider.server");
    const handle = await opr.opCreateCustomer(args.registrant);
    await opr.opTransfer(args.domain, args.authCode, handle);
    return { ok: true, state: "TRANSFER_PENDING" };
  } catch (e) {
    console.error("[registrar] transfer", (e as Error).message);
    return { ok: false, state: "FAILED", errorCode: "REGISTRAR_ERROR" };
  }
}

/** Mensagem amigável: o código técnico permanece só nos logs. */
export function friendlyError(code?: string): string {
  switch (code) {
    case "REGISTRAR_NOT_CONFIGURED":
    case "REGISTRAR_ERROR":
      return "Seu pedido entrou na fila e será concluído automaticamente. Nenhuma cobrança extra será feita.";
    case "MISSING_REGISTRANT":
      return "Faltam os dados do titular do domínio. Atualize-os para concluir o registro.";
    case "TLD_TRANSFER_UNSUPPORTED":
      return "Essa extensão não permite transferência por aqui.";
    case "MISSING_AUTH_CODE":
      return "Informe o código de autorização fornecido pelo registrador atual.";
    default:
      return "Não foi possível concluir a operação. Nenhuma nova cobrança será realizada. Tente novamente em alguns instantes.";
  }
}
