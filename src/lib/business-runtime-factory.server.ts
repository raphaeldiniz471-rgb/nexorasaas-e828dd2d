/**
 * NEXORA — BUSINESS RUNTIME FACTORY (Bloco 6 · B1 fechado).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  createBusinessRuntime,
  type BusinessRuntime,
} from "./business-runtime-engine.server";
import type {
  BusinessRuleExecutionOutput,
  ExecutableRule,
  RuntimeSideEffect,
} from "./business-rule-execution-engine.server";
import type { ProjectedBusinessRulesOutput } from "./executable-rule-projections.server";
import type { AutomationDef } from "./business-logic/engine";
import {
  getRuntimeCacheVersion,
  incrementRuntimeCacheVersion,
} from "./business-runtime-cache-version.server";
import {
  getSystemSpecVersion,
  getRuntimeSpecVersion,
  setRuntimeSpecVersion,
  isRuntimeConsistent,
  incrementSystemSpecVersion,
} from "./system-spec-version-registry.server";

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

type EntityDefRow = {
  entity_key: string;
  module?: string | null;
  automations: AutomationDef[] | null;
};

type CacheEntry = {
  loaded: LoadedBusinessRuntime;
  specSignature: string;
  defsSignature: string;
  specVersion: number;
  cacheVersion: number;
};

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

function validateSpecOrThrow(
  spec: SpecShape | null,
  legacyAuthorized: boolean,
): { mode: RuntimeSource; legacy: boolean } {
  if (!spec) throw new BusinessRuntimeFactoryError("SPEC_MISSING", "spec ausente no projeto");

  const source = spec.businessRulesSource;
  const exec = spec.executableRules;
  const projection = spec.businessRules;

  if (!legacyAuthorized || source === "executable_rules") {
    if (!exec) {
      throw new BusinessRuntimeFactoryError("EXECUTABLE_RULES_MISSING", "projeto moderno sem spec.executableRules");
    }
    if (!Array.isArray(exec.rules) || exec.rules.length === 0) {
      throw new BusinessRuntimeFactoryError("EXECUTABLE_RULES_EMPTY", "spec.executableRules.rules vazio");
    }
    if (!exec.signature) {
      throw new BusinessRuntimeFactoryError("SIGNATURE_MISMATCH", "executionSignature ausente");
    }
    if (!projection || !projection.__executionSignature) {
      throw new BusinessRuntimeFactoryError("PROJECTION_MISSING", "spec.businessRules (projeção) ausente ou sem projectionSignature");
    }
    if (projection.__executionSignature !== exec.signature) {
      throw new BusinessRuntimeFactoryError("SIGNATURE_MISMATCH", `projectionSignature != executionSignature (${projection.__executionSignature} != ${exec.signature})`);
    }
    if (source !== "executable_rules") {
      throw new BusinessRuntimeFactoryError("SOURCE_INVALID", `businessRulesSource=${source ?? "unset"} — esperado "executable_rules"`);
    }
    return { mode: "executable_rules", legacy: false };
  }

  if (source !== "legacy" || spec.__legacy !== true) {
    throw new BusinessRuntimeFactoryError("LEGACY_NOT_AUTHORIZED", "modo legacy exige businessRulesSource='legacy' e spec.__legacy=true");
  }
  return { mode: "legacy", legacy: true };
}

function synthesizeEntityLifecycleRules(defs: EntityDefRow[]): ExecutableRule[] {
  const rules: ExecutableRule[] = [];
  for (const d of defs) {
    const entityKey = d.entity_key;
    const module = d.module ?? entityKey;
    const automations = (d.automations ?? []) as AutomationDef[];
    for (const auto of automations) {
      const evt = auto.on === "create" ? "EntityCreated" : auto.on === "update" ? "EntityUpdated" : "EntityDeleted";
      const sideEffects: RuntimeSideEffect[] = [];
      auto.effects.forEach((eff, i) => {
        const id = `sfx_${entityKey}_${auto.on}_${eff.kind}_${i}`;
        if (eff.kind === "record_finance") {
          sideEffects.push({ id, kind: "record_finance", entityKey, direction: eff.direction, amountField: eff.amountField, descField: eff.descField, status: eff.status });
        } else if (eff.kind === "adjust_stock") {
          sideEffects.push({ id, kind: "adjust_stock", entityKey, targetEntity: eff.entity, delta: eff.delta, sourceField: eff.sourceField, qtyField: eff.qtyField });
        } else if (eff.kind === "refresh_kpi") {
          sideEffects.push({ id, kind: "refresh_kpi", entityKey, kpi: eff.kpi });
        } else if (eff.kind === "generate_image") {
          sideEffects.push({ id, kind: "generate_image", entityKey, targetField: eff.targetField });
        } else if (eff.kind === "append_history") {
          sideEffects.push({ id, kind: "append_history", entityKey, targetEntity: eff.entity, refField: eff.refField });
        }
      });
      if (!sideEffects.length) continue;
      const ruleId = `br_entauto_${entityKey}_${auto.on}`;
      rules.push({
        id: ruleId,
        executionId: `exec_entauto_${entityKey}_${auto.on}`,
        kind: "automation",
        event: evt,
        condition: `entity==${entityKey}`,
        action: { kind: "run_automation", label: `${entityKey}.${auto.on}` },
        result: `run(${entityKey}.${auto.on})`,
        rollback: null,
        effects: [],
        sideEffects,
        origin: "entity_automation",
        justification: `Automação materializada de saas_entity_defs.${entityKey}.${auto.on}`,
        sourceModule: entityKey,
        sourceFeature: module,
        sourceBusinessRule: `entity_automation:${entityKey}:${auto.on}`,
        sourceEvent: evt,
      });
    }
  }
  return rules;
}

function synthesizePlatformLifecycleRules(): ExecutableRule[] {
  const mk = (
    event: string,
    op: "sync_entity_defs" | "snapshot_kpis" | "set_record_field",
    target?: string,
    field?: string,
  ): ExecutableRule => ({
    id: `br_platform_${op}`,
    executionId: `exec_platform_${op}`,
    kind: "automation",
    event,
    condition: `moduleId==platform:${op === "snapshot_kpis" ? "kpis" : op === "sync_entity_defs" ? "entity_defs" : "image_gen"}`,
    action: { kind: "allow" },
    result: `authorize(${op})`,
    rollback: null,
    effects: [],
    sideEffects: [
      {
        id: `sfx_platform_${op}`,
        kind: "platform_op",
        entityKey: `platform:${op}`,
        op,
        target,
        field,
      },
    ],
    origin: "platform_synth",
    justification: `Autorização de plataforma para ${op} (executor puro).`,
    sourceModule: `platform:${op}`,
    sourceFeature: "platform",
    sourceBusinessRule: `platform:${op}`,
    sourceEvent: event,
  });
  return [
    mk("EntityDefsSyncRequested", "sync_entity_defs", "saas_entity_defs"),
    mk("KpisRecomputeRequested", "snapshot_kpis", "saas_kpi_snapshots"),
    mk("RecordImageGenerated", "set_record_field", "saas_records", "imagem"),
  ];
}

function defsSignatureOf(defs: EntityDefRow[]): string {
  if (!defs.length) return "defs:0";
  const key = defs
    .map((d) => `${d.entity_key}:${(d.automations ?? []).length}`)
    .sort()
    .join("|");
  let h = 7;
  for (let i = 0; i < key.length; i++) h = ((h * 31) + key.charCodeAt(i)) >>> 0;
  return `defs:${defs.length}:${h.toString(16)}`;
}

function buildLoaded(
  projectId: string,
  spec: SpecShape,
  mode: RuntimeSource,
  legacy: boolean,
  entityRules: ExecutableRule[],
): LoadedBusinessRuntime {
  const platformRules = synthesizePlatformLifecycleRules();
  const synth = [...entityRules, ...platformRules];
  const mergedExec: BusinessRuleExecutionOutput | null = spec.executableRules
    ? { ...spec.executableRules, rules: [...spec.executableRules.rules, ...synth] }
    : synth.length
      ? {
          rules: synth,
          byModule: synth.reduce<Record<string, number>>((acc, r) => {
            acc[r.sourceModule] = (acc[r.sourceModule] ?? 0) + 1;
            return acc;
          }, {}),
          coverage: {
            total: synth.length,
            transitions: 0,
            validations: 0,
            policies: 0,
            events: 0,
            automations: synth.length,
            permissions: 0,
            withRollback: 0,
          },
          signature: `runtime:legacy_synth_${synth.length}`,
        }
      : null;

  const runtime = createBusinessRuntime({
    executableRules: mergedExec,
    businessRules: spec.businessRules ?? null,
    __legacy: legacy,
  });
  return {
    runtime,
    projectId,
    runtimeId: `${projectId}:${runtime.signature}`,
    ruleCount: spec.executableRules?.rules.length ?? runtime.ruleCount,
    executionSignature: spec.executableRules?.signature ?? runtime.signature,
    projectionSignature: spec.businessRules?.__executionSignature ?? runtime.signature,
    runtimeSource: mode,
    loadedFrom: "spec",
    createdAt: nowIso(),
  };
}

async function loadEntityDefs(
  supabase: SupabaseClient,
  projectId: string,
): Promise<EntityDefRow[]> {
  const { data, error } = await supabase
    .from("saas_entity_defs")
    .select("entity_key, module, automations")
    .eq("project_id", projectId);
  if (error) return [];
  return ((data ?? []) as unknown) as EntityDefRow[];
}

export async function loadBusinessRuntime(input: {
  projectId: string;
  supabase: SupabaseClient;
  bootstrap?: boolean;
}): Promise<LoadedBusinessRuntime> {
  const { projectId, supabase } = input;
  if (!projectId) throw new Error("business_runtime_factory: projectId required");

  const cached = CACHE.get(projectId);
  const nowMs = Date.now();
  const currentVersion = await getRuntimeCacheVersion(projectId);
  const currentSpecVersion = await getSystemSpecVersion(projectId);

  if (
    cached &&
    cached.cacheVersion === currentVersion &&
    cached.specVersion === currentSpecVersion &&
    nowMs - Date.parse(cached.loaded.createdAt) < TTL_MS
  ) {
    return { ...cached.loaded, loadedFrom: "cache" };
  }

  if (cached && (cached.cacheVersion !== currentVersion || cached.specVersion !== currentSpecVersion)) {
    CACHE.delete(projectId);
  }

  try {
    const { data, error } = await supabase
      .from("ai_builder_projects")
      .select("spec, legacy_runtime")
      .eq("id", projectId)
      .maybeSingle();
    if (error) throw new Error(`business_runtime_factory: ${error.message}`);
    if (!data) throw new BusinessRuntimeFactoryError("PROJECT_NOT_FOUND", projectId);

    const spec = (data.spec as SpecShape | null) ?? null;
    const legacyAuthorized = (data as { legacy_runtime?: boolean }).legacy_runtime === true;

    const { mode, legacy } = validateSpecOrThrow(spec, legacyAuthorized);
    const defs = await loadEntityDefs(supabase, projectId);
    const entityRules = synthesizeEntityLifecycleRules(defs);
    const sig = signatureOf(spec!);
    const defsSig = defsSignatureOf(defs);

    if (
      cached &&
      cached.specSignature === sig &&
      cached.defsSignature === defsSig &&
      cached.cacheVersion === currentVersion &&
      cached.specVersion === currentSpecVersion
    ) {
      cached.loaded.createdAt = nowIso();
      await setRuntimeSpecVersion(projectId, currentSpecVersion);
      return { ...cached.loaded, loadedFrom: "cache" };
    }

    const loaded = buildLoaded(projectId, spec!, mode, legacy, entityRules);
    CACHE.set(projectId, {
      loaded,
      specSignature: sig,
      defsSignature: defsSig,
      specVersion: currentSpecVersion,
      cacheVersion: currentSpecVersion, // sincroniza versão persistente no cache
    });
    await setRuntimeSpecVersion(projectId, currentSpecVersion);
    return loaded;

  } catch (e) {
    if (
      input.bootstrap &&
      e instanceof BusinessRuntimeFactoryError &&
      (["SPEC_MISSING", "EXECUTABLE_RULES_MISSING", "EXECUTABLE_RULES_EMPTY", "PROJECTION_MISSING", "SIGNATURE_MISMATCH", "SOURCE_INVALID", "LEGACY_NOT_AUTHORIZED"] as ReadonlyArray<string>).includes(e.code)
    ) {
      const runtime = createBusinessRuntime({ __legacy: true });
      return {
        runtime,
        projectId,
        runtimeId: `${projectId}:bootstrap`,
        ruleCount: 0,
        executionSignature: runtime.signature,
        projectionSignature: runtime.signature,
        runtimeSource: "legacy",
        loadedFrom: "spec",
        createdAt: nowIso(),
      };
    }
    throw e;
  }
}

export function buildRuntimeFromSpecInMemory(
  projectId: string,
  spec: SpecShape,
  opts: { legacyAuthorized?: boolean } = {},
): LoadedBusinessRuntime {
  const { mode, legacy } = validateSpecOrThrow(spec, opts.legacyAuthorized === true);
  return buildLoaded(projectId || "in-memory", spec, mode, legacy, []);
}

/**
 * Invalida o runtime via CONTRATO OFICIAL: limpa cache, incrementa a versão
 * persistente e re-sincroniza o runtime para a versão mais recente válida
 * (ordem: invalidate → rebuild → audit). Idempotente e monotônico.
 */
export async function invalidateBusinessRuntimeCache(projectId: string, tenantId: string): Promise<void> {
  CACHE.delete(projectId);
  const { invalidateBusinessRuntime } = await import("./runtime-invalidation-contract.server");
  await invalidateBusinessRuntime({ projectId, tenantId, reason: "SYSTEM_SPEC_CHANGED", resync: true });
}


/** Remove somente o snapshot local; o versionamento persistente é controlado pela orquestração atômica. */
export function clearBusinessRuntimeMemoryCache(projectId: string): void {
  CACHE.delete(projectId);
}
