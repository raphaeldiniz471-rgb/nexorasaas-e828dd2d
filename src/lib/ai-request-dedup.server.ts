/**
 * NEXORA — AI REQUEST DEDUPLICATION.
 *
 * Evita reexecutar a mesma operação de IA/derivação para o mesmo estado.
 * Chave: projectId + agent + operation + inputHash + systemSpecVersion.
 * Nunca reutiliza quando inputHash ou systemSpecVersion mudam.
 */
import { countCreationEvent } from "./creation-performance-trace.server";

type Entry = { value: unknown; at: number };

const store = new Map<string, Entry>();
const TTL_MS = 15 * 60 * 1000;

export function stableHash(input: unknown): string {
  const json = typeof input === "string" ? input : JSON.stringify(input ?? null);
  let h = 2166136261;
  for (let i = 0; i < json.length; i++) {
    h ^= json.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export type DedupKeyParts = {
  projectId?: string | null;
  agent: string;
  operation: string;
  input: unknown;
  systemSpecVersion?: number | string | null;
};

export function dedupKey(p: DedupKeyParts): string {
  return [
    p.projectId ?? "no-project",
    p.agent,
    p.operation,
    stableHash(p.input),
    String(p.systemSpecVersion ?? 0),
  ].join("|");
}

/** Executa `fn` apenas se não houver resultado válido para o mesmo estado. */
export async function dedupedCall<T>(
  parts: DedupKeyParts & { traceId?: string },
  fn: () => Promise<T> | T,
): Promise<T> {
  const key = dedupKey(parts);
  const hit = store.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) {
    if (parts.traceId) countCreationEvent(parts.traceId, "cacheHits");
    return hit.value as T;
  }
  if (parts.traceId) {
    countCreationEvent(parts.traceId, "cacheMisses");
    countCreationEvent(parts.traceId, "aiCalls");
  }
  const value = await fn();
  store.set(key, { value, at: Date.now() });
  return value;
}

/** Invalida por projeto (ex.: nova versão de SystemSpec). */
export function invalidateProjectDedup(projectId: string): number {
  let n = 0;
  for (const key of [...store.keys()]) {
    if (key.startsWith(`${projectId}|`)) {
      store.delete(key);
      n++;
    }
  }
  return n;
}

export function clearDedupStore(): void {
  store.clear();
}
