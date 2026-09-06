/**
 * PUBLICAÇÃO EXTERNA — roteamento por hostname.
 *
 * Regras:
 *  - Todo projeto publicado tem uma URL pública obrigatória.
 *  - PRIORIDADE 1: domínio personalizado ativo (comprado ou conectado).
 *  - PRIORIDADE 2: subdomínio Nexora — https://<slug>.mynexora.org
 *  - Se o domínio personalizado sai do ar, a URL volta ao subdomínio.
 *
 * Este módulo é puro (sem I/O) para poder ser testado isoladamente.
 */

export const NEXORA_SITE_ROOT = "mynexora.org";

/** Hosts que pertencem à própria aplicação Nexora (dashboard/editor/API). */
const APP_HOSTS = new Set([
  NEXORA_SITE_ROOT,
  `www.${NEXORA_SITE_ROOT}`,
  "nexorasaas.lovable.app",
  "localhost",
  "127.0.0.1",
]);

const APP_HOST_SUFFIXES = [".lovable.app", ".lovableproject.com", ".localhost"];

const RESERVED_SUBDOMAINS = new Set([
  "www",
  "api",
  "app",
  "admin",
  "mail",
  "smtp",
  "imap",
  "ftp",
  "cdn",
  "assets",
  "static",
  "dev",
  "staging",
  "preview",
  "docs",
  "blog",
  "status",
  "support",
  "help",
  "auth",
  "login",
  "dashboard",
  "painel",
  "nexora",
]);

export const PUBLIC_SLUG_RE = /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/;

/** Normaliza um hostname (sem porta, sem ponto final, minúsculo). */
export function normalizeHostname(raw: string): string {
  return String(raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/:\d+$/, "")
    .replace(/\.$/, "");
}

/** Converte um nome livre em slug seguro para URL. */
export function slugifyProjectName(name: string): string {
  const base = String(name ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 48)
    .replace(/-+$/g, "");
  if (base.length >= 3 && PUBLIC_SLUG_RE.test(base) && !RESERVED_SUBDOMAINS.has(base)) return base;
  const fallback = `site-${(base || "nexora").replace(/^-+|-+$/g, "")}`.slice(0, 48).replace(/-+$/g, "");
  return PUBLIC_SLUG_RE.test(fallback) ? fallback : "site-nexora";
}

/**
 * Garante unicidade determinística: se o slug já existe, acrescenta -2, -3, …
 * `taken` são os slugs já ocupados por OUTROS projetos.
 */
export function uniqueSlug(desired: string, taken: Iterable<string>): string {
  const base = slugifyProjectName(desired);
  const used = new Set(Array.from(taken, (s) => String(s).toLowerCase()));
  if (!used.has(base)) return base;
  for (let i = 2; i < 1000; i += 1) {
    const candidate = `${base.slice(0, 48 - String(i).length - 1)}-${i}`.replace(/-{2,}/g, "-");
    if (!used.has(candidate)) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`.slice(0, 62);
}

export type PublicHostResolution =
  | { kind: "app" }
  | { kind: "nexora-subdomain"; slug: string }
  | { kind: "custom-domain"; domain: string };

/** Classifica o hostname recebido pelo servidor. */
export function classifyHost(rawHost: string): PublicHostResolution {
  const host = normalizeHostname(rawHost);
  if (!host) return { kind: "app" };
  if (APP_HOSTS.has(host)) return { kind: "app" };
  if (APP_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))) return { kind: "app" };

  if (host.endsWith(`.${NEXORA_SITE_ROOT}`)) {
    const label = host.slice(0, -1 * (NEXORA_SITE_ROOT.length + 1));
    if (!label || label.includes(".")) return { kind: "app" };
    if (RESERVED_SUBDOMAINS.has(label)) return { kind: "app" };
    if (!PUBLIC_SLUG_RE.test(label)) return { kind: "app" };
    return { kind: "nexora-subdomain", slug: label };
  }

  return { kind: "custom-domain", domain: host };
}

/** URL do subdomínio Nexora do site (exige certificado curinga provisionado). */
export function nexoraSubdomainUrl(slug: string): string {
  return `https://${slug}.${NEXORA_SITE_ROOT}`;
}

/**
 * URL pública por caminho no domínio principal — sempre servida com HTTPS válido,
 * sem depender de certificado curinga para subdomínios.
 */
export function nexoraPathUrl(slug: string): string {
  return `https://${NEXORA_SITE_ROOT}/s/${slug}`;
}

export type DomainCandidate = {
  domain: string;
  status?: string | null;
  ssl_status?: string | null;
  is_primary?: boolean | null;
};

/** Um domínio só é utilizável quando está ativo. */
export function isUsableDomain(d: DomainCandidate): boolean {
  const status = String(d.status ?? "").toLowerCase();
  return !!normalizeHostname(d.domain) && (status === "active" || status === "connected" || status === "ready");
}

/**
 * URL pública principal (canônica) do projeto: domínio personalizado ativo
 * quando existir, senão o subdomínio Nexora.
 */
export function resolvePublicUrl(args: {
  slug: string;
  domains?: DomainCandidate[] | null;
}): { url: string; host: string; source: "custom-domain" | "nexora-subdomain" | "nexora-path" } {
  const usable = (args.domains ?? []).filter(isUsableDomain);
  const primary = usable.find((d) => d.is_primary) ?? usable[0];
  if (primary) {
    const host = normalizeHostname(primary.domain);
    return { url: `https://${host}`, host, source: "custom-domain" };
  }
  // Subdomínio curinga depende de certificado wildcard; o caminho /s/<slug> no
  // domínio raiz já tem HTTPS válido, então é a URL pública padrão.
  return { url: nexoraPathUrl(args.slug), host: NEXORA_SITE_ROOT, source: "nexora-path" };
}
