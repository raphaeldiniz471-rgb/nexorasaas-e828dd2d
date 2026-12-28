/**
 * NEXORA — FASE 2 · blocos 46-50 (Domain Brain, Meus Domínios, Health,
 * Subdomínio Nexora, Custom Domain).
 *
 * REFATORAÇÃO do sistema existente: usa a tabela `custom_domains` já em uso
 * por `site-publish.functions` (nenhum domínio é perdido) e reaproveita as
 * primitivas de `saas-domain-engine.server` (normalização/validação).
 */
import type { Db } from "./types";
import { normalizeDomain, buildNexoraSubdomain } from "../saas-domain-engine.server";

export const NEXORA_APP_ROOT = "mynexora.org";
const DOMAIN_RE = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;
export const NEXORA_A_RECORD = "185.158.133.1";

export type DomainHealth =
  | "CONNECTED" | "PENDING_DNS" | "DNS_ERROR" | "SSL_ACTIVE"
  | "SSL_ERROR" | "PROPAGATING" | "CONFIGURATION_ERROR";

export type ManagedDomain = {
  id: string;
  domain: string;
  kind: "custom" | "nexora_subdomain";
  projectId: string | null;
  isPrimary: boolean;
  status: string;
  sslStatus: string;
  redirectTo: string | null;
  verificationToken: string;
  verifiedAt: string | null;
  lastCheckedAt: string | null;
  health: DomainHealth | null;
};

const toDomain = (r: any): ManagedDomain => ({
  id: r.id,
  domain: r.domain,
  kind: (r.kind ?? "custom") as ManagedDomain["kind"],
  projectId: r.project_id ?? null,
  isPrimary: !!r.is_primary,
  status: r.status,
  sslStatus: r.ssl_status ?? "pending",
  redirectTo: r.redirect_to ?? null,
  verificationToken: r.verification_token ?? "",
  verifiedAt: r.verified_at ?? null,
  lastCheckedAt: r.last_checked_at ?? null,
  health: (r.health?.state as DomainHealth) ?? null,
});

async function logDomainEvent(db: Db, userId: string, d: { id?: string; domain: string; projectId?: string | null }, event: string, status: string, detail: Record<string, any> = {}) {
  await db.from("project_domain_events").insert({
    user_id: userId,
    domain_id: d.id ?? null,
    project_id: d.projectId ?? null,
    domain: d.domain,
    event,
    status,
    detail,
  });
}

/** 47 — MEUS DOMÍNIOS: listagem consolidada (não duplica a central existente). */
export async function listManagedDomains(db: Db, userId: string): Promise<ManagedDomain[]> {
  const { data } = await db
    .from("custom_domains")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  return ((data ?? []) as any[]).map(toDomain);
}

/** DNS real via DNS-over-HTTPS (sem status fictício). */
async function resolveDns(name: string, type: "A" | "TXT" | "CNAME"): Promise<string[]> {
  try {
    const res = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`, { headers: { accept: "application/dns-json" } });
    if (!res.ok) return [];
    const json = (await res.json()) as { Answer?: Array<{ data: string }> };
    return (json.Answer ?? []).map((a) => a.data.replace(/^"|"$/g, ""));
  } catch {
    return [];
  }
}

export type DomainDiagnosis = {
  domain: string;
  health: DomainHealth;
  checks: Array<{ area: "ownership" | "dns" | "ssl" | "http"; ok: boolean; detail: string }>;
  instructions: Array<{ type: "A" | "TXT" | "CNAME"; name: string; value: string }>;
};

/** 46 + 48 — DOMAIN BRAIN / DOMAIN HEALTH: diagnóstico real. */
export async function diagnoseDomain(db: Db, userId: string, domainId: string): Promise<DomainDiagnosis> {
  const { data: row } = await db.from("custom_domains").select("*").eq("id", domainId).eq("user_id", userId).maybeSingle();
  if (!row) throw new Error("DOMAIN_NOT_FOUND: domínio inexistente ou de outro usuário");
  const rec = toDomain(row);

  const instructions: DomainDiagnosis["instructions"] = [
    { type: "A", name: "@", value: NEXORA_A_RECORD },
    { type: "A", name: "www", value: NEXORA_A_RECORD },
    { type: "TXT", name: "_nexora", value: `nexora-verify=${rec.verificationToken}` },
  ];

  const checks: DomainDiagnosis["checks"] = [];
  let health: DomainHealth;

  if (rec.kind === "nexora_subdomain") {
    checks.push({ area: "ownership", ok: true, detail: "subdomínio gerenciado pela Nexora" });
    checks.push({ area: "dns", ok: true, detail: `wildcard *.${NEXORA_APP_ROOT}` });
    checks.push({ area: "ssl", ok: true, detail: "certificado wildcard Nexora" });
    health = "SSL_ACTIVE";
  } else {
    const [txt, a, cname] = await Promise.all([
      resolveDns(`_nexora.${rec.domain}`, "TXT"),
      resolveDns(rec.domain, "A"),
      resolveDns(rec.domain, "CNAME"),
    ]);
    const ownership = txt.some((v) => v.includes(rec.verificationToken));
    checks.push({ area: "ownership", ok: ownership, detail: ownership ? "TXT de verificação encontrado" : `adicione TXT _nexora.${rec.domain} = nexora-verify=${rec.verificationToken}` });

    const pointed = a.includes(NEXORA_A_RECORD) || cname.some((c) => c.includes("lovable.app") || c.includes(NEXORA_APP_ROOT));
    const anyRecord = a.length > 0 || cname.length > 0;
    checks.push({ area: "dns", ok: pointed, detail: pointed ? `apontando corretamente (${[...a, ...cname].join(", ")})` : anyRecord ? `aponta para ${[...a, ...cname].join(", ")} — esperado ${NEXORA_A_RECORD}` : "nenhum registro A/CNAME publicado" });

    let httpOk = false;
    let sslOk = false;
    if (anyRecord) {
      try {
        const res = await fetch(`https://${rec.domain}/`, { method: "HEAD" });
        httpOk = res.status < 500;
        sslOk = true;
      } catch (e) {
        checks.push({ area: "http", ok: false, detail: (e as Error).message });
      }
    }
    checks.push({ area: "ssl", ok: sslOk, detail: sslOk ? "TLS respondendo" : "certificado ainda não emitido" });
    if (anyRecord) checks.push({ area: "http", ok: httpOk, detail: httpOk ? "domínio respondendo" : "sem resposta HTTP válida" });

    health = !ownership && !anyRecord ? "PENDING_DNS"
      : ownership && pointed && sslOk && httpOk ? "CONNECTED"
      : ownership && pointed && !sslOk ? "SSL_ERROR"
      : ownership && anyRecord && !pointed ? "CONFIGURATION_ERROR"
      : !ownership && anyRecord ? "PROPAGATING"
      : "DNS_ERROR";
  }

  const status = health === "CONNECTED" || health === "SSL_ACTIVE" ? "active"
    : health === "PENDING_DNS" || health === "PROPAGATING" ? "verifying"
    : "failed";

  await db.from("custom_domains").update({
    status,
    ssl_status: health === "CONNECTED" || health === "SSL_ACTIVE" ? "issued" : health === "SSL_ERROR" ? "failed" : "pending",
    last_checked_at: new Date().toISOString(),
    health: { state: health, checks, at: new Date().toISOString() },
    ...(status === "active" && !rec.verifiedAt ? { verified_at: new Date().toISOString() } : {}),
  }).eq("id", rec.id).eq("user_id", userId);

  await logDomainEvent(db, userId, { id: rec.id, domain: rec.domain, projectId: rec.projectId }, "health_check", status, { health });

  return { domain: rec.domain, health, checks, instructions };
}

/** 50 — CUSTOM DOMAIN: ADD → VALIDATE → INSTRUÇÕES DNS. */
export async function addManagedDomain(db: Db, userId: string, input: { domain: string; projectId?: string | null; isPrimary?: boolean }) {
  const domain = normalizeDomain(input.domain);
  if (!DOMAIN_RE.test(domain)) throw new Error(`INVALID_DOMAIN: ${input.domain}`);
  if (domain.endsWith(`.${NEXORA_APP_ROOT}`)) throw new Error("RESERVED_DOMAIN: use o subdomínio Nexora automático");

  const { data: existing } = await db.from("custom_domains").select("id,user_id").eq("domain", domain).maybeSingle();
  if (existing) {
    // Proteção contra hijacking: nunca revela nem transfere domínio de outro dono.
    throw new Error(existing.user_id === userId ? "Esse domínio já está cadastrado na sua conta." : "Esse domínio já está em uso.");
  }

  if (input.isPrimary && input.projectId) {
    await db.from("custom_domains").update({ is_primary: false }).eq("user_id", userId).eq("project_id", input.projectId);
  }

  const { data, error } = await db
    .from("custom_domains")
    .insert({
      user_id: userId,
      project_id: input.projectId ?? null,
      domain,
      status: "pending",
      kind: "custom",
      is_primary: !!input.isPrimary,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);

  const rec = toDomain(data);
  await logDomainEvent(db, userId, { id: rec.id, domain, projectId: rec.projectId }, "domain_added", "info", {});
  return {
    domain: rec,
    instructions: [
      { type: "A" as const, name: "@", value: NEXORA_A_RECORD },
      { type: "A" as const, name: "www", value: NEXORA_A_RECORD },
      { type: "TXT" as const, name: "_nexora", value: `nexora-verify=${rec.verificationToken}` },
    ],
  };
}

/** 49 — NEXORA SUBDOMAIN: subdomínio automático por projeto. */
export async function ensureNexoraSubdomain(db: Db, userId: string, projectId: string): Promise<ManagedDomain> {
  const { data: project } = await db.from("ai_builder_projects").select("id,name,user_id").eq("id", projectId).maybeSingle();
  if (!project) throw new Error("PROJECT_NOT_FOUND");
  if (project.user_id !== userId) throw new Error("FORBIDDEN: projeto de outro usuário");

  const { data: existing } = await db
    .from("custom_domains")
    .select("*")
    .eq("user_id", userId)
    .eq("project_id", projectId)
    .eq("kind", "nexora_subdomain")
    .maybeSingle();
  if (existing) return toDomain(existing);

  const slugBase = buildNexoraSubdomain(String(project.name ?? "app")).split(".")[0]!;
  let candidate = `${slugBase}.${NEXORA_APP_ROOT}`;
  const { data: clash } = await db.from("custom_domains").select("id").eq("domain", candidate).maybeSingle();
  if (clash) candidate = `${slugBase}-${projectId.slice(0, 6)}.${NEXORA_APP_ROOT}`;

  const { data, error } = await db
    .from("custom_domains")
    .insert({
      user_id: userId,
      project_id: projectId,
      domain: candidate,
      status: "active",
      kind: "nexora_subdomain",
      ssl_status: "issued",
      is_primary: true,
      verified_at: new Date().toISOString(),
      last_checked_at: new Date().toISOString(),
      health: { state: "SSL_ACTIVE", checks: [], at: new Date().toISOString() },
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);

  const rec = toDomain(data);
  await logDomainEvent(db, userId, { id: rec.id, domain: candidate, projectId }, "subdomain_provisioned", "success", {});
  return rec;
}

/** Vínculo/primário/redirect — sempre com checagem de propriedade. */
export async function updateManagedDomain(db: Db, userId: string, input: { id: string; projectId?: string | null; isPrimary?: boolean; redirectTo?: string | null }) {
  const { data: row } = await db.from("custom_domains").select("*").eq("id", input.id).eq("user_id", userId).maybeSingle();
  if (!row) throw new Error("DOMAIN_NOT_FOUND: domínio inexistente ou de outro usuário");

  if (input.projectId) {
    const { data: project } = await db.from("ai_builder_projects").select("id,user_id").eq("id", input.projectId).maybeSingle();
    if (!project || project.user_id !== userId) throw new Error("FORBIDDEN: projeto de outro usuário");
  }
  if (input.isPrimary) {
    const scope = input.projectId ?? row.project_id;
    if (scope) await db.from("custom_domains").update({ is_primary: false }).eq("user_id", userId).eq("project_id", scope);
  }

  const patch: Record<string, any> = {};
  if (input.projectId !== undefined) patch['project_id'] = input.projectId;
  if (input.isPrimary !== undefined) patch['is_primary'] = input.isPrimary;
  if (input.redirectTo !== undefined) patch['redirect_to'] = input.redirectTo;

  const { data, error } = await db.from("custom_domains").update(patch).eq("id", input.id).eq("user_id", userId).select("*").single();
  if (error) throw new Error(error.message);

  await logDomainEvent(db, userId, { id: input.id, domain: row.domain, projectId: patch['project_id'] ?? row.project_id }, "domain_updated", "info", patch);
  return toDomain(data);
}

export async function listDomainEvents(db: Db, userId: string, limit = 50) {
  const { data } = await db
    .from("project_domain_events")
    .select("id,domain,event,status,detail,created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}

export const DomainBrain = {
  listManagedDomains,
  diagnoseDomain,
  addManagedDomain,
  ensureNexoraSubdomain,
  updateManagedDomain,
  listDomainEvents,
};
