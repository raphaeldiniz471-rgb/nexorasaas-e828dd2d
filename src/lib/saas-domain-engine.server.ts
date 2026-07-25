/**
 * C5.4 — SaaS Domain Engine.
 *
 * Subdomínio Nexora (`cliente.mynexora.app`) ou domínio próprio
 * (`app.cliente.com`), com verificação de DNS/ownership e status de SSL.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { logOperation } from "./saas-release-engine.server";

export type DomainKind = "nexora_subdomain" | "custom";
export type DomainStatus = "pending" | "verifying" | "verified" | "failed";

export type SaasDomain = {
  id: string;
  projectId: string;
  tenantId: string;
  domain: string;
  kind: DomainKind;
  isPrimary: boolean;
  verificationStatus: DomainStatus;
  verificationToken: string;
  sslStatus: "pending" | "issued" | "failed";
  lastCheckedAt: string | null;
};

type Row = {
  id: string;
  project_id: string;
  tenant_id: string;
  domain: string;
  kind: string;
  is_primary: boolean;
  verification_status: string;
  verification_token: string;
  ssl_status: string;
  last_checked_at: string | null;
};

const toDomain = (r: Row): SaasDomain => ({
  id: r.id,
  projectId: r.project_id,
  tenantId: r.tenant_id,
  domain: r.domain,
  kind: r.kind as DomainKind,
  isPrimary: r.is_primary,
  verificationStatus: r.verification_status as DomainStatus,
  verificationToken: r.verification_token,
  sslStatus: r.ssl_status as SaasDomain["sslStatus"],
  lastCheckedAt: r.last_checked_at,
});

const DOMAIN_RE = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;
export const NEXORA_ROOT = "mynexora.app";

export function normalizeDomain(input: string): string {
  return input.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
}

export function buildNexoraSubdomain(slug: string): string {
  const clean = slug.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  return `${clean || "app"}.${NEXORA_ROOT}`;
}

/** Registra um domínio para o projeto (subdomínio Nexora já nasce verificado). */
export async function registerDomain(args: {
  supabase: SupabaseClient;
  projectId: string;
  tenantId: string;
  domain: string;
  kind?: DomainKind;
  isPrimary?: boolean;
  actorId?: string | null;
}): Promise<SaasDomain> {
  const domain = normalizeDomain(args.domain);
  if (!DOMAIN_RE.test(domain)) throw new Error(`INVALID_DOMAIN: ${domain}`);
  const kind: DomainKind = args.kind ?? (domain.endsWith(`.${NEXORA_ROOT}`) ? "nexora_subdomain" : "custom");
  const managed = kind === "nexora_subdomain";

  if (args.isPrimary) {
    await args.supabase
      .from("saas_domains")
      .update({ is_primary: false } as never)
      .eq("project_id", args.projectId);
  }

  const { data, error } = await args.supabase
    .from("saas_domains")
    .insert({
      project_id: args.projectId,
      tenant_id: args.tenantId,
      domain,
      kind,
      is_primary: args.isPrimary ?? managed,
      verification_status: managed ? "verified" : "pending",
      ssl_status: managed ? "issued" : "pending",
      last_checked_at: managed ? new Date().toISOString() : null,
    } as never)
    .select("*")
    .single();
  if (error) throw new Error(`DOMAIN_REGISTER_FAILED: ${error.message}`);
  const rec = toDomain(data as Row);
  await logOperation({
    supabase: args.supabase,
    projectId: args.projectId,
    tenantId: args.tenantId,
    operation: "domain",
    status: "info",
    message: `domínio registrado: ${domain}`,
    metadata: { kind, managed },
    actorId: args.actorId ?? null,
  });
  return rec;
}

/**
 * Verifica ownership (TXT `_nexora=<token>`), resolução DNS e SSL.
 * Usa DNS-over-HTTPS público; sem rede disponível o domínio fica `verifying`.
 */
export async function verifyDomain(args: {
  supabase: SupabaseClient;
  domainId: string;
}): Promise<SaasDomain & { checks: Array<{ area: string; ok: boolean; detail?: string }> }> {
  const { data: row } = await args.supabase
    .from("saas_domains")
    .select("*")
    .eq("id", args.domainId)
    .maybeSingle();
  if (!row) throw new Error("DOMAIN_NOT_FOUND");
  const rec = toDomain(row as Row);
  const checks: Array<{ area: string; ok: boolean; detail?: string }> = [];

  const dns = async (name: string, type: "A" | "TXT" | "CNAME"): Promise<string[]> => {
    try {
      const res = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`, {
        headers: { accept: "application/dns-json" },
      });
      if (!res.ok) return [];
      const json = (await res.json()) as { Answer?: Array<{ data: string }> };
      return (json.Answer ?? []).map((a) => a.data.replace(/^"|"$/g, ""));
    } catch {
      return [];
    }
  };

  if (rec.kind === "nexora_subdomain") {
    checks.push({ area: "ownership", ok: true, detail: "subdomínio gerenciado pela Nexora" });
    checks.push({ area: "dns", ok: true });
    checks.push({ area: "ssl", ok: true, detail: "wildcard Nexora" });
  } else {
    const txt = await dns(`_nexora.${rec.domain}`, "TXT");
    const ownership = txt.some((v) => v.includes(rec.verificationToken));
    checks.push({ area: "ownership", ok: ownership, detail: ownership ? undefined : `TXT _nexora.${rec.domain} = ${rec.verificationToken}` });

    const a = await dns(rec.domain, "A");
    const cname = await dns(rec.domain, "CNAME");
    const pointed = a.length > 0 || cname.length > 0;
    checks.push({ area: "dns", ok: pointed, detail: pointed ? [...a, ...cname].join(", ") : "sem registro A/CNAME" });

    let ssl = false;
    if (ownership && pointed) {
      try {
        const res = await fetch(`https://${rec.domain}/`, { method: "HEAD" });
        ssl = res.status < 600;
      } catch {
        ssl = false;
      }
    }
    checks.push({ area: "ssl", ok: ssl, detail: ssl ? undefined : "certificado ainda não disponível" });
  }

  const ownershipOk = checks.find((c) => c.area === "ownership")?.ok ?? false;
  const dnsOk = checks.find((c) => c.area === "dns")?.ok ?? false;
  const sslOk = checks.find((c) => c.area === "ssl")?.ok ?? false;
  const verification: DomainStatus = ownershipOk && dnsOk ? "verified" : ownershipOk || dnsOk ? "verifying" : "failed";

  const { data: updated } = await args.supabase
    .from("saas_domains")
    .update({
      verification_status: verification,
      ssl_status: sslOk ? "issued" : verification === "failed" ? "failed" : "pending",
      last_checked_at: new Date().toISOString(),
    } as never)
    .eq("id", rec.id)
    .select("*")
    .single();

  const final = toDomain((updated ?? row) as Row);
  await logOperation({
    supabase: args.supabase,
    projectId: final.projectId,
    tenantId: final.tenantId,
    operation: "domain",
    status: verification === "verified" ? "success" : "warning",
    message: `verificação de ${final.domain}: ${verification}`,
    metadata: { checks },
  });
  return { ...final, checks };
}

export async function listDomains(args: {
  supabase: SupabaseClient;
  projectId: string;
}): Promise<SaasDomain[]> {
  const { data } = await args.supabase
    .from("saas_domains")
    .select("*")
    .eq("project_id", args.projectId)
    .order("created_at", { ascending: true });
  return ((data ?? []) as Row[]).map(toDomain);
}
