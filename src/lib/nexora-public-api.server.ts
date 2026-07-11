// Núcleo server-only da API pública Nexora: geração, hash e validação de chaves.
// Nunca importar em rotas/`.functions.ts` no top-level — só dentro de handlers.

import { createHash, randomBytes, timingSafeEqual } from "crypto";

export type ApiKeyRow = {
  id: string;
  user_id: string;
  name: string;
  key_prefix: string;
  key_hash: string;
  last4: string;
  plan: string;
  status: string;
  rate_limit_per_min: number;
  expires_at: string | null;
  last_used_at: string | null;
  created_at: string;
};

const B64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

function b64url(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i++) out += B64URL[bytes[i] % B64URL.length];
  return out;
}

export function mintApiKey(): { plaintext: string; prefix: string; last4: string; hash: string } {
  const prefix = "nx_live_";
  const body = b64url(randomBytes(32));
  const plaintext = `${prefix}${body}`;
  const hash = createHash("sha256").update(plaintext).digest("hex");
  return { plaintext, prefix, last4: plaintext.slice(-4), hash };
}

export function hashApiKey(plaintext: string): string {
  return createHash("sha256").update(plaintext).digest("hex");
}

export function extractApiKey(req: Request): string | null {
  const auth = req.headers.get("authorization");
  if (auth?.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim();
  const x = req.headers.get("x-api-key");
  return x?.trim() || null;
}

export function safeEqualHex(a: string, b: string): boolean {
  try {
    const ba = Buffer.from(a, "hex");
    const bb = Buffer.from(b, "hex");
    return ba.length === bb.length && timingSafeEqual(ba, bb);
  } catch {
    return false;
  }
}
