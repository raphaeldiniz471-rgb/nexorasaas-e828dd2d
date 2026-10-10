/**
 * NEXORA — borda (Cloudflare for SaaS / Custom Hostnames). SERVER ONLY.
 * Emite SSL automaticamente e encaminha o domínio do cliente para a Nexora.
 * Credenciais: CLOUDFLARE_API_TOKEN, CLOUDFLARE_ZONE_ID, CLOUDFLARE_SAAS_CNAME_TARGET.
 */
import { edgeStateToStatus } from "./registrar-payload";

const CF = "https://api.cloudflare.com/client/v4";

export function edgeConfigured(): boolean {
  return Boolean(process.env["CLOUDFLARE_API_TOKEN"] && process.env["CLOUDFLARE_ZONE_ID"]);
}

export function edgeCnameTarget(): string | null {
  return process.env["CLOUDFLARE_SAAS_CNAME_TARGET"] || null;
}

export function edgeApexIps(): string[] {
  return (process.env["DOMAIN_EDGE_APEX_IPS"] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}

async function cf<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${CF}/zones/${process.env["CLOUDFLARE_ZONE_ID"]}${path}`, {
    method,
    headers: { "content-type": "application/json", authorization: `Bearer ${process.env["CLOUDFLARE_API_TOKEN"]}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = (await res.json().catch(() => ({}))) as { success?: boolean; result?: T; errors?: Array<{ message: string }> };
  if (!res.ok || json.success === false) throw new Error(`CF_${res.status}:${json.errors?.[0]?.message ?? ""}`.slice(0, 160));
  return json.result as T;
}

type CH = { id: string; hostname: string; status?: string; ssl?: { status?: string } };

async function find(hostname: string): Promise<CH | null> {
  const list = await cf<CH[]>("GET", `/custom_hostnames?hostname=${encodeURIComponent(hostname)}`);
  return list?.[0] ?? null;
}

/** Garante o hostname na borda (idempotente) e devolve o estado real. */
export async function ensureEdgeHostname(hostname: string) {
  let ch = await find(hostname);
  if (!ch) {
    ch = await cf<CH>("POST", "/custom_hostnames", {
      hostname,
      ssl: { method: "http", type: "dv", settings: { min_tls_version: "1.2" } },
    });
  }
  return { id: ch.id, ...edgeStateToStatus(ch.status, ch.ssl?.status), raw: { status: ch.status, ssl: ch.ssl?.status } };
}

export async function removeEdgeHostname(hostname: string) {
  const ch = await find(hostname);
  if (ch) await cf("DELETE", `/custom_hostnames/${ch.id}`);
}
