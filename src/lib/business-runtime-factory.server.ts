/**
 * NEXORA — BUSINESS RUNTIME FACTORY (Bloco 6).
 *
 * Fábrica única, autoritativa e cacheada de `BusinessRuntime` para o SaaS
 * gerado. Nenhum ponto do sistema pode instanciar um Runtime diretamente
 * ao processar CRUD/automação — deve passar por aqui.
 *
 * Regras:
 *  - Runtime SEMPRE nasce carregado com `ExecutableRule[]` reais do projeto
 *    (persistidos em `ai_builder_projects.spec.executableRules`).
 *  - Se o projeto ainda não materializou regras (spec ausente), a factory
 *    devolve `runtimeSource: "legacy"` — permitido para projetos antigos,
 *    bloqueado no pipeline via BUSINESS_RUNTIME_FACTORY_GATE.
 *  - Cache in-memory por `projectId` invalidado por assinatura do spec.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  createBusinessRuntime,
  type BusinessRuntime,
} from "./business-runtime-engine.server";
import type { BusinessRuleExecutionOutput } from "./business-rule-execution-engine.server";
import type { ProjectedBusinessRulesOutput } from "./executable-rule-projections.server";

export type RuntimeSource = "executable_rules" | "legacy";

export type LoadedBusinessRuntime = {
  runtime: BusinessRuntime;
  projectId: string;
  runtimeId: string;
  ruleCount: number;
  executionSignature: string;
  projectionSignature: string;
  runtimeSource: RuntimeSource;
  loadedFrom: "cache" | "spec";
  createdAt: string;
};

type SpecShape = {
  executableRules?: BusinessRuleExecutionOutput | null;
  businessRules?: ProjectedBusinessRulesOutput | null;
  businessRulesSource?: string;
};

type CacheEntry = { loaded: LoadedBusinessRuntime; specSignature: string };

const CACHE = new Map<string, CacheEntry>();
const TTL_MS = 60_000;

function signatureOf(spec: SpecShape | null | undefined): string {
  return (
    spec?.executableRules?.signature ??
    spec?.businessRules?.__executionSignature ??
    "empty"
  );
}

function nowIso() {
  return new Date().toISOString();
}

function buildFromSpec(
  projectId: string,
  spec: SpecShape | null | undefined,
): LoadedBusinessRuntime {
  const runtime = createBusinessRuntime((spec ?? {}) as Parameters<typeof createBusinessRuntime>[0]);
  const hasRules = runtime.ruleCount > 0;
  return {
    runtime,
    projectId,
    runtimeId: `${projectId}:${runtime.signature}`,
    ruleCount: runtime.ruleCount,
    executionSignature: spec?.executableRules?.signature ?? runtime.signature,
    projectionSignature:
      spec?.businessRules?.__executionSignature ?? runtime.signature,
    runtimeSource: hasRules ? "executable_rules" : "legacy",
    loadedFrom: "spec",
    createdAt: nowIso(),
  };
}

/**
 * Carrega o Runtime autoritativo para um projeto. Consulta
 * `ai_builder_projects.spec` para obter as `ExecutableRule[]` materializadas.
 */
export async function loadBusinessRuntime(input: {
  projectId: string;
  supabase: SupabaseClient;
}): Promise<LoadedBusinessRuntime> {
  const { projectId, supabase } = input;
  if (!projectId) throw new Error("business_runtime_factory: projectId required");

  const cached = CACHE.get(projectId);
  const nowMs = Date.now();
  if (cached && nowMs - Date.parse(cached.loaded.createdAt) < TTL_MS) {
    return { ...cached.loaded, loadedFrom: "cache" };
  }

  const { data, error } = await supabase
    .from("ai_builder_projects")
    .select("spec")
    .eq("id", projectId)
    .maybeSingle();
  if (error) throw new Error(`business_runtime_factory: ${error.message}`);

  const spec = ((data?.spec as Record<string, unknown> | undefined) ?? null) as
    | SpecShape
    | null;
  const sig = signatureOf(spec);

  if (cached && cached.specSignature === sig) {
    // signature unchanged; refresh timestamp and reuse instance
    cached.loaded.createdAt = nowIso();
    return { ...cached.loaded, loadedFrom: "cache" };
  }

  const loaded = buildFromSpec(projectId, spec);
  CACHE.set(projectId, { loaded, specSignature: sig });
  return loaded;
}

/**
 * Uso interno da pipeline: constrói Runtime a partir de um spec em memória
 * (durante o build, o spec ainda não está persistido). NUNCA use em
 * consumidores de CRUD/automação — use `loadBusinessRuntime`.
 */
export function buildRuntimeFromSpecInMemory(
  projectId: string,
  spec: SpecShape,
): LoadedBusinessRuntime {
  return buildFromSpec(projectId || "in-memory", spec);
}

export function invalidateBusinessRuntimeCache(projectId?: string) {
  if (projectId) CACHE.delete(projectId);
  else CACHE.clear();
}
