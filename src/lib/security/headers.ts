/**
 * NEXORA — HEADERS DE SEGURANÇA (aplicados a toda resposta do servidor).
 *
 * A CSP é compatível com a arquitetura atual (Vite/TanStack + Supabase +
 * preview em iframe do editor), sem liberar "*" para conexões nem scripts.
 */
const CONNECT = [
  "'self'",
  "https://*.supabase.co",
  "wss://*.supabase.co",
  "https://*.lovable.app",
  "https://*.lovable.dev",
  "https://api.mercadopago.com",
  "https://api.pexels.com",
  "https://openverse.org",
  "https://api.openverse.org",
  // Voz Piper local (modelo + motor WASM baixados uma vez e guardados no aparelho)
  "https://huggingface.co",
  "https://*.huggingface.co",
  "https://*.hf.co",
  "https://cdn.jsdelivr.net",
  "https://cdnjs.cloudflare.com",
].join(" ");

const CSP = [
  "default-src 'self'",
  // Vite/HMR e a hidratação do TanStack exigem inline; eval fica fora.
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://cdn.jsdelivr.net https://cdnjs.cloudflare.com https://*.lovable.app https://*.lovable.dev https://accounts.google.com https://esm.sh",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' data: blob: https:",
  `connect-src ${CONNECT}`,
  "frame-src 'self' https://*.lovable.app https://*.lovable.dev https://accounts.google.com https://www.youtube.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  // A Nexora roda dentro do editor: manter iframe permitido para origens conhecidas.
  "frame-ancestors 'self' https://*.lovable.app https://*.lovable.dev https://lovable.dev",
  "upgrade-insecure-requests",
].join("; ");

const DEV_CSP = CSP.replace(
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' 'unsafe-eval'",
).replace(`connect-src ${CONNECT}`, `connect-src ${CONNECT} ws: http://localhost:* https://localhost:*`);

const STATIC_HEADERS: Record<string, string> = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(self), geolocation=(), payment=(), usb=()",
  "x-frame-options": "SAMEORIGIN",
  "cross-origin-opener-policy": "same-origin-allow-popups",
  "x-permitted-cross-domain-policies": "none",
  "x-dns-prefetch-control": "off",
};

/** Rotas cujo conteúdo nunca deve ser indexado nem armazenado em cache público. */
const PRIVATE_PREFIXES = [
  "/api/",
  "/admin",
  "/central",
  "/owner-core",
  "/ai-builder",
  "/saas.",
  "/sys.",
  "/reset-password",
  "/auth",
];

export function isPrivatePath(pathname: string): boolean {
  return PRIVATE_PREFIXES.some((p) => pathname === p || pathname.startsWith(p));
}

/** Aplica headers de segurança sem sobrescrever headers já definidos pela rota. */
export function withSecurityHeaders(response: Response, request: Request, isProd: boolean): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(STATIC_HEADERS)) {
    if (!headers.has(key)) headers.set(key, value);
  }
  if (!headers.has("content-security-policy")) {
    headers.set("content-security-policy", isProd ? CSP : DEV_CSP);
  }
  if (isProd && !headers.has("strict-transport-security")) {
    headers.set("strict-transport-security", "max-age=31536000; includeSubDomains; preload");
  }

  let pathname = "/";
  try {
    pathname = new URL(request.url).pathname;
  } catch {
    /* url inválida: mantém default */
  }

  // Retorno de OAuth social: o popup vem do TikTok/Instagram (cross-origin);
  // COOP restritivo faz o Chrome bloquear a resposta (ERR_BLOCKED_BY_RESPONSE).
  if (pathname.startsWith("/oauth/") || pathname.startsWith("/api/public/preview/") || pathname.startsWith("/s/")) {
    headers.set("cross-origin-opener-policy", "unsafe-none");
    headers.delete("x-frame-options");
    headers.delete("cross-origin-embedder-policy");
    headers.delete("cross-origin-resource-policy");
    const csp = headers.get("content-security-policy");
    if (csp) headers.set("content-security-policy", csp.replace(/;\s*frame-ancestors[^;]*/, ""));
  }

  if (isPrivatePath(pathname)) {
    headers.set("x-robots-tag", "noindex, nofollow, noarchive");
    if (!headers.has("cache-control")) headers.set("cache-control", "no-store, private");
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export const SECURITY_CSP = CSP;
export const SECURITY_STATIC_HEADERS = STATIC_HEADERS;
