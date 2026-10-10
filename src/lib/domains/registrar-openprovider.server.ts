/**
 * NEXORA — registrador real (Openprovider REST API). SERVER ONLY.
 * Credenciais: OPENPROVIDER_USERNAME / OPENPROVIDER_PASSWORD.
 * Cobre gTLDs e .br (revenda Registro.br).
 */
import { buildCustomerPayload, registrarStatusToState, splitDomain, type EdgeDnsRecord, type Registrant } from "./registrar-payload";

const BASE = "https://api.openprovider.eu/v1beta";
let cached: { token: string; at: number } | null = null;

export function openproviderConfigured(): boolean {
  return Boolean(process.env["OPENPROVIDER_USERNAME"] && process.env["OPENPROVIDER_PASSWORD"]);
}

async function token(): Promise<string> {
  if (cached && Date.now() - cached.at < 40 * 60_000) return cached.token;
  const res = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: process.env["OPENPROVIDER_USERNAME"], password: process.env["OPENPROVIDER_PASSWORD"] }),
  });
  const json = (await res.json().catch(() => ({}))) as { data?: { token?: string } };
  if (!res.ok || !json.data?.token) throw new Error(`OP_AUTH_${res.status}`);
  cached = { token: json.data.token, at: Date.now() };
  return cached.token;
}

async function op<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { "content-type": "application/json", authorization: `Bearer ${await token()}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = (await res.json().catch(() => ({}))) as { code?: number; desc?: string; data?: T };
  if (!res.ok || (json.code && json.code !== 0)) throw new Error(`OP_${json.code ?? res.status}:${json.desc ?? ""}`.slice(0, 160));
  return json.data as T;
}

export async function opCreateCustomer(r: Registrant): Promise<string> {
  const data = await op<{ handle: string }>("POST", "/customers", buildCustomerPayload(r));
  return data.handle;
}

function nameServers(): Array<{ name: string }> {
  const raw = process.env["DOMAIN_NAMESERVERS"] ?? "ns1.openprovider.nl,ns2.openprovider.be,ns3.openprovider.eu";
  return raw.split(",").map((n) => ({ name: n.trim() })).filter((n) => n.name);
}

export async function opRegister(args: { domain: string; years: number; handle: string; document?: string }) {
  const { name, extension } = splitDomain(args.domain);
  const body: Record<string, unknown> = {
    domain: { name, extension },
    period: args.years,
    owner_handle: args.handle,
    admin_handle: args.handle,
    tech_handle: args.handle,
    billing_handle: args.handle,
    name_servers: nameServers(),
    autorenew: "on",
  };
  if (extension.endsWith("br") && args.document) body["additional_data"] = { br_register_number: args.document.replace(/\D/g, "") };
  const data = await op<{ id: number; status?: string }>("POST", "/domains", body);
  return { id: String(data.id), state: registrarStatusToState(data.status) };
}

export async function opDomainState(domain: string) {
  const { name, extension } = splitDomain(domain);
  const data = await op<{ results?: Array<{ id: number; status?: string; expiration_date?: string }> }>(
    "GET",
    `/domains?full_name=${encodeURIComponent(`${name}.${extension}`)}`,
  );
  const r = data.results?.[0];
  return r ? { id: String(r.id), state: registrarStatusToState(r.status), expiresAt: r.expiration_date ?? null } : null;
}

export async function opRenew(domain: string, years: number) {
  const cur = await opDomainState(domain);
  if (!cur) throw new Error("OP_DOMAIN_NOT_FOUND");
  await op("POST", `/domains/${cur.id}/renew`, { period: years });
}

export async function opTransfer(domain: string, authCode: string, handle: string) {
  const { name, extension } = splitDomain(domain);
  await op("POST", "/domains/transfer", {
    domain: { name, extension },
    auth_code: authCode,
    owner_handle: handle, admin_handle: handle, tech_handle: handle, billing_handle: handle,
    name_servers: nameServers(),
    autorenew: "on",
  });
}

/** Cria ou substitui a zona DNS no registrador. */
export async function opApplyZone(domain: string, records: EdgeDnsRecord[]) {
  const { name, extension } = splitDomain(domain);
  const recs = records.map((r) => ({ type: r.type, name: r.name === "@" ? "" : r.name, value: r.value, ttl: 900 }));
  try {
    await op("POST", "/dns/zones", { domain: { name, extension }, type: "master", records: recs });
  } catch (e) {
    if (!/exist/i.test((e as Error).message)) throw e;
    await op("PUT", `/dns/zones/${encodeURIComponent(`${name}.${extension}`)}`, {
      domain: { name, extension },
      records: { replace: recs },
    });
  }
}
