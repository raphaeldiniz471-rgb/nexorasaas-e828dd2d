/**
 * NEXORA — BUSINESS RUNTIME CACHE VERSION REGISTRY (B7.2).
 *
 * Contador monotônico por projeto usado pela `business-runtime-factory` para
 * decidir se um `LoadedBusinessRuntime` cacheado ainda é válido. Toda
 * mutação de fonte-de-runtime (spec, master document, entity_defs,
 * system_specs, executable rules) DEVE chamar
 * `incrementRuntimeCacheVersion(projectId)` — TTL é apenas GC de memória,
 * NUNCA autoridade de consistência.
 */

const VERSIONS = new Map<string, number>();
const GLOBAL_KEY = "__global__";

export function getRuntimeCacheVersion(projectId?: string | null): number {
  const key = projectId && projectId.length ? projectId : GLOBAL_KEY;
  return (VERSIONS.get(key) ?? 0) + (VERSIONS.get(GLOBAL_KEY) ?? 0);
}

export function incrementRuntimeCacheVersion(projectId?: string | null): number {
  const key = projectId && projectId.length ? projectId : GLOBAL_KEY;
  const next = (VERSIONS.get(key) ?? 0) + 1;
  VERSIONS.set(key, next);
  return next;
}

export function resetRuntimeCacheVersions() {
  VERSIONS.clear();
}
