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

export type EntityLifecycleInput = {
  supabase: SupabaseClient;
  projectId: string;
  ownerId: string;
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
 * Runtime Engine (autoridade única de comportamento).
 */
export async function runtimeExecuteEntityLifecycle(
  runtime: BusinessRuntime,
  input: EntityLifecycleInput,
): Promise<EntityLifecycleResult> {
  const { supabase, projectId, ownerId, entityKey, recordId, data, previousData } = input;
  const { canonical, op } = normalizeEvent(input.event);

  // Estado atual (autoridade única para `previousValue` de RuntimeStateChange).
  let previousStatus: string | undefined;
  if (recordId) {
    const { data: cur } = await supabase
      .from("saas_records")
      .select("status")
      .eq("id", recordId)
      .maybeSingle();
    previousStatus = (cur as { status?: string } | null)?.status ?? undefined;
  }

  // 1) Runtime é a ÚNICA autoridade. Decision carrega side-effects,
  //    stateChanges, validations, permissions, compensationChain.
  const decision = runtime.emit(canonical, {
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
    };
  }

  const effects: EntityLifecycleEffectRecord[] = [];
  const kpisToRefresh = new Set<string>();
  const sideSource: Record<string, unknown> = (op === "delete" ? (previousData ?? data) : data) ?? {};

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

  // 2) Materializa EXATAMENTE o que a RuntimeDecision determinou.
  for (const eff of decision.sideEffects) {
    try {
      if (eff.kind === "refresh_kpi") {
        kpisToRefresh.add(eff.kpi);
        record(eff, { kpi: eff.kpi });
        eff.persisted = true;
        continue;
      }

      if (eff.kind === "record_finance") {
        const amount = Number(sideSource?.[eff.amountField] ?? 0);
        if (amount > 0) {
          await supabase.from("saas_records").insert({
            project_id: projectId,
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
              __runtime: {
                sideEffectId: eff.sideEffectId,
                ruleId: eff.ruleId,
                executionId: eff.executionId,
                sourceExecutableRule: eff.ruleId,
                justification: eff.justification,
                projectionSignature: eff.projectionSignature,
                adapter: eff.adapter,
              },
            },
            search_text: `financeiro ${entityKey} ${amount}`,
          } as never);
          record(eff, { amount, direction: eff.direction, op });
          eff.persisted = true;
        }
        continue;
      }

      if (eff.kind === "adjust_stock") {
        const itens = ((sideSource?.[eff.sourceField] ?? []) as Array<{ ref?: string; qty?: number }>);
        for (const it of Array.isArray(itens) ? itens : []) {
          if (!it.ref) continue;
          const { data: target } = await supabase
            .from("saas_records")
            .select("id, data")
            .eq("project_id", projectId)
            .eq("entity_key", eff.targetEntity)
            .eq("id", it.ref)
            .maybeSingle();
          if (target) {
            const current = Number((target.data as Record<string, unknown>)?.estoque ?? 0);
            const q = Number(it.qty ?? 1);
            const next = eff.delta === "decrement" ? current - q : current + q;
            await supabase
              .from("saas_records")
              .update({ data: { ...(target.data as object), estoque: next } as never })
              .eq("id", target.id);
          }
        }
        record(eff, { entity: eff.targetEntity, delta: eff.delta });
        eff.persisted = true;
        continue;
      }

      if (eff.kind === "append_history") {
        record(eff, { entity: eff.targetEntity, refField: eff.refField });
        eff.persisted = true;
        continue;
      }

      if (eff.kind === "generate_image") {
        record(eff, { targetField: eff.targetField });
        eff.persisted = true;
        continue;
      }

      // notify / webhook / queue: apenas registram o intent (execução
      // física fica a cargo de adaptadores externos — cada um recebe
      // a RuntimeDecision, nunca decide por si).
      record(eff, { intent: eff.kind });
      eff.persisted = true;
    } catch (e) {
      console.warn("[runtime-adapter] side-effect failed", (e as Error).message);
    }
  }

  // 2b) Aplica EXATAMENTE as mudanças de estado que a RuntimeDecision
  //     determinou. O Adapter jamais decide `status`: apenas materializa
  //     `decision.stateChanges` originadas de ExecutableRule[].
  for (const ch of decision.stateChanges) {
    try {
      const targetId = ch.recordId ?? recordId ?? null;
      if (!targetId || ch.field !== "status") continue;
      await supabase
        .from("saas_records")
        .update({ status: ch.nextValue } as never)
        .eq("id", targetId)
        .eq("project_id", projectId);
    } catch (e) {
      console.warn("[runtime-adapter] state-change failed", (e as Error).message);
    }
  }


  // 3) Persiste trilha COMPLETA de execução (Bloco B5 — rastreabilidade total).
  await supabase.from("saas_events").insert({
    project_id: projectId,
    owner_id: ownerId,
    source_entity: entityKey,
    source_record_id: recordId ?? null,
    event_type: canonical,
    payload: {
      ...(data as object),
      __runtime: {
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
      },
    } as never,
    effects: effects as never,
  } as never);

  return {
    event: canonical,
    effects,
    kpisToRefresh: [...kpisToRefresh],
    trace: decision.trace,
    executionSignature: runtime.signature,
    runtimeEffect: decision.effect,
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
  input: { projectId: string; ownerId: string; entityKey: string; recordId?: string | null },
  eventName: string,
  runtime: BusinessRuntime,
  decision: ReturnType<BusinessRuntime["emit"]>,
  extraPayload: Record<string, unknown>,
): Promise<void> {
  try {
    await supabase.from("saas_events").insert({
      project_id: input.projectId,
      owner_id: input.ownerId,
      source_entity: input.entityKey,
      source_record_id: input.recordId ?? null,
      event_type: eventName,
      payload: {
        ...extraPayload,
        __runtime: {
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
        },
      } as never,
      effects: decision.sideEffects as never,
    } as never);
  } catch (e) {
    console.warn("[runtime-adapter] saas_events persist failed:", (e as Error).message);
  }
}

export type SyncEntityDefsRow = {
  project_id: string;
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
    ownerId: string;
    rows: SyncEntityDefsRow[];
  },
): Promise<{ ok: true; count: number; runtimeSignature: string; trace: RuntimeTrace[] }> {
  const decision = runtime.emit("EntityDefsSyncRequested", {
    moduleId: "platform:entity_defs",
    entity: "saas_entity_defs",
    payload: { projectId: input.projectId, count: input.rows.length },
  });
  assertNotDenied(decision, "EntityDefsSync");
  // B6.2 — Adapter só pode agir se o Runtime declarou o side-effect.
  const eff = findPlatformOp(decision, "sync_entity_defs");
  if (!eff) {
    console.warn("[runtime-adapter] EntityDefsSync sem platform_op declarado → NOOP");
    return { ok: true, count: 0, runtimeSignature: runtime.signature, trace: decision.trace };
  }
  const { error } = await input.supabase
    .from("saas_entity_defs")
    .upsert(input.rows as never, { onConflict: "project_id,entity_key" });
  if (error) throw new Error(error.message);
  eff.persisted = true;
  // B6.1 — defs mudaram → cache do runtime invalidado imediatamente.
  try {
    const { invalidateBusinessRuntimeCache } = await import("../business-runtime-factory.server");
    invalidateBusinessRuntimeCache(input.projectId);
  } catch (e) {
    console.warn("[runtime-adapter] invalidateBusinessRuntimeCache falhou:", (e as Error).message);
  }
  await persistPlatformTrace(
    input.supabase,
    { projectId: input.projectId, ownerId: input.ownerId, entityKey: "saas_entity_defs" },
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
  input: { supabase: SupabaseClient; projectId: string; ownerId: string },
): Promise<ComputeKpisResult> {
  const decision = runtime.emit("KpisRecomputeRequested", {
    moduleId: "platform:kpis",
    entity: "saas_kpi_snapshots",
    payload: { projectId: input.projectId },
  });
  assertNotDenied(decision, "KpisRecompute");
  const eff = findPlatformOp(decision, "snapshot_kpis");
  if (!eff) {
    console.warn("[runtime-adapter] KpisRecompute sem platform_op declarado → NOOP");
    return { kpis: [], runtimeSignature: runtime.signature, trace: decision.trace };
  }

  const { supabase, projectId, ownerId } = input;
  const { data: defs } = await supabase
    .from("saas_entity_defs")
    .select("entity_key, kpis")
    .eq("project_id", projectId);
  const out: ComputeKpisResult["kpis"] = [];
  for (const d of defs ?? []) {
    for (const k of (d.kpis ?? []) as Array<{ key: string; label: string; source: string; agg: string; field?: string }>) {
      const q = supabase
        .from("saas_records")
        .select("data, status", { count: "exact", head: k.agg === "count" || k.agg === "count_active" })
        .eq("project_id", projectId)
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
          owner_id: ownerId,
          kpi_key: k.key,
          value,
          meta: {
            label: k.label,
            source: k.source,
            agg: k.agg,
            __runtime: {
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
    { projectId, ownerId, entityKey: "saas_kpi_snapshots" },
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
    ownerId?: string;
    recordId: string;
    dataUrl: string;
    previousData: Record<string, unknown>;
  },
): Promise<{ ok: true; runtimeSignature: string; trace: RuntimeTrace[] }> {
  const decision = runtime.emit("RecordImageGenerated", {
    moduleId: "platform:image_gen",
    entity: "saas_records",
    payload: { recordId: input.recordId, projectId: input.projectId },
  });
  assertNotDenied(decision, "RecordImageGenerated");
  const eff = findPlatformOp(decision, "set_record_field");
  if (!eff) {
    console.warn("[runtime-adapter] RecordImageGenerated sem platform_op declarado → NOOP");
    return { ok: true, runtimeSignature: runtime.signature, trace: decision.trace };
  }
  const targetField = (eff as unknown as { field?: string }).field ?? "imagem";
  const nextData = {
    ...input.previousData,
    [targetField]: input.dataUrl,
    __runtime: {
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
    .eq("project_id", input.projectId);
  if (error) throw new Error(error.message);
  eff.persisted = true;
  await persistPlatformTrace(
    input.supabase,
    { projectId: input.projectId, ownerId: input.ownerId ?? "system", entityKey: "saas_records", recordId: input.recordId },
    "RecordImageGenerated",
    runtime,
    decision,
    { field: targetField },
  );
  return { ok: true, runtimeSignature: runtime.signature, trace: decision.trace };
}
