/**
 * NEXORA — PERFORMANCE CACHE LAYER (FASE 2)
 *
 * Cache in-memory para dados estáticos e resultados de consultas pesadas.
 */

const CACHE_TTL = 1000 * 60 * 60; // 1 hora padrão

type CacheEntry<T> = {
  data: T;
  expiresAt: number;
};

const cache = new Map<string, CacheEntry<any>>();

/**
 * Recupera um item do cache ou executa a função para obtê-lo.
 */
export async function withCache<T>(key: string, fn: () => Promise<T>, ttl = CACHE_TTL): Promise<T> {
  const entry = cache.get(key);
  const now = Date.now();

  if (entry && entry.expiresAt > now) {
    return entry.data;
  }

  const data = await fn();
  cache.set(key, {
    data,
    expiresAt: now + ttl
  });

  return data;
}

/**
 * Limpa o cache para uma chave específica ou todo o cache.
 */
export function invalidateCache(key?: string): void {
  if (key) {
    cache.delete(key);
  } else {
    cache.clear();
  }
}
