/**
 * Origem canônica da Nexora para links enviados por e-mail (reset de senha,
 * confirmação de conta, convites). Em ambientes de preview (*.lovableproject.com,
 * *.lovable.app) o link volta apontando para o domínio próprio da Nexora.
 */
export const CANONICAL_APP_URL = "https://mynexora.org";

const PREVIEW_HOST_PATTERNS = [".lovableproject.com", ".lovable.app", "localhost", "127.0.0.1"];

export function appOrigin(): string {
  if (typeof window === "undefined") return CANONICAL_APP_URL;
  const host = window.location.hostname;
  if (PREVIEW_HOST_PATTERNS.some((p) => host.endsWith(p) || host === p)) return CANONICAL_APP_URL;
  return window.location.origin;
}

export function appUrl(path: string): string {
  return `${appOrigin()}${path.startsWith("/") ? path : `/${path}`}`;
}
