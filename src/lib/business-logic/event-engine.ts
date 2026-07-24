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
                ruleId: eff.ruleId,
                executionId: eff.executionId,
                sourceExecutableRule: eff.ruleId,
                justification: eff.justification,
                projectionSignature: eff.projectionSignature,
              },
            },
            search_text: `financeiro ${entityKey} ${amount}`,
          } as never);
          record(eff, { amount, direction: eff.direction, op });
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
        continue;
      }

      if (eff.kind === "append_history") {
        record(eff, { entity: eff.targetEntity, refField: eff.refField });
        continue;
      }

      if (eff.kind === "generate_image") {
        record(eff, { targetField: eff.targetField });
        continue;
      }

      // notify / webhook / queue: apenas registram o intent (execução
      // física fica a cargo de adaptadores externos — cada um recebe
      // a RuntimeDecision, nunca decide por si).
      record(eff, { intent: eff.kind });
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


  // 3) Persiste trilha COMPLETA de execução (rastreabilidade total).
  await supabase.from("saas_events").insert({
    project_id: projectId,
    owner_id: ownerId,
    source_entity: entityKey,
    source_record_id: recordId ?? null,
    event_type: canonical,
    payload: {
      ...(data as object),
      __runtime: {
        signature: runtime.signature,
        effect: decision.effect,
        trace: decision.trace,
        stateChanges: decision.stateChanges,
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
