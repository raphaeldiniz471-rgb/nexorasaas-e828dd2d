// Nexora Data Vault — criptografia pura (Web Crypto, roda no servidor e em testes).
// Token: nxsec_v1.<iv b64url>.<ciphertext+tag b64url>. Chave AES-256-GCM derivada por HKDF (dono+projeto).
const enc = new TextEncoder();
const dec = new TextDecoder();
export const TOKEN_PREFIX = "nxsec_v1.";

const SENSITIVE = /(senha|password|pass|secret|segredo|token|api_?key|chave|cpf|cnpj|rg|cartao|card|cvv|iban|pix|conta|account|ssn|documento)/i;
export const isSensitiveKey = (k: string) => SENSITIVE.test(k);

const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function hkdf(master: string, info: string, usage: "enc" | "mac") {
  const base = await crypto.subtle.importKey("raw", enc.encode(master), "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: enc.encode("nexora-vault-v1"), info: enc.encode(`${usage}:${info}`) },
    base,
    usage === "enc" ? { name: "AES-GCM", length: 256 } : { name: "HMAC", hash: "SHA-256", length: 256 },
    false,
    usage === "enc" ? ["encrypt", "decrypt"] : ["sign"],
  );
}

export type VaultKeys = { enc: CryptoKey; mac: CryptoKey };
export async function deriveKeys(master: string, scope: string): Promise<VaultKeys> {
  if (!master || master.length < 32) throw new Error("VAULT_KEY_MISSING");
  return { enc: await hkdf(master, scope, "enc"), mac: await hkdf(master, scope, "mac") };
}

export async function encryptValue(k: VaultKeys, value: unknown): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k.enc, enc.encode(JSON.stringify(value))));
  return `${TOKEN_PREFIX}${b64u(iv)}.${b64u(ct)}`;
}

export async function decryptValue(k: VaultKeys, token: string): Promise<unknown> {
  if (!token.startsWith(TOKEN_PREFIX)) throw new Error("NOT_A_TOKEN");
  const [iv, ct] = token.slice(TOKEN_PREFIX.length).split(".");
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64u(iv) }, k.enc, unb64u(ct));
  return JSON.parse(dec.decode(pt));
}

export async function blindIndex(k: VaultKeys, value: unknown): Promise<string> {
  const norm = String(value ?? "").trim().toLowerCase();
  return b64u(new Uint8Array(await crypto.subtle.sign("HMAC", k.mac, enc.encode(norm)))).slice(0, 32);
}

export async function sha256(s: string) {
  return b64u(new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s))));
}

/** Cifra campos sensíveis (auto + explícitos) no primeiro nível do documento. */
export async function sealDocument(k: VaultKeys, data: Record<string, unknown>, explicit: string[] = []) {
  const out: Record<string, unknown> = {};
  const fields: string[] = [];
  const index: Record<string, string> = {};
  for (const [key, v] of Object.entries(data)) {
    const already = typeof v === "string" && v.startsWith(TOKEN_PREFIX);
    if (!already && v !== null && v !== undefined && (explicit.includes(key) || isSensitiveKey(key))) {
      out[key] = await encryptValue(k, v);
      index[key] = await blindIndex(k, v);
      fields.push(key);
    } else {
      out[key] = v;
      if (already) fields.push(key);
    }
  }
  return { data: out, fields, index };
}

export async function openDocument(k: VaultKeys, data: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(data)) {
    out[key] = typeof v === "string" && v.startsWith(TOKEN_PREFIX) ? await decryptValue(k, v) : v;
  }
  return out;
}

export function normalizePath(p: string) {
  const clean = ("/" + p.trim()).replace(/\/+/g, "/").replace(/\/$/, "");
  if (!/^\/[A-Za-z0-9_\-./ ]{1,500}$/.test(clean) || clean.includes("..")) throw new Error("INVALID_PATH");
  const i = clean.lastIndexOf("/");
  return { path: clean, folder: i === 0 ? "/" : clean.slice(0, i), name: clean.slice(i + 1) };
}
