/**
 * Agendador de lembretes de renovação — SERVER ONLY.
 *
 * Lê as assinaturas ativas (autoridade: banco) e agenda os lembretes
 * configuráveis antes da próxima cobrança. Nunca usa relógio do navegador.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { cancelPendingEvents, enqueueEmailEvent } from "./engine.server";
import { formatBRL, formatDateBR } from "./format";

/** Dias de antecedência — configuráveis por variável de ambiente. */
export function reminderOffsets(): number[] {
  const raw = process.env["EMAIL_RENEWAL_REMINDER_DAYS"];
  const parsed = (raw ?? "7,3,1")
    .split(",")
    .map((v) => Number(v.trim()))
    .filter((v) => Number.isFinite(v) && v > 0);
  return parsed.length ? parsed : [7, 3, 1];
}

/** Hora (0-23, horário de São Paulo) em que os lembretes podem sair. */
function reminderHour(): number {
  const raw = Number(process.env["EMAIL_RENEWAL_REMINDER_HOUR"] ?? 9);
  return Number.isFinite(raw) && raw >= 0 && raw <= 23 ? raw : 9;
}

const ACTIVE_STATUSES = ["active", "trialing"];

type SubRow = {
  id: string;
  user_id: string;
  plan_slug: string;
  status: string;
  amount_cents: number;
  current_period_end: string | null;
  trial_ends_at: string | null;
};

function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Momento do disparo: dia do lembrete, na hora configurada (UTC-3). */
function sendMoment(reminderDay: string): Date {
  return new Date(`${reminderDay}T${String(reminderHour()).padStart(2, "0")}:00:00-03:00`);
}

export async function scheduleRenewalReminders(): Promise<{
  subscriptions: number;
  scheduled: number;
  duplicates: number;
  cancelled: number;
}> {
  const { data } = await supabaseAdmin
    .from("subscriptions" as never)
    .select("id,user_id,plan_slug,status,amount_cents,current_period_end,trial_ends_at")
    .in("status", [...ACTIVE_STATUSES, "canceled"]);

  const rows = (data ?? []) as unknown as SubRow[];
  let scheduled = 0;
  let duplicates = 0;
  let cancelled = 0;
  let considered = 0;

  const planNames = new Map<string, { name: string; priceCents: number }>();
  const planName = async (slug: string) => {
    if (!planNames.has(slug)) {
      const { data: plan } = await supabaseAdmin
        .from("plans")
        .select("name,price_cents")
        .eq("slug", slug)
        .maybeSingle();
      const row = plan as { name?: string; price_cents?: number } | null;
      planNames.set(slug, {
        name: row?.name ?? "Nexora Pro",
        priceCents: row?.price_cents ?? 0,
      });
    }
    return planNames.get(slug)!;
  };

  for (const sub of rows) {
    // Assinatura cancelada nunca recebe lembrete futuro.
    if (!ACTIVE_STATUSES.includes(sub.status)) {
      cancelled += await cancelPendingEvents({
        userId: sub.user_id,
        eventType: "SUBSCRIPTION_RENEWAL_REMINDER",
        referenceId: sub.id,
      });
      continue;
    }

    const renewalIso = sub.current_period_end ?? sub.trial_ends_at;
    if (!renewalIso) continue;
    const renewal = new Date(renewalIso);
    if (Number.isNaN(renewal.getTime())) continue;
    considered += 1;

    const plan = await planName(sub.plan_slug);
    const validDays = new Set<string>();

    for (const offset of reminderOffsets()) {
      const reminder = new Date(renewal.getTime() - offset * 86_400_000);
      const day = dayKey(reminder);
      validDays.add(day);
      // Só agenda o que ainda está no futuro (ou hoje).
      if (reminder.getTime() < Date.now() - 86_400_000) continue;

      const result = await enqueueEmailEvent({
        userId: sub.user_id,
        eventType: "SUBSCRIPTION_RENEWAL_REMINDER",
        referenceId: sub.id,
        scheduledDate: day,
        scheduledFor: sendMoment(day),
        payload: {
          plan_name: plan.name,
          plan_price: formatBRL(sub.amount_cents || plan.priceCents),
          renewal_date: formatDateBR(renewal),
          billing_cycle: "Mensal",
        },
      });
      if (result.queued) scheduled += 1;
      else if (result.reason === "duplicate") duplicates += 1;
    }

    // Data mudou (troca de plano/renovação): descarta lembretes obsoletos.
    const { data: pending } = await supabaseAdmin
      .from("email_events" as never)
      .select("id,scheduled_date")
      .eq("user_id", sub.user_id)
      .eq("event_type", "SUBSCRIPTION_RENEWAL_REMINDER")
      .eq("reference_id", sub.id)
      .eq("status", "pending");
    for (const row of (pending ?? []) as unknown as Array<{ id: string; scheduled_date: string | null }>) {
      if (row.scheduled_date && !validDays.has(row.scheduled_date)) {
        await supabaseAdmin
          .from("email_events" as never)
          .update({ status: "cancelled" } as never)
          .eq("id", row.id);
        cancelled += 1;
      }
    }
  }

  return { subscriptions: considered, scheduled, duplicates, cancelled };
}
