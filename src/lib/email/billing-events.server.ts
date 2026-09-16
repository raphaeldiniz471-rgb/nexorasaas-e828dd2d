/**
 * Ponte entre o motor de assinaturas e o Email Engine — SERVER ONLY.
 * Só dispara quando o backend já confirmou o fato (nunca no checkout).
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { sendEmailEventNow } from "./engine.server";
import { formatBRL, formatDateBR } from "./format";

async function planName(slug: string): Promise<string> {
  const { data } = await supabaseAdmin
    .from("plans")
    .select("name")
    .eq("slug", slug)
    .maybeSingle();
  return (data as { name?: string } | null)?.name ?? "Nexora Pro";
}

/** Nº de pagamentos pagos da assinatura (define ativação x renovação). */
async function paidCount(subscriptionId: string): Promise<number> {
  const { count } = await supabaseAdmin
    .from("payments" as never)
    .select("id", { count: "exact", head: true })
    .eq("subscription_id", subscriptionId)
    .eq("status", "paid");
  return count ?? 0;
}

export async function emitPaymentConfirmedEmail(args: {
  userId: string;
  subscriptionId: string;
  planSlug: string;
  amountCents: number;
  providerPaymentId: string;
  periodEnd: string | null;
}) {
  try {
    const name = await planName(args.planSlug);
    const paid = await paidCount(args.subscriptionId);
    const isFirst = paid <= 1;
    if (isFirst) {
      await sendEmailEventNow({
        userId: args.userId,
        eventType: "SUBSCRIPTION_CREATED",
        referenceId: args.subscriptionId,
        payload: {
          plan_name: name,
          plan_price: formatBRL(args.amountCents),
          billing_cycle: "Mensal",
          next_renewal_date: formatDateBR(args.periodEnd),
        },
      });
    } else {
      await sendEmailEventNow({
        userId: args.userId,
        eventType: "SUBSCRIPTION_RENEWED",
        referenceId: args.providerPaymentId,
        payload: {
          plan_name: name,
          amount: formatBRL(args.amountCents),
          renewal_date: formatDateBR(new Date()),
          next_renewal_date: formatDateBR(args.periodEnd),
        },
      });
    }
  } catch (error) {
    console.error("[email-engine] pagamento confirmado", (error as Error).message);
  }
}

export async function emitPaymentFailedEmail(args: {
  userId: string;
  subscriptionId: string;
  planSlug: string;
  amountCents: number;
  providerPaymentId: string;
  failureReason: string | null;
}) {
  try {
    await sendEmailEventNow({
      userId: args.userId,
      eventType: "PAYMENT_FAILED",
      referenceId: args.providerPaymentId,
      payload: {
        plan_name: await planName(args.planSlug),
        amount: formatBRL(args.amountCents),
        failure_reason: args.failureReason || "Não informado pelo meio de pagamento",
      },
    });
  } catch (error) {
    console.error("[email-engine] pagamento falhado", (error as Error).message);
  }
}

export async function emitSubscriptionCanceledEmail(args: {
  userId: string;
  subscriptionId: string;
  planSlug: string;
  accessUntil: string | null;
}) {
  try {
    const { cancelPendingEvents } = await import("./engine.server");
    await cancelPendingEvents({
      userId: args.userId,
      eventType: "SUBSCRIPTION_RENEWAL_REMINDER",
      referenceId: args.subscriptionId,
    });
    await sendEmailEventNow({
      userId: args.userId,
      eventType: "SUBSCRIPTION_CANCELED",
      referenceId: args.subscriptionId,
      payload: {
        plan_name: await planName(args.planSlug),
        access_until: formatDateBR(args.accessUntil) || "Imediatamente",
      },
    });
  } catch (error) {
    console.error("[email-engine] cancelamento", (error as Error).message);
  }
}
