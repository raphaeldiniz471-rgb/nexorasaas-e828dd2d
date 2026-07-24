/**
 * Nexora — Runtime Entity Lifecycle Adapter (Bloco 5).
 *
 * ATENÇÃO: Este arquivo NÃO decide comportamento. É um adaptador do
 * Business Runtime Engine (`createBusinessRuntime`) para o ciclo de vida
 * das entidades universais (`saas_records` + `saas_entity_defs`).
 *
 * Fluxo obrigatório:
 *   Runtime.emit(event) → RuntimeDecision (trace + automations)
 *   → adapter aplica side-effects DECLARADOS em `saas_entity_defs.automations`
 *     (projeção materializada de ExecutableRules para CRUD)
 *   → persiste trace em `saas_events` com `executionId` do runtime.
 *
 * Consumidores NUNCA devem chamar diretamente as funções internas de
 * side-effect — apenas `runtimeExecuteEntityLifecycle(runtime, input)`.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { EntityDef } from "./engine";
import type { BusinessRuntime, RuntimeTrace } from "../business-runtime-engine.server";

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

export type EntityLifecycleResult = {
  event: EntityLifecycleEvent;
  effects: Array<Record<string, unknown>>;
  kpisToRefresh: string[];
  trace: RuntimeTrace[];
  executionSignature: string;
  runtimeEffect: "allow" | "deny" | "noop";
};

/**
 * Único ponto de entrada permitido para materializar efeitos declarados
 * em `saas_entity_defs.automations`. Toda invocação é mediada pelo
 * Business Runtime Engine (autoridade única).
 */
export async function runtimeExecuteEntityLifecycle(
  runtime: BusinessRuntime,
  input: EntityLifecycleInput,
): Promise<EntityLifecycleResult> {
  const { supabase, projectId, ownerId, entityKey, recordId, data, previousData } = input;
  const { canonical, op } = normalizeEvent(input.event);

  // 1) Runtime autoriza + emite trace. Runtime vazio devolve `allow/noop`.
  const decision = runtime.emit(canonical, {
    moduleId: entityKey,
    entity: entityKey,
    payload: { op, recordId, data },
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

  // 2) Materializa side-effects declarados na projeção persistida.
  const { data: def } = await supabase
    .from("saas_entity_defs")
    .select("automations")
    .eq("project_id", projectId)
    .eq("entity_key", entityKey)
    .maybeSingle();

  const automations = ((def?.automations ?? []) as EntityDef["automations"]) || [];
  const effects: Array<Record<string, unknown>> = [];
  const kpisToRefresh = new Set<string>();

  for (const auto of automations) {
    if (auto.on !== op) continue;
    for (const eff of auto.effects) {
      try {
        if (eff.kind === "refresh_kpi") {
          kpisToRefresh.add(eff.kpi);
          effects.push({ kind: "refresh_kpi", kpi: eff.kpi });
        } else if (eff.kind === "record_finance") {
          const amount = Number(data[eff.amountField] ?? 0);
          if (amount > 0) {
            await supabase.from("saas_records").insert({
              project_id: projectId,
              owner_id: ownerId,
              entity_key: "movimento_financeiro",
              status: "confirmed",
              data: {
                direcao: eff.direction,
                valor: op === "delete" ? -amount : amount,
                descricao: String(data[eff.descField ?? "nome"] ?? entityKey),
                origem_entidade: entityKey,
                origem_id: recordId,
                origem_evento: canonical,
              },
              search_text: `financeiro ${entityKey} ${amount}`,
            } as never);
            effects.push({ kind: "record_finance", amount, op });
          }
        } else if (eff.kind === "adjust_stock") {
          const itens = ((op === "delete" ? previousData?.[eff.sourceField] : data[eff.sourceField]) ?? []) as Array<{
            ref?: string;
            qty?: number;
          }>;
          for (const it of Array.isArray(itens) ? itens : []) {
            if (!it.ref) continue;
            const { data: target } = await supabase
              .from("saas_records")
              .select("id, data")
              .eq("project_id", projectId)
              .eq("entity_key", eff.entity)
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
          effects.push({ kind: "adjust_stock", entity: eff.entity, delta: eff.delta });
        } else if (eff.kind === "append_history") {
          effects.push({ kind: "append_history", entity: eff.entity });
        } else if (eff.kind === "generate_image") {
          effects.push({ kind: "generate_image", targetField: eff.targetField });
        }
      } catch (e) {
        console.warn("[runtime-adapter] effect failed", (e as Error).message);
      }
    }
  }

  // 3) Persiste trilha de execução com rastreabilidade do Runtime.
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
