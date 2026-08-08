/**
 * NEXORA — SYSTEM SPECIFICATION VERSIONING & CACHE REGISTRY (S7.1).
 *
 * Autoridade central de versionamento para System Specifications.
 * Garante que o runtime e caches derivados estejam sempre sincronizados com a
 * versão oficial da especificação.
 */

// Usamos variáveis globais no escopo do módulo para persistência em memória durante o ciclo do Worker.
const SPEC_VERSIONS = new Map<string, number>();
const RUNTIME_VERSIONS = new Map<string, number>();
export const GLOBAL_KEY = "__global__";

/** Obtém a versão atual da System Spec para um projeto. */
export function getSystemSpecVersion(projectId?: string | null): number {
  const key = projectId || GLOBAL_KEY;
  return SPEC_VERSIONS.get(key) ?? 0;
}

/** Incrementa a versão da System Spec, forçando invalidação de runtimes antigos. */
export function incrementSystemSpecVersion(projectId?: string | null): number {
  const key = projectId || GLOBAL_KEY;
  const next = (SPEC_VERSIONS.get(key) ?? 0) + 1;
  SPEC_VERSIONS.set(key, next);
  return next;
}

/** Obtém a versão da System Spec que o runtime atual está utilizando. */
export function getRuntimeSpecVersion(projectId?: string | null): number {
  const key = projectId || GLOBAL_KEY;
  return RUNTIME_VERSIONS.get(key) ?? 0;
}

/** Registra que o runtime foi atualizado para uma versão específica da spec. */
export function setRuntimeSpecVersion(projectId: string | null, version: number): void {
  const key = projectId || GLOBAL_KEY;
  RUNTIME_VERSIONS.set(key, version);
}

/** Verifica se o runtime atual de um projeto é consistente com a especificação oficial. */
export function isRuntimeConsistent(projectId: string | null): boolean {
  return getRuntimeSpecVersion(projectId) === getSystemSpecVersion(projectId);
}

/** Invalida forçadamente o runtime de um projeto marcando-o como stale. */
export function invalidateSystemRuntime(projectId: string | null): void {
  incrementSystemSpecVersion(projectId);
}

