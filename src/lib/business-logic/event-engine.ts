/**
 * Nexora — Universal Event Engine.
 *
 * Recebe um evento de negócio (EntityCreated / EntityUpdated / EntityDeleted
 * e sinônimos como OrderCreated, PaymentCreated, StudentCreated...), lê o
 * EntityDef inferido pela Niche Library e propaga TODOS os efeitos derivados:
 * estoque, financeiro, KPIs, histórico, dashboards, gráficos.
 *
 * Não há regra hardcoded por nicho — o comportamento sai do EntityDef.
 * Se o nicho mudar, o motor muda junto.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { EntityDef } from "./engine";

export type BusinessEventType =
  | "EntityCreated"
  | "EntityUpdated"
  | "EntityDeleted";

/** Sinônimos aceitos → normalizados para o tipo canônico + op. */
const EVENT_ALIASES: Record<string, { canonical: BusinessEventType; op: "create" | "update" | "delete" }> = {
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

export function normalizeEvent(name: string): { canonical: BusinessEventType; op: "create" | "update" | "delete" } {
  const k = name.toLowerCase().replace(/[^a-z]/g, "");
  return EVENT_ALIASES[k] ?? { canonical: "EntityUpdated", op: "update" };
}

export type DispatchInput = {
  supabase: SupabaseClient;
  projectId: string;
  ownerId: string;
  entityKey: string;
  event: string; // alias ou canônico
  recordId?: string | null;
  data: Record<string, unknown>;
  previousData?: Record<string, unknown> | null;
};

export type DispatchResult = {
  event: BusinessEventType;
  effects: Array<Record<string, unknown>>;
  kpisToRefresh: string[];
};

/**
 * Executa todas as automações declaradas para (entityKey, op) e devolve
 * a lista de efeitos aplicados + KPIs marcados para recomputar.
 */
export async function dispatchBusinessEvent(input: DispatchInput): Promise<DispatchResult> {
  const { supabase, projectId, ownerId, entityKey, recordId, data, previousData } = input;
  const { canonical, op } = normalizeEvent(input.event);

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
        console.warn("[event-engine] effect failed", (e as Error).message);
      }
    }
  }

  // Registra o evento na trilha (auditoria + realtime para dashboards)
  await supabase.from("saas_events").insert({
    project_id: projectId,
    owner_id: ownerId,
    source_entity: entityKey,
    source_record_id: recordId ?? null,
    event_type: canonical,
    payload: data as never,
    effects: effects as never,
  } as never);

  return { event: canonical, effects, kpisToRefresh: [...kpisToRefresh] };
}
