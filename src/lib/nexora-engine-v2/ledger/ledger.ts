/** Sub 4 — Banking & Ledger: partidas dobradas em centavos, cadeia de hash anti-adulteração, idempotência e webhook HMAC. */
export interface Posting { account: string; amount: number } // + débito, − crédito (centavos inteiros)
export interface Entry { id: string; key: string; postings: Posting[]; memo: string; at: number; prev: string; hash: string }

async function sha256(s: string) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join(""); }
const body = (e: Omit<Entry, "hash">) => JSON.stringify([e.id, e.key, e.postings, e.memo, e.at, e.prev]);

export function createLedger(opts: { allowNegative?: (account: string) => boolean } = {}) {
  const entries: Entry[] = []; const keys = new Map<string, Entry>();
  const neg = opts.allowNegative ?? ((a) => a.startsWith("external:") || a.startsWith("revenue:"));
  const balance = (account: string) => -entries.reduce((s, e) => s + e.postings.filter((p) => p.account === account).reduce((x, p) => x + p.amount, 0), 0);
  return {
    balance, entries: () => entries.map((e) => ({ ...e, postings: e.postings.map((p) => ({ ...p })) })), /** só para testes de adulteração */ __raw: () => entries,
    async post(key: string, postings: Posting[], memo = "", at = Date.now()): Promise<Entry> {
      const dup = keys.get(key); if (dup) return dup; // idempotente
      if (postings.length < 2) throw new Error("NEED_TWO_LEGS");
      if (postings.some((p) => !Number.isSafeInteger(p.amount) || p.amount === 0 || !p.account)) throw new Error("INVALID_AMOUNT");
      if (postings.reduce((s, p) => s + p.amount, 0) !== 0) throw new Error("UNBALANCED");
      for (const p of postings) if (p.amount > 0 && !neg(p.account) && balance(p.account) - p.amount < 0) throw new Error("INSUFFICIENT_FUNDS");
      const base = { id: `e${entries.length + 1}`, key, postings: postings.map((p) => ({ ...p })), memo, at, prev: entries[entries.length - 1]?.hash ?? "GENESIS" };
      const e = { ...base, hash: await sha256(body(base)) }; entries.push(e); keys.set(key, e); return e;
    },
    /** Transferência entre carteiras (débito na origem = saída). */
    transfer(key: string, from: string, to: string, cents: number, memo = "") { return this.post(key, [{ account: from, amount: cents }, { account: to, amount: -cents }], memo); },
    deposit(key: string, to: string, cents: number, memo = "") { return this.post(key, [{ account: "external:bank", amount: cents }, { account: to, amount: -cents }], memo); },
    async verify(): Promise<{ ok: true } | { ok: false; at: number }> {
      let prev = "GENESIS";
      for (let i = 0; i < entries.length; i++) { const e = entries[i]!; if (e.prev !== prev || e.hash !== (await sha256(body(e))) || e.postings.reduce((s, p) => s + p.amount, 0) !== 0) return { ok: false, at: i }; prev = e.hash; }
      return { ok: true };
    },
    trialBalanceZero: () => entries.every((e) => e.postings.reduce((s, p) => s + p.amount, 0) === 0),
  };
}

export const toCents = (v: string | number) => { const n = typeof v === "number" ? v : Number(String(v).replace(/\./g, "").replace(",", ".")); if (!Number.isFinite(n)) throw new Error("INVALID_AMOUNT"); return Math.round(n * 100); };

/** Webhook HMAC-SHA256 (hex) em tempo constante. */
export async function hmacHex(secret: string, payload: string) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(payload)))].map((x) => x.toString(16).padStart(2, "0")).join("");
}
export async function verifyWebhook(secret: string, payload: string, signature: string, ts?: number, now = Date.now()) {
  if (ts !== undefined && Math.abs(now - ts) > 5 * 60_000) return false; // anti-replay
  const exp = await hmacHex(secret, ts !== undefined ? `${ts}.${payload}` : payload); const sig = signature.replace(/^sha256=/, "").toLowerCase();
  if (sig.length !== exp.length) return false; let d = 0; for (let i = 0; i < exp.length; i++) d |= exp.charCodeAt(i) ^ sig.charCodeAt(i); return d === 0;
}

/** Conciliação: evento do provedor (Asaas/Celcoin/Stark) → lançamento idempotente. */
export function normalizeBaasEvent(provider: "asaas" | "celcoin" | "starkbank", ev: any): { key: string; account: string; cents: number } | null {
  if (provider === "asaas" && ev?.event === "PAYMENT_RECEIVED") return { key: `asaas:${ev.payment?.id}`, account: `wallet:${ev.payment?.externalReference}`, cents: toCents(ev.payment?.value) };
  if (provider === "celcoin" && ev?.status === "CONFIRMED") return { key: `celcoin:${ev.endToEndId}`, account: `wallet:${ev.clientCode}`, cents: toCents(ev.amount) };
  if (provider === "starkbank" && ev?.event?.log?.type === "credited") { const d = ev.event.log.deposit; return { key: `stark:${d?.id}`, account: `wallet:${d?.tags?.[0]}`, cents: Number(d?.amount) }; }
  return null;
}
