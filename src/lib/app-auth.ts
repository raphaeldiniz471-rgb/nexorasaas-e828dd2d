/**
 * Contas reais dos apps gerados (usuários finais, separados das contas Nexora).
 * Funções puras (WebCrypto) — sem env, testáveis. O servidor injeta o segredo.
 */
const enc = new TextEncoder();
import { userStateRuntime } from "@/lib/nexora-engine-v2/user-state-runtime";
const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

const hmacKey = (secret: string) =>
  crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);

/** Token assinado `payload.assinatura` com expiração `x` (segundos). */
export async function signToken(payload: Record<string, unknown>, secret: string, ttlSec: number): Promise<string> {
  const body = b64u(enc.encode(JSON.stringify({ ...payload, x: Math.floor(Date.now() / 1000) + ttlSec })));
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", await hmacKey(secret), enc.encode(body)));
  return `${body}.${b64u(sig)}`;
}

export async function verifyToken<T = Record<string, unknown>>(token: string, secret: string): Promise<T | null> {
  const [body, sig] = String(token ?? "").split(".");
  if (!body || !sig) return null;
  try {
    const ok = await crypto.subtle.verify("HMAC", await hmacKey(secret), unb64u(sig), enc.encode(body));
    if (!ok) return null;
    const p = JSON.parse(new TextDecoder().decode(unb64u(body))) as T & { x?: number };
    if (!p.x || p.x < Date.now() / 1000) return null;
    return p;
  } catch {
    return null;
  }
}

/** Leitura SEM verificação da sessão guardada no navegador (só para decidir a interface); o servidor sempre confere a assinatura e o papel no banco. */
export function sessionHint(token: string | null | undefined): { u: string; p: string; r: string } | null {
  try {
    const c = JSON.parse(new TextDecoder().decode(unb64u(String(token ?? "").split(".")[0] ?? ""))) as { u?: string; p?: string; k?: string; r?: string; x?: number };
    return c.k === "s" && c.u && c.p && c.x && c.x * 1000 > Date.now() ? { u: c.u, p: c.p, r: c.r === "owner" || c.r === "admin" ? c.r : "client" } : null;
  } catch {
    return null;
  }
}

const ITER = 100_000;
async function derive(pw: string, salt: Uint8Array, iter: number) {
  const k = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new Uint8Array(salt), iterations: iter }, k, 256));
}

export async function hashPassword(pw: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${ITER}$${b64u(salt)}$${b64u(await derive(pw, salt, ITER))}`;
}

export async function verifyPassword(pw: string, stored: string | null | undefined): Promise<boolean> {
  const [alg, it, s, h] = String(stored ?? "").split("$");
  if (alg !== "pbkdf2" || !s || !h) return false;
  const a = await derive(pw, unb64u(s), Number(it) || ITER), b = unb64u(h);
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

/** Origem pública da API dos apps: atrás de proxy o servidor pode ver localhost; usa o host repassado ou quem abriu a página — evita "Failed to fetch" em https. */
export function publicApiOrigin(request: Request): string {
  const url = new URL(request.url);
  if (!/^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)$/.test(url.hostname)) return url.origin;
  const first = (h: string) => (request.headers.get(h) ?? "").split(",")[0]!.trim();
  const host = first("x-forwarded-host");
  if (/^[a-z0-9.-]+(:\d+)?$/i.test(host)) {
    const proto = first("x-forwarded-proto");
    return `${proto === "http" ? "http" : "https"}://${host}`;
  }
  for (const h of ["origin", "referer"]) {
    try { const o = new URL(first(h)); if (o.protocol === "https:") return o.origin; } catch { /* sem cabeçalho válido */ }
  }
  return url.origin;
}

/** Marca o HTML do app com o id do projeto e a origem da API (só se tiver a tela de entrada ou for SaaS compilado — este só recebe a marca, sem script extra). */
export function injectAppAuthMeta(html: string, projectId: string, apiOrigin: string): string {
  if (!(html.includes('id="nx-gate"') || html.includes('data-app="booking"') || html.includes('data-compiler="nexora.visual.v1"')) || /<meta name="nx-app"[^>]*data-api=/.test(html)) return html;
  html = html.replace(/<meta name="nx-app"[^>]*>/g, "");
  const q = (s: string) => s.replace(/[&"<>]/g, "");
  const meta = `<meta name="nx-app" content="${q(projectId)}" data-api="${q(apiOrigin.replace(/\/$/, ""))}">`;
  const marked = /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `${meta}</head>`) : meta + html;
  return html.includes('id="nx-gate"') ? marked.replace(/(<body\b[^>]*>)/i, `$1${userStateRuntime()}`) : marked;
}

/** Máximo de contas por rede/aparelho em cada app. */
export const APP_MAX_ACCOUNTS_PER_IP = 5;
/** Tentativas de senha erradas antes do bloqueio temporário. */
export const APP_MAX_FAILED_LOGINS = 5;
export const APP_LOCK_MINUTES = 15;

/** Perfil da conta do app: tema "app" = o visual que o dono escolheu; idioma muda só datas e números. */
export const APP_THEMES = ["app", "light", "dark"] as const;
export const APP_LOCALES = ["pt-BR", "en-US", "es-ES"] as const;
export const APP_AVATAR_LIMIT = 2 * 1024 * 1024;
/** Foto de perfil: só PNG/JPG/WebP reais (bytes conferidos), até 2 MB. */
export function avatarMime(bytes: Uint8Array): string | null {
  if (!bytes.length || bytes.length > APP_AVATAR_LIMIT) return null;
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "image/jpeg";
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((b, i) => bytes[i] === b)) return "image/png";
  const ascii = (a: number, b: number) => String.fromCharCode(...bytes.slice(a, b));
  return ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP" ? "image/webp" : null;
}
