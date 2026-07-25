/**
 * C6.2 — Domain Runtime Router.
 *
 * hostname → saas_domain_routes → project_id → active_release_id → runtime.
 * Um domínio só pode apontar para UM SaaS (unique em `domain`).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeDomain } from "./saas-domain-engine.server";

export type DomainRoute = {
  id: string;
  domain: string;
  projectId: string;
  tenantId: string;
  activeReleaseId: string | null;
  environmentId: string;
  status: "pending" | "active" | "disabled";
  sslStatus: "pending" | "issued" | "failed";
};

type Row = {
  id: string;
  domain: string;
  project_id: string;
  tenant_id: string;
  active_release_id: string | null;
  environment_id: string;
  status: string;
  ssl_status: string;
};

const toRoute = (r: Row): DomainRoute => ({
  id: r.id,
  domain: r.domain,
  projectId: r.project_id,
  tenantId: r.tenant_id,
  activeReleaseId: r.active_release_id,
  environmentId: r.environment_id,
  status: r.status as DomainRoute["status"],
  sslStatus: r.ssl_status as DomainRoute["sslStatus"],
});

export type RouteResolution =
  | { ok: true; route: DomainRoute }
  | { ok: false; code: "DOMAIN_NOT_FOUND" | "DOMAIN_DISABLED"; detail: string };

/** Middleware de resolução: domínio Nexora, domínio customizado ou fallback seguro. */
export async function resolveDomainRoute(args: {
  supabase: SupabaseClient;
  hostname: string;
}): Promise<RouteResolution> {
  const host = normalizeDomain(args.hostname).replace(/:\d+$/, "");
  if (!host) return { ok: false, code: "DOMAIN_NOT_FOUND", detail: "hostname vazio" };

  const { data } = await args.supabase
    .from("saas_domain_routes")
    .select("*")
    .eq("domain", host)
    .maybeSingle();

  if (!data) return { ok: false, code: "DOMAIN_NOT_FOUND", detail: `nenhum SaaS publicado em ${host}` };
  const route = toRoute(data as Row);
  if (route.status === "disabled") return { ok: false, code: "DOMAIN_DISABLED", detail: `${host} desativado` };
  return { ok: true, route };
}

/**
 * Vincula (ou revincula) um domínio a um projeto/release. Falha se o domínio
 * já pertence a outro projeto — nunca aponta para dois SaaS.
 */
export async function bindDomainRoute(args: {
  supabase: SupabaseClient;
  domain: string;
  projectId: string;
  tenantId: string;
  activeReleaseId?: string | null;
  environmentId?: string;
  sslStatus?: DomainRoute["sslStatus"];
}): Promise<DomainRoute> {
  const domain = normalizeDomain(args.domain);
  const { data: existing } = await args.supabase
    .from("saas_domain_routes")
    .select("*")
    .eq("domain", domain)
    .maybeSingle();

  if (existing && (existing as Row).project_id !== args.projectId) {
    throw new Error(`DOMAIN_ALREADY_BOUND: ${domain} já pertence a outro SaaS`);
  }

  const payload = {
    domain,
    project_id: args.projectId,
    tenant_id: args.tenantId,
    active_release_id: args.activeReleaseId ?? null,
    environment_id: args.environmentId ?? "production",
    status: args.activeReleaseId ? "active" : "pending",
    ssl_status: args.sslStatus ?? "pending",
  };

  const query = existing
    ? args.supabase.from("saas_domain_routes").update(payload as never).eq("id", (existing as Row).id)
    : args.supabase.from("saas_domain_routes").insert(payload as never);

  const { data, error } = await query.select("*").single();
  if (error) throw new Error(`DOMAIN_ROUTE_FAILED: ${error.message}`);
  return toRoute(data as Row);
}

/** Aponta todos os domínios do projeto para a release ativa (promoção/rollback). */
export async function pointDomainsToRelease(args: {
  supabase: SupabaseClient;
  projectId: string;
  releaseId: string;
  environmentId?: string;
}): Promise<number> {
  const { data } = await args.supabase
    .from("saas_domain_routes")
    .update({
      active_release_id: args.releaseId,
      environment_id: args.environmentId ?? "production",
      status: "active",
    } as never)
    .eq("project_id", args.projectId)
    .select("id");
  return (data ?? []).length;
}

export async function listDomainRoutes(args: {
  supabase: SupabaseClient;
  projectId: string;
}): Promise<DomainRoute[]> {
  const { data } = await args.supabase
    .from("saas_domain_routes")
    .select("*")
    .eq("project_id", args.projectId)
    .order("created_at", { ascending: true });
  return ((data ?? []) as Row[]).map(toRoute);
}
