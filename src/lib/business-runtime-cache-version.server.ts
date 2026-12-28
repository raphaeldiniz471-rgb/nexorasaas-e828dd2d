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

export async function getRuntimeCacheVersion(projectId?: string | null): Promise<number> {
  const { getRuntimeSpecVersion } = await import("./system-spec-version-registry.server");
  if (!projectId || projectId === GLOBAL_KEY) return 0;
  return getRuntimeSpecVersion(projectId);
}

export async function incrementRuntimeCacheVersion(projectId: string, tenantId: string): Promise<number> {
  const { incrementSystemSpecVersion } = await import("./system-spec-version-registry.server");
  return incrementSystemSpecVersion(projectId, tenantId);
}

export function resetRuntimeCacheVersions() {
  VERSIONS.clear();
}
