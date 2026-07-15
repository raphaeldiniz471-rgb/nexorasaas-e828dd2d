/**
 * NEXORA 10.2 — Cache in-memory leve para hot paths (knowledge, templates, registry).
 * TTL por chave; escopo por worker; sem dependências externas.
 * Uso: const v = await cached("brain:registry", 60_000, () => supabase.from(...).select(...));
 */
type Entry<T> = { value: T; expiresAt: number };
const store = new Map<string, Entry<unknown>>();

export async function cached<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const hit = store.get(key) as Entry<T> | undefined;
  if (hit && hit.expiresAt > now) return hit.value;
  const value = await loader();
  store.set(key, { value, expiresAt: now + ttlMs });
  return value;
}

export function invalidate(prefix?: string) {
  if (!prefix) { store.clear(); return; }
  for (const k of store.keys()) if (k.startsWith(prefix)) store.delete(k);
}

export function cacheStats() {
  const now = Date.now();
  let live = 0, stale = 0;
  for (const e of store.values()) (e.expiresAt > now ? live++ : stale++);
  return { size: store.size, live, stale };
}
