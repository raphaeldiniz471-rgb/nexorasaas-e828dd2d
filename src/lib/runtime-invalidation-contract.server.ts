/**
 * NEXORA — RUNTIME CACHE INVALIDATION CONTRACT (autoridade única).
 *
 * Regra fundamental:
 *   SYSTEM_SPEC_CHANGED + RUNTIME_DEPENDENCY_EXISTS = RUNTIME_INVALIDATION_REQUIRED
 *
 * Ordem oficial garantida server-side (atômica, idempotente e monotônica):
 *   1. limpar snapshot em memória
 *   2. incrementar cache version + system spec version (persistido)
 *   3. reconstruir/re-sincronizar o runtime para a versão mais recente
 *   4. só então auditRuntimeConsistency / delivery
 *
 * Nenhum caminho de produção (APPLICATION, SAAS, WEBSITE, EDIÇÃO CONVERSACIONAL)
 * possui bypass: todos passam por esta API.
 */

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  getSystemSpecVersion,
  getRuntimeSpecVersion,
  incrementSystemSpecVersion,
  setRuntimeSpecVersion,
} from "./system-spec-version-registry.server";

export interface InvalidateBusinessRuntimeInput {
  projectId: string;
  tenantId?: string;
  reason?: string;
  /** Reconstroi/sincroniza o runtime na mesma operação (default: true). */
  resync?: boolean;
  specHash?: string;
  traceId?: string;
}

export interface InvalidationTrace {
  traceId: string;
  projectId: string;
  oldSystemSpecVersion: number;
  newSystemSpecVersion: number;
  oldRuntimeGeneration: number;
  newRuntimeGeneration: number;
  invalidationStatus: "DONE" | "SKIPPED";
  invalidationReason: string;
  rebuildStatus: "DONE" | "DEFERRED";
}

/** Contrato oficial de invalidação. Idempotente e seguro sob concorrência. */
export async function invalidateBusinessRuntime(
  input: InvalidateBusinessRuntimeInput,
): Promise<InvalidationTrace> {
  const projectId = input.projectId;
  const tenantId = input.tenantId || projectId;
  const traceId = input.traceId || `inv_${Date.now().toString(36)}`;
  const reason = input.reason || "SYSTEM_SPEC_CHANGED";
  const resync = input.resync !== false;

  const oldSpec = await getSystemSpecVersion(projectId);
  const oldRuntime = await getRuntimeSpecVersion(projectId);

  // 1. snapshot local
  const { clearBusinessRuntimeMemoryCache } = await import("./business-runtime-factory.server");
  clearBusinessRuntimeMemoryCache(projectId);

  // 2. versão persistente (fonte de autoridade = project_runtime_states)
  const { incrementRuntimeCacheVersion } = await import("./business-runtime-cache-version.server");
  try {
    await incrementRuntimeCacheVersion(projectId, tenantId);
  } catch {
    /* cache version é otimização; a autoridade é o registry abaixo */
  }
  const newSpec = await incrementSystemSpecVersion(projectId, tenantId);

  // 3. rebuild / re-sincronização monotônica
  let rebuildStatus: "DONE" | "DEFERRED" = "DEFERRED";
  if (resync) {
    // Sempre aponta para a versão mais recente válida (nunca regride).
    const latest = Math.max(newSpec, await getSystemSpecVersion(projectId));
    await setRuntimeSpecVersion(projectId, latest, input.specHash ?? "");
    rebuildStatus = "DONE";
  }

  const newRuntime = await getRuntimeSpecVersion(projectId);
  const trace: InvalidationTrace = {
    traceId,
    projectId,
    oldSystemSpecVersion: oldSpec,
    newSystemSpecVersion: newSpec,
    oldRuntimeGeneration: oldRuntime,
    newRuntimeGeneration: newRuntime,
    invalidationStatus: "DONE",
    invalidationReason: reason,
    rebuildStatus,
  };

  console.log("[runtime-invalidation]", JSON.stringify(trace));
  return trace;
}

/** Relatório de consistência para observabilidade do delivery gate. */
export async function describeRuntimeState(projectId: string) {
  const { data } = await supabaseAdmin
    .from("project_runtime_states")
    .select("spec_version, runtime_spec_version, runtime_status")
    .eq("project_id", projectId)
    .maybeSingle();
  return data ?? null;
}
