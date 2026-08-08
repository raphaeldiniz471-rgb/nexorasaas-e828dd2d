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
// TTL apenas como GC de memória. NUNCA como autoridade de consistência —
// consistência é garantida por specSignature + defsSignature + cacheVersion.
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

/**
 * Sintetiza ExecutableRule[] a partir das automações persistidas em
 * `saas_entity_defs`. Esta é a projeção materializada de regras de
 * ciclo-de-vida de entidades (create/update/delete). O banco é apenas
 * fonte de persistência — as regras vivem no Runtime.
 */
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

/**
 * B6.2 — Regras de plataforma sintetizadas. Cada operação de infraestrutura
 * (sync entity_defs, snapshot de KPIs, geração de imagem) recebe uma
 * ExecutableRule declarando o side-effect `platform_op` autorizado. O
 * Adapter é EXECUTOR PURO: não age sem a declaração do Runtime.
 */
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
  // Mescla ExecutableRule[] originais + rules sintetizadas (entity_defs + platform).
  // Preserva a `signature` original (projection check permanece válido).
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
    // ruleCount = regras declaradas pelo projeto (fonte de verdade do
    // manifesto). Regras sintetizadas (platform/entity lifecycle) são
    // infraestrutura e não inflam a contagem autoritativa.
    ruleCount: spec.executableRules?.rules.length ?? runtime.ruleCount,

    executionSignature: spec.executableRules?.signature ?? runtime.signature,
    projectionSignature:
      spec.businessRules?.__executionSignature ?? runtime.signature,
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

/**
 * Carrega o Runtime autoritativo para um projeto — inclui projeção de
 * `saas_entity_defs.automations` como ExecutableRule[] adicionais.
 */
export async function loadBusinessRuntime(input: {
  projectId: string;
  supabase: SupabaseClient;
  /**
   * Bootstrap: para operações de plataforma (sync de entity_defs,
   * recomputo de KPIs, geração de imagem de registro) que precisam do
   * Runtime como porta de entrada mas podem rodar antes das
   * ExecutableRule[] existirem. Nunca use para CRUD de negócio.
   */
  bootstrap?: boolean;
}): Promise<LoadedBusinessRuntime> {
  const { projectId, supabase } = input;
  if (!projectId) throw new Error("business_runtime_factory: projectId required");

  const cached = CACHE.get(projectId);
  const nowMs = Date.now();
  const currentVersion = getRuntimeCacheVersion(projectId);
  const currentSpecVersion = getSystemSpecVersion(projectId);

  // Fast-path: só devolve cache quando (a) TTL vivo, (b) cacheVersion bate
  // com o registry, (c) a versão da spec é consistente.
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
    const legacyAuthorized =
      (data as { legacy_runtime?: boolean }).legacy_runtime === true;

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
      setRuntimeSpecVersion(projectId, currentSpecVersion);
      return { ...cached.loaded, loadedFrom: "cache" };
    }

    const loaded = buildLoaded(projectId, spec!, mode, legacy, entityRules);
    CACHE.set(projectId, {
      loaded,
      specSignature: sig,
      defsSignature: defsSig,
      specVersion: currentSpecVersion,
      cacheVersion: currentVersion,
    });
    setRuntimeSpecVersion(projectId, currentSpecVersion);
    return loaded;

  } catch (e) {
    if (
      input.bootstrap &&
      e instanceof BusinessRuntimeFactoryError &&
      (["SPEC_MISSING", "EXECUTABLE_RULES_MISSING", "EXECUTABLE_RULES_EMPTY", "PROJECTION_MISSING", "SIGNATURE_MISMATCH", "SOURCE_INVALID", "LEGACY_NOT_AUTHORIZED"] as ReadonlyArray<string>).includes(e.code)
    ) {
      // Bootstrap runtime: __legacy: true internamente (autorizado pela
      // própria Factory). Retorna decisões `noop` — a porta de entrada
      // Runtime existe, mas nenhuma regra aplica.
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

/**
 * Uso interno da pipeline: constrói Runtime a partir de um spec em memória.
 * Mesmas validações da `loadBusinessRuntime`. Requer `legacyAuthorized`
 * explícito quando o spec for legacy. Entity automations NÃO são
 * injetadas aqui (pipeline não executa ciclo de vida).
 */
export function buildRuntimeFromSpecInMemory(
  projectId: string,
  spec: SpecShape,
  opts: { legacyAuthorized?: boolean } = {},
): LoadedBusinessRuntime {
  const { mode, legacy } = validateSpecOrThrow(spec, opts.legacyAuthorized === true);
  return buildLoaded(projectId || "in-memory", spec, mode, legacy, []);
}

export function invalidateBusinessRuntimeCache(projectId?: string | null): void {
  const key = projectId ?? null;
  if (key) CACHE.delete(key);
  else CACHE.clear();
  
  // B7.2 — Bump monotônico do registry de versão.
  incrementRuntimeCacheVersion(key);
  
  // B6.1 — Sincroniza a autoridade de invalidação com o registry global de specs.
  // Isso garante que o Quality Gate detecte que o runtime foi invalidado.
  incrementSystemSpecVersion(key);
}

