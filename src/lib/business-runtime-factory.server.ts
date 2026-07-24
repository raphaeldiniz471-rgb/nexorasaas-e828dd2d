/**
 * NEXORA — BUSINESS RUNTIME FACTORY (Bloco 6 · B1 fechado).
 *
 * Fábrica única, autoritativa e cacheada de `BusinessRuntime`.
 *
 * REGRAS DE OURO (B1):
 *  - Projeto MODERNO: exige `spec.executableRules` com `rules.length > 0`,
 *    `executionSignature`, `projectionSignature` e
 *    `businessRulesSource === "executable_rules"`. Se qualquer condição
 *    falhar, LANÇA `EmptyRuntimeForbidden` — nunca cria Runtime vazio.
 *  - Projeto LEGACY: só permitido quando o projeto está EXPLICITAMENTE
 *    marcado (`ai_builder_projects.legacy_runtime = true`) OU o spec
 *    declara `businessRulesSource === "legacy"` + `__legacy === true`.
 *    Somente nesse caso a construção sem executableRules é liberada, com
 *    `__legacy` propagado para o engine.
 *  - `spec ?? {}` NUNCA é usado como fallback.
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
  businessRulesSource?: RuntimeSource;
  __legacy?: boolean;
};

type CacheEntry = { loaded: LoadedBusinessRuntime; specSignature: string };

const CACHE = new Map<string, CacheEntry>();
const TTL_MS = 60_000;

export class BusinessRuntimeFactoryError extends Error {
  readonly code:
    | "PROJECT_NOT_FOUND"
    | "SPEC_MISSING"
    | "EXECUTABLE_RULES_MISSING"
    | "EXECUTABLE_RULES_EMPTY"
    | "PROJECTION_MISSING"
    | "SIGNATURE_MISMATCH"
    | "SOURCE_INVALID"
    | "LEGACY_NOT_AUTHORIZED";
  constructor(code: BusinessRuntimeFactoryError["code"], msg: string) {
    super(`BUSINESS_RUNTIME_FACTORY_ERROR:${code}: ${msg}`);
    this.code = code;
  }
}

function nowIso() {
  return new Date().toISOString();
}

function signatureOf(spec: SpecShape): string {
  return (
    spec.executableRules?.signature ??
    spec.businessRules?.__executionSignature ??
    (spec.__legacy ? "legacy" : "empty")
  );
}

/**
 * Validação estrutural do spec. Retorna modo autorizado ou lança.
 * `legacyAuthorized` deve vir do projeto (coluna explícita) — nunca inferido.
 */
function validateSpecOrThrow(
  spec: SpecShape | null,
  legacyAuthorized: boolean,
): { mode: RuntimeSource; legacy: boolean } {
  if (!spec) throw new BusinessRuntimeFactoryError("SPEC_MISSING", "spec ausente no projeto");

  const source = spec.businessRulesSource;
  const exec = spec.executableRules;
  const projection = spec.businessRules;

  // Caminho MODERNO (obrigatório sempre que não for legacy).
  if (!legacyAuthorized || source === "executable_rules") {
    if (!exec) {
      throw new BusinessRuntimeFactoryError(
        "EXECUTABLE_RULES_MISSING",
        "projeto moderno sem spec.executableRules",
      );
    }
    if (!Array.isArray(exec.rules) || exec.rules.length === 0) {
      throw new BusinessRuntimeFactoryError(
        "EXECUTABLE_RULES_EMPTY",
        "spec.executableRules.rules vazio",
      );
    }
    if (!exec.signature) {
      throw new BusinessRuntimeFactoryError("SIGNATURE_MISMATCH", "executionSignature ausente");
    }
    if (!projection || !projection.__executionSignature) {
      throw new BusinessRuntimeFactoryError(
        "PROJECTION_MISSING",
        "spec.businessRules (projeção) ausente ou sem projectionSignature",
      );
    }
    if (projection.__executionSignature !== exec.signature) {
      throw new BusinessRuntimeFactoryError(
        "SIGNATURE_MISMATCH",
        `projectionSignature != executionSignature (${projection.__executionSignature} != ${exec.signature})`,
      );
    }
    if (source !== "executable_rules") {
      throw new BusinessRuntimeFactoryError(
        "SOURCE_INVALID",
        `businessRulesSource=${source ?? "unset"} — esperado "executable_rules"`,
      );
    }
    return { mode: "executable_rules", legacy: false };
  }

  // Caminho LEGACY: exige autorização explícita do projeto + marca no spec.
  if (source !== "legacy" || spec.__legacy !== true) {
    throw new BusinessRuntimeFactoryError(
      "LEGACY_NOT_AUTHORIZED",
      "modo legacy exige businessRulesSource='legacy' e spec.__legacy=true",
    );
  }
  return { mode: "legacy", legacy: true };
}

function buildLoaded(
  projectId: string,
  spec: SpecShape,
  mode: RuntimeSource,
  legacy: boolean,
): LoadedBusinessRuntime {
  const runtime = createBusinessRuntime({
    executableRules: spec.executableRules ?? null,
    businessRules: spec.businessRules ?? null,
    __legacy: legacy,
  });
  return {
    runtime,
    projectId,
    runtimeId: `${projectId}:${runtime.signature}`,
    ruleCount: runtime.ruleCount,
    executionSignature: spec.executableRules?.signature ?? runtime.signature,
    projectionSignature:
      spec.businessRules?.__executionSignature ?? runtime.signature,
    runtimeSource: mode,
    loadedFrom: "spec",
    createdAt: nowIso(),
  };
}

/**
 * Carrega o Runtime autoritativo para um projeto.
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
    .select("spec, legacy_runtime")
    .eq("id", projectId)
    .maybeSingle();
  if (error) throw new Error(`business_runtime_factory: ${error.message}`);
  if (!data) throw new BusinessRuntimeFactoryError("PROJECT_NOT_FOUND", projectId);

  const spec = (data.spec as SpecShape | null) ?? null;
  const legacyAuthorized =
    (data as { legacy_runtime?: boolean }).legacy_runtime === true;

  const { mode, legacy } = validateSpecOrThrow(spec, legacyAuthorized);
  const sig = signatureOf(spec!);

  if (cached && cached.specSignature === sig) {
    cached.loaded.createdAt = nowIso();
    return { ...cached.loaded, loadedFrom: "cache" };
  }

  const loaded = buildLoaded(projectId, spec!, mode, legacy);
  CACHE.set(projectId, { loaded, specSignature: sig });
  return loaded;
}

/**
 * Uso interno da pipeline: constrói Runtime a partir de um spec em memória.
 * Mesmas validações da `loadBusinessRuntime`. Requer `legacyAuthorized`
 * explícito quando o spec for legacy.
 */
export function buildRuntimeFromSpecInMemory(
  projectId: string,
  spec: SpecShape,
  opts: { legacyAuthorized?: boolean } = {},
): LoadedBusinessRuntime {
  const { mode, legacy } = validateSpecOrThrow(spec, opts.legacyAuthorized === true);
  return buildLoaded(projectId || "in-memory", spec, mode, legacy);
}

export function invalidateBusinessRuntimeCache(projectId?: string) {
  if (projectId) CACHE.delete(projectId);
  else CACHE.clear();
}
