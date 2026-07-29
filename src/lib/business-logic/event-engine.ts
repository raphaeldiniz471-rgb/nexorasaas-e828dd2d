/**
 * Nexora — Runtime Entity Lifecycle Adapter (Bloco B2 · autoridade absoluta).
 *
 * ⚠️ EXECUTOR PURO. O Adapter NÃO decide comportamento, NÃO lê regras do
 * banco, NÃO cria automações, NÃO cria eventos, NÃO cria mudanças de
 * estado, NÃO cria rollback e NÃO complementa RuntimeDecision.
 *
 * Fluxo obrigatório:
 *   Runtime.emit(event) → RuntimeDecision (autoridade única)
 *   → Adapter materializa exclusivamente `decision.sideEffects`
 *   → persiste `saas_events` com trace + rastreabilidade completa.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  BusinessRuntime,
  RuntimeTrace,
  RuntimeSideEffectExecution,
} from "../business-runtime-engine.server";
import {
  executeRuntimeDecision,
  buildCompensation,
  type MaterializeResult,
  type RollbackReport,
  type RuntimeCompensation,
} from "../business-runtime-rollback-engine.server";

export type EntityLifecycleEvent =
  | "EntityCreated"
  | "EntityUpdated"
  | "EntityDeleted";

const EVENT_ALIASES: Record<string, { canonical: EntityLifecycleEvent; op: "create" | "update" | "delete" }> = {
  entitycreated: { canonical: "EntityCreated", op: "create" },
  entityupdated: { canonical: "EntityUpdated", op: "update" },
  entitydeleted: { canonical: "EntityDeleted", op: "delete" },
  paymentcreated: { canonical: "EntityCreated", op: "create" },
  ordercreated: { canonical: "EntityCreated", op: "create" },
  appointmentcreated: { canonical: "EntityCreated", op: "create" },
  studentcreated: { canonical: "EntityCreated", op: "create" },
  productcreated: { canonical: "EntityCreated", op: "create" },
  invoicecreated: { canonical: "EntityCreated", op: "create" },
};

function normalizeEvent(name: string): { canonical: EntityLifecycleEvent; op: "create" | "update" | "delete" } {
  const k = name.toLowerCase().replace(/[^a-z]/g, "");
  return EVENT_ALIASES[k] ?? { canonical: "EntityUpdated", op: "update" };
}

/** C1.3 — identidade do ator que dispara a execução. */
export type RuntimeActor = {
  actorId: string;
  actorType: "saas_user" | "nexora_user" | "system";
  permissions?: Record<string, { read?: boolean; write?: boolean; delete?: boolean }> | string[];
};

export type EntityLifecycleInput = {
  supabase: SupabaseClient;
  projectId: string;
  /** C1.2 — identidade obrigatória do tenant (organizations.id). */
  tenantId: string;
  ownerId: string;
  /** C1.3 — obrigatório: nenhuma execução ocorre sem identidade do ator. */
  actor: RuntimeActor;
  entityKey: string;
  event: string;
  recordId?: string | null;
  data: Record<string, unknown>;
  previousData?: Record<string, unknown> | null;
};

export type EntityLifecycleEffectRecord = {
  ruleId: string;
  executionId: string;
  sourceExecutableRule: string;
  justification: string;
  kind: RuntimeSideEffectExecution["kind"];
  detail: Record<string, unknown>;
};

export type EntityLifecycleResult = {
  event: EntityLifecycleEvent;
  effects: EntityLifecycleEffectRecord[];
  kpisToRefresh: string[];
  trace: RuntimeTrace[];
  executionSignature: string;
  runtimeEffect: "allow" | "deny" | "noop";
};

/**
 * Único ponto de entrada permitido para materializar side-effects
 * declarados pelo Runtime. Toda invocação é mediada pelo Business
 * Runtime Engine (autoridade única de comportamento) e canalizada pelo
 * Rollback & Compensation Engine (B6.3) — falhas parciais são revertidas
 * automaticamente via cadeia LIFO de compensações.
 */
export async function runtimeExecuteEntityLifecycle(
  runtime: BusinessRuntime,
  input: EntityLifecycleInput,
): Promise<EntityLifecycleResult & { rollback: RollbackReport }> {
  const { supabase, projectId, tenantId, ownerId, actor, entityKey, recordId, data, previousData } = input;
  const { canonical, op } = normalizeEvent(input.event);

  // Estado atual (autoridade única para `previousValue` de RuntimeStateChange).
  let previousStatus: string | undefined;
  if (recordId) {
    const { data: cur } = await supabase
      .from("saas_records")
      .select("status")
      .eq("id", recordId)
      .eq("tenant_id", tenantId)
      .maybeSingle();
    previousStatus = (cur as { status?: string } | null)?.status ?? undefined;
  }

  // 1) Runtime é a ÚNICA autoridade.
  const decision = runtime.emit(canonical, {
    tenantId,
    organizationId: tenantId,
    actorId: actor.actorId,
    actorType: actor.actorType,
    permissions: actor.permissions,
    projectId,
    userId: ownerId,
    moduleId: entityKey,
    entity: entityKey,
    state: previousStatus,
    payload: { op, recordId, data, previousData, previousStatus },
  });

  if (decision.effect === "deny") {
    return {
      event: canonical,
      effects: [],
      kpisToRefresh: [],
      trace: decision.trace,
      executionSignature: runtime.signature,
      runtimeEffect: "deny",
      rollback: {
        ok: true,
        materializedEffectIds: [],
        materializedStateChangeIds: [],
        compensationsExecuted: [],
        compensationsFailed: [],
        timestamp: new Date().toISOString(),
      },
    };
  }

  const effects: EntityLifecycleEffectRecord[] = [];
  const kpisToRefresh = new Set<string>();
  const sideSource: Record<string, unknown> =
    (op === "delete" ? (previousData ?? data) : data) ?? {};

  const record = (eff: RuntimeSideEffectExecution, detail: Record<string, unknown>) => {
    effects.push({
      ruleId: eff.ruleId,
      executionId: eff.executionId,
      sourceExecutableRule: eff.ruleId,
      justification: eff.justification,
      kind: eff.kind,
      detail,
    });
  };

  const runtimeMeta = (eff: RuntimeSideEffectExecution) => ({
    sideEffectId: eff.sideEffectId,
    ruleId: eff.ruleId,
    executionId: eff.executionId,
    sourceExecutableRule: eff.ruleId,
    justification: eff.justification,
    projectionSignature: eff.projectionSignature,
    adapter: eff.adapter,
  });

  // 2) Materializa via Rollback Engine — cada side-effect devolve compensação.
  const rollback = await executeRuntimeDecision({
    decision,
    materializeSideEffect: async (eff): Promise<MaterializeResult> => {
      if (eff.kind === "refresh_kpi") {
        kpisToRefresh.add(eff.kpi);
        record(eff, { kpi: eff.kpi });
        return { applied: true, compensation: null };
      }

      if (eff.kind === "record_finance") {
        const amount = Number(sideSource?.[eff.amountField] ?? 0);
        if (!(amount > 0)) return { applied: false, compensation: null };
        const insertRow = {
          project_id: projectId,
          tenant_id: tenantId,
          organization_id: tenantId,
          owner_id: ownerId,
          entity_key: "movimento_financeiro",
          status: "confirmed",
          data: {
            direcao: eff.direction,
            valor: op === "delete" ? -amount : amount,
            descricao: String(sideSource?.[eff.descField ?? "nome"] ?? entityKey),
            origem_entidade: entityKey,
            origem_id: recordId,
            origem_evento: canonical,
            __runtime: runtimeMeta(eff),
          },
          search_text: `financeiro ${entityKey} ${amount}`,
        };
        const { data: inserted, error } = await supabase
          .from("saas_records")
          .insert(insertRow as never)
          .select("id")
          .single();
        if (error) throw new Error(error.message);
        const insertedId = (inserted as { id?: string } | null)?.id;
        record(eff, { amount, direction: eff.direction, op, insertedId });
        const comp: RuntimeCompensation | null = insertedId
          ? buildCompensation({
              originalEffectId: eff.sideEffectId,
              ruleId: eff.ruleId,
              executionId: eff.executionId,
              justification: `revert record_finance insert ${insertedId}`,
              rollbackAction: "delete_inserted_row",
              rollbackPayload: { table: "saas_records", id: insertedId },
              scope: "side_effect",
              execute: async () => {
                const { error: e2 } = await supabase
                  .from("saas_records")
                  .delete()
                  .eq("id", insertedId);
                if (e2) throw new Error(e2.message);
              },
            })
          : null;
        return { applied: true, compensation: comp };
      }

      if (eff.kind === "adjust_stock") {
        const itens = (sideSource?.[eff.sourceField] ?? []) as Array<{
          ref?: string;
          qty?: number;
        }>;
        const reverts: Array<{ id: string; prev: number }> = [];
        for (const it of Array.isArray(itens) ? itens : []) {
          if (!it.ref) continue;
          const { data: target } = await supabase
            .from("saas_records")
            .select("id, data")
            .eq("project_id", projectId)
            .eq("tenant_id", tenantId)
            .eq("entity_key", eff.targetEntity)
            .eq("id", it.ref)
            .maybeSingle();
          if (!target) continue;
          const current = Number((target.data as Record<string, unknown>)?.estoque ?? 0);
          const q = Number(it.qty ?? 1);
          const next = eff.delta === "decrement" ? current - q : current + q;
          const { error: e3 } = await supabase
            .from("saas_records")
            .update({ data: { ...(target.data as object), estoque: next } as never })
            .eq("id", target.id);
          if (e3) throw new Error(e3.message);
          reverts.push({ id: target.id as string, prev: current });
        }
        record(eff, { entity: eff.targetEntity, delta: eff.delta, count: reverts.length });
        const comp = reverts.length
          ? buildCompensation({
              originalEffectId: eff.sideEffectId,
              ruleId: eff.ruleId,
              executionId: eff.executionId,
              justification: `revert adjust_stock ${reverts.length}`,
              rollbackAction: "revert_stock",
              rollbackPayload: { reverts },
              scope: "side_effect",
              execute: async () => {
                for (const r of reverts) {
                  const { data: cur } = await supabase
                    .from("saas_records")
                    .select("data")
                    .eq("id", r.id)
                    .maybeSingle();
                  if (!cur) continue;
                  await supabase
                    .from("saas_records")
                    .update({
                      data: { ...(cur.data as object), estoque: r.prev } as never,
                    })
                    .eq("id", r.id);
                }
              },
            })
          : null;
        return { applied: true, compensation: comp };
      }

      if (eff.kind === "append_history") {
        record(eff, { entity: eff.targetEntity, refField: eff.refField });
        return { applied: true, compensation: null };
      }

      if (eff.kind === "generate_image") {
        record(eff, { targetField: eff.targetField });
        return { applied: true, compensation: null };
      }

      // notify / webhook / queue / platform_op: apenas registram intent.
      record(eff, { intent: eff.kind });
      return { applied: true, compensation: null };
    },
    materializeStateChange: async (ch) => {
      const targetId = ch.recordId ?? recordId ?? null;
      if (!targetId || ch.field !== "status") return null;
      // Captura valor atual real antes de mudar (compensação precisa).
      const { data: cur } = await supabase
        .from("saas_records")
        .select("status")
        .eq("id", targetId)
        .eq("tenant_id", tenantId)
        .maybeSingle();
      const prev = (cur as { status?: string } | null)?.status ?? ch.previousValue ?? null;
      const { error } = await supabase
        .from("saas_records")
        .update({ status: ch.nextValue } as never)
        .eq("id", targetId)
        .eq("tenant_id", tenantId)
        .eq("project_id", projectId);
      if (error) throw new Error(error.message);
      return buildCompensation({
        originalEffectId: `${ch.ruleId}:${targetId}:${ch.field}`,
        ruleId: ch.ruleId,
        executionId: ch.executionId,
        justification: `revert state ${ch.nextValue}→${prev ?? "null"}`,
        rollbackAction: "revert_state",
        rollbackPayload: { table: "saas_records", id: targetId, field: ch.field, prev },
        scope: "state_change",
        execute: async () => {
          const { error: e2 } = await supabase
            .from("saas_records")
            .update({ status: prev } as never)
            .eq("id", targetId)
            .eq("tenant_id", tenantId)
            .eq("project_id", projectId);
          if (e2) throw new Error(e2.message);
        },
      });
    },
  });

  // 3) Persiste trilha COMPLETA de execução (B5) + rollback report (B6.3).
  await supabase.from("saas_events").insert({
    project_id: projectId,
    tenant_id: tenantId,
    organization_id: tenantId,
    owner_id: ownerId,
    source_entity: entityKey,
    source_record_id: recordId ?? null,
    event_type: canonical,
    payload: {
      ...(data as object),
      __runtime: {
        actor: { id: decision.identity.actorId, type: decision.identity.actorType },
        tenant: { id: decision.identity.tenantId, organizationId: decision.identity.organizationId },
        identity: decision.identity,
        runtimeId: decision.runtimeId,
        runtimeSignature: decision.runtimeSignature,
        signature: runtime.signature,
        timestamp: decision.timestamp,
        effect: decision.effect,
        trace: decision.trace,
        stateChanges: decision.stateChanges,
        sideEffects: decision.sideEffects,
        emittedEvents: decision.emittedEvents,
        automationRuns: decision.automationRuns,
        validations: decision.validations,
        permissions: decision.permissions,
        compensationChain: decision.compensationChain,
        rollback,
      },
    } as never,
    effects: effects as never,
  } as never);

  // Se o rollback não foi bem-sucedido, propaga a falha — nenhuma execução
  // parcial silenciosa (mesmo com compensações aplicadas, o consumidor
  // precisa saber que a operação lógica falhou).
  if (!rollback.ok) {
    throw new Error(
      `RUNTIME_EXECUTION_FAILED:${rollback.failedStage}:${rollback.failedEffectId}: ${rollback.failureMessage}`,
    );
  }

  return {
    event: canonical,
    effects,
    kpisToRefresh: [...kpisToRefresh],
    trace: decision.trace,
    executionSignature: runtime.signature,
    runtimeEffect: decision.effect,
    rollback,
  };
}

// ─────────────────────────────────────────────────────────────────────────
// Executores de plataforma (Bloco B4.1 · B6.2 Adapter Authority).
//
// ⚠️ EXECUTORES PUROS. Cada executor:
//   1) Emite evento via `runtime.emit(...)`;
//   2) Busca em `decision.sideEffects` a declaração `platform_op` com
//      `op` correspondente à sua operação;
//   3) Só materializa quando a declaração existe (senão NOOP);
//   4) Marca `eff.persisted = true` após materialização;
//   5) Persiste `saas_events` com trilha `__runtime` completa (B5).
//
// Nenhum executor decide comportamento: apenas materializa o que o
// Business Runtime autorizou via ExecutableRule[].
// ─────────────────────────────────────────────────────────────────────────

/**
 * C2 — Observabilidade obrigatória do adaptador.
 * Nenhum erro/NOOP do adapter pode terminar em `console.*`: tudo vira
 * evento operacional isolado por tenant.
 */
async function opsWarn(
  supabase: SupabaseClient,
  scope: { projectId: string; tenantId: string },
  errorCode: string,
  detail: string,
): Promise<void> {
  try {
    const { captureError } = await import("../saas-observability.server");
    await captureError({
      supabase,
      projectId: scope.projectId,
      organizationId: scope.tenantId,
      tenantId: scope.tenantId,
      errorCode,
      component: "runtime-adapter",
      error: detail,
    });
  } catch {
    /* observabilidade nunca deve derrubar a execução do adapter */
  }
}

function assertNotDenied(decision: ReturnType<BusinessRuntime["emit"]>, op: string) {
  if (decision.effect === "deny") {
    throw new Error(`RUNTIME_DENIED:${op}: ${decision.message ?? "no reason"}`);
  }
}

function findPlatformOp(
  decision: ReturnType<BusinessRuntime["emit"]>,
  op: "sync_entity_defs" | "snapshot_kpis" | "set_record_field",
): RuntimeSideEffectExecution | null {
  for (const eff of decision.sideEffects) {
    if (eff.kind === "platform_op" && (eff as unknown as { op: string }).op === op) {
      return eff;
    }
  }
  return null;
}

async function persistPlatformTrace(
  supabase: SupabaseClient,
  input: { projectId: string; tenantId: string; ownerId: string; actor?: RuntimeActor; entityKey: string; recordId?: string | null },
  eventName: string,
  runtime: BusinessRuntime,
  decision: ReturnType<BusinessRuntime["emit"]>,
  extraPayload: Record<string, unknown>,
): Promise<void> {
  try {
    await supabase.from("saas_events").insert({
      project_id: input.projectId,
      tenant_id: input.tenantId,
      organization_id: input.tenantId,
      owner_id: input.ownerId,
      source_entity: input.entityKey,
      source_record_id: input.recordId ?? null,
      event_type: eventName,
      payload: {
        ...extraPayload,
        __runtime: {
          actor: { id: decision.identity.actorId, type: decision.identity.actorType },
          tenant: { id: decision.identity.tenantId, organizationId: decision.identity.organizationId },
          identity: decision.identity,
          runtimeId: decision.runtimeId,
          runtimeSignature: decision.runtimeSignature,
          signature: runtime.signature,
          timestamp: decision.timestamp,
          effect: decision.effect,
          trace: decision.trace,
          stateChanges: decision.stateChanges,
          sideEffects: decision.sideEffects,
          emittedEvents: decision.emittedEvents,
          automationRuns: decision.automationRuns,
          validations: decision.validations,
          permissions: decision.permissions,
          compensationChain: decision.compensationChain,
          executionMetrics: decision.executionMetrics,
        },
      } as never,
      effects: decision.sideEffects as never,
    } as never);
  } catch (e) {
    await opsWarn(supabase, { projectId: input.projectId, tenantId: input.tenantId }, "RUNTIME_TRACE_PERSIST_FAILED", (e as Error).message);
  }
}

export type SyncEntityDefsRow = {
  project_id: string;
  tenant_id: string;
  organization_id: string;
  owner_id: string;
  entity_key: string;
  display_name: string;
  icon: string | null;
  module: string;
  fields: unknown;
  relations: unknown;
  automations: unknown;
  kpis: unknown;
  image_gen: unknown;
};

export async function runtimeSyncEntityDefs(
  runtime: BusinessRuntime,
  input: {
    supabase: SupabaseClient;
    projectId: string;
    tenantId: string;
    ownerId: string;
    actor: RuntimeActor;
    rows: SyncEntityDefsRow[];
  },
): Promise<{ ok: true; count: number; runtimeSignature: string; trace: RuntimeTrace[] }> {
  const decision = runtime.emit("EntityDefsSyncRequested", {
    tenantId: input.tenantId,
    organizationId: input.tenantId,
    actorId: input.actor.actorId,
    actorType: input.actor.actorType,
    permissions: input.actor.permissions,
    projectId: input.projectId,
    userId: input.ownerId,
    moduleId: "platform:entity_defs",
    entity: "saas_entity_defs",
    payload: { projectId: input.projectId, count: input.rows.length },
  });
  assertNotDenied(decision, "EntityDefsSync");
  // B6.2 — Adapter só pode agir se o Runtime declarou o side-effect.
  const eff = findPlatformOp(decision, "sync_entity_defs");
  if (!eff) {
    await opsWarn(input.supabase, { projectId: input.projectId, tenantId: input.tenantId }, "PLATFORM_OP_NOT_DECLARED", "EntityDefsSync sem platform_op declarado → NOOP");
    return { ok: true, count: 0, runtimeSignature: runtime.signature, trace: decision.trace };
  }
  // B2 — Adapter NÃO toca o manifesto: delega à projeção persistida do Runtime.
  const { persistEntityDefProjection } = await import("./engine");
  await persistEntityDefProjection(input.supabase as never, input.rows);
  eff.persisted = true;
  // B6.1 — defs mudaram → cache do runtime invalidado imediatamente.
  try {
    const { invalidateBusinessRuntimeCache } = await import("../business-runtime-factory.server");
    invalidateBusinessRuntimeCache(input.projectId);
  } catch (e) {
    await opsWarn(input.supabase, { projectId: input.projectId, tenantId: input.tenantId }, "RUNTIME_CACHE_INVALIDATION_FAILED", (e as Error).message);
  }
  await persistPlatformTrace(
    input.supabase,
    { projectId: input.projectId, tenantId: input.tenantId, ownerId: input.ownerId, entityKey: "saas_entity_defs" },
    "EntityDefsSyncRequested",
    runtime,
    decision,
    { count: input.rows.length },
  );
  return { ok: true, count: input.rows.length, runtimeSignature: runtime.signature, trace: decision.trace };
}

export type ComputeKpisResult = {
  kpis: Array<{ key: string; label: string; value: number }>;
  runtimeSignature: string;
  trace: RuntimeTrace[];
};

export async function runtimeComputeKpis(
  runtime: BusinessRuntime,
  input: { supabase: SupabaseClient; projectId: string; tenantId: string; ownerId: string; actor: RuntimeActor },
): Promise<ComputeKpisResult> {
  const decision = runtime.emit("KpisRecomputeRequested", {
    tenantId: input.tenantId,
    organizationId: input.tenantId,
    actorId: input.actor.actorId,
    actorType: input.actor.actorType,
    permissions: input.actor.permissions,
    projectId: input.projectId,
    userId: input.ownerId,
    moduleId: "platform:kpis",
    entity: "saas_kpi_snapshots",
    payload: { projectId: input.projectId },
  });
  assertNotDenied(decision, "KpisRecompute");
  const eff = findPlatformOp(decision, "snapshot_kpis");
  if (!eff) {
    await opsWarn(input.supabase, { projectId: input.projectId, tenantId: input.tenantId }, "PLATFORM_OP_NOT_DECLARED", "KpisRecompute sem platform_op declarado → NOOP");
    return { kpis: [], runtimeSignature: runtime.signature, trace: decision.trace };
  }

  const { supabase, projectId, tenantId, ownerId } = input;
  const { data: defs } = await supabase
    .from("saas_entity_defs")
    .select("entity_key, kpis")
    .eq("project_id", projectId)
    .eq("tenant_id", tenantId);
  const out: ComputeKpisResult["kpis"] = [];
  for (const d of defs ?? []) {
    for (const k of (d.kpis ?? []) as Array<{ key: string; label: string; source: string; agg: string; field?: string }>) {
      const q = supabase
        .from("saas_records")
        .select("data, status", { count: "exact", head: k.agg === "count" || k.agg === "count_active" })
        .eq("project_id", projectId)
        .eq("tenant_id", tenantId)
        .eq("entity_key", k.source);
      if (k.agg === "count_active") q.eq("status", "active");
      const { data: rows, count, error } = await q;
      if (error) continue;
      let value = 0;
      if (k.agg === "count" || k.agg === "count_active") value = count ?? 0;
      else if (k.agg === "sum" && k.field) {
        for (const r of rows ?? []) value += Number((r.data as Record<string, unknown>)?.[k.field] ?? 0);
      } else if (k.agg === "avg" && k.field && rows?.length) {
        for (const r of rows) value += Number((r.data as Record<string, unknown>)?.[k.field] ?? 0);
        value = value / rows.length;
      }
      out.push({ key: k.key, label: k.label, value });
      await supabase.from("saas_kpi_snapshots").upsert(
        {
          project_id: projectId,
          tenant_id: tenantId,
          organization_id: tenantId,
          owner_id: ownerId,
          kpi_key: k.key,
          value,
          meta: {
            label: k.label,
            source: k.source,
            agg: k.agg,
            __runtime: {
              identity: decision.identity,
              signature: runtime.signature,
              trace: decision.trace,
              executionId: decision.trace[0]?.executionId ?? null,
              sideEffectId: eff.sideEffectId,
              ruleId: eff.ruleId,
            },
          } as never,
          computed_at: new Date().toISOString(),
        },
        { onConflict: "project_id,kpi_key" },
      );
    }
  }
  eff.persisted = true;
  await persistPlatformTrace(
    input.supabase,
    { projectId, tenantId, ownerId, entityKey: "saas_kpi_snapshots" },
    "KpisRecomputeRequested",
    runtime,
    decision,
    { snapshots: out.length },
  );
  return { kpis: out, runtimeSignature: runtime.signature, trace: decision.trace };
}

export async function runtimeGenerateRecordImage(
  runtime: BusinessRuntime,
  input: {
    supabase: SupabaseClient;
    projectId: string;
    tenantId: string;
    ownerId?: string;
    actor: RuntimeActor;
    recordId: string;
    dataUrl: string;
    previousData: Record<string, unknown>;
  },
): Promise<{ ok: true; runtimeSignature: string; trace: RuntimeTrace[] }> {
  const decision = runtime.emit("RecordImageGenerated", {
    tenantId: input.tenantId,
    organizationId: input.tenantId,
    actorId: input.actor.actorId,
    actorType: input.actor.actorType,
    permissions: input.actor.permissions,
    projectId: input.projectId,
    userId: input.ownerId,
    moduleId: "platform:image_gen",
    entity: "saas_records",
    payload: { recordId: input.recordId, projectId: input.projectId },
  });
  assertNotDenied(decision, "RecordImageGenerated");
  const eff = findPlatformOp(decision, "set_record_field");
  if (!eff) {
    await opsWarn(input.supabase, { projectId: input.projectId, tenantId: input.tenantId }, "PLATFORM_OP_NOT_DECLARED", "RecordImageGenerated sem platform_op declarado → NOOP");
    return { ok: true, runtimeSignature: runtime.signature, trace: decision.trace };
  }
  const targetField = (eff as unknown as { field?: string }).field ?? "imagem";
  const nextData = {
    ...input.previousData,
    [targetField]: input.dataUrl,
    __runtime: {
      identity: decision.identity,
      signature: runtime.signature,
      trace: decision.trace,
      op: "set_record_field",
      sideEffectId: eff.sideEffectId,
      ruleId: eff.ruleId,
    },
  };
  const { error } = await input.supabase
    .from("saas_records")
    .update({ data: nextData as never })
    .eq("id", input.recordId)
    .eq("tenant_id", input.tenantId)
    .eq("project_id", input.projectId);
  if (error) throw new Error(error.message);
  eff.persisted = true;
  await persistPlatformTrace(
    input.supabase,
    { projectId: input.projectId, tenantId: input.tenantId, ownerId: input.ownerId ?? "system", entityKey: "saas_records", recordId: input.recordId },
    "RecordImageGenerated",
    runtime,
    decision,
    { field: targetField },
  );
  return { ok: true, runtimeSignature: runtime.signature, trace: decision.trace };
}
