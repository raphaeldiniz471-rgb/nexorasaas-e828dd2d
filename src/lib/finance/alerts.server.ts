/**
 * NEXORA FINANCE AI — alertas internos + e-mail.
 * Reutiliza integralmente a fila de e-mails oficial (email_events / Resend).
 * Nenhuma falha aqui pode derrubar o resto da Nexora.
 */
import type { Db } from "./categorize.server";
import type { EmailEventType, TemplateVars } from "@/lib/email/templates";

export type PrefKey =
  | "new_transaction"
  | "pix"
  | "unusual_spending"
  | "budget"
  | "recurring"
  | "weekly_summary"
  | "monthly_summary"
  | "goals";

export type Prefs = Record<PrefKey, boolean> & {
  channel_email: boolean;
  channel_internal: boolean;
  min_amount: number;
};

const DEFAULT_PREFS: Prefs = {
  new_transaction: true,
  pix: true,
  unusual_spending: true,
  budget: true,
  recurring: true,
  weekly_summary: true,
  monthly_summary: true,
  goals: true,
  channel_email: true,
  channel_internal: true,
  min_amount: 0,
};

export async function loadPrefs(db: Db, userId: string): Promise<Prefs> {
  try {
    const { data } = await db
      .from("financial_notification_preferences")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();
    if (!data) return DEFAULT_PREFS;
    return {
      new_transaction: data.new_transaction,
      pix: data.pix,
      unusual_spending: data.unusual_spending,
      budget: data.budget,
      recurring: data.recurring,
      weekly_summary: data.weekly_summary,
      monthly_summary: data.monthly_summary,
      goals: data.goals,
      channel_email: data.channel_email,
      channel_internal: data.channel_internal,
      min_amount: Number(data.min_amount ?? 0),
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export const brl = (v: number) =>
  `R$ ${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export type AlertInput = {
  userId: string;
  prefKey: PrefKey;
  alertType: string;
  priority?: "low" | "normal" | "high";
  title: string;
  message: string;
  dedupeKey: string;
  transactionId?: string | null;
  budgetId?: string | null;
  metadata?: Record<string, unknown>;
  email?: { eventType: EmailEventType; vars: TemplateVars } | null;
};

/**
 * Cria o alerta (idempotente por dedupe_key) e enfileira o e-mail
 * quando o usuário permitiu esse tipo e esse canal.
 */
export async function raiseAlert(db: Db, prefs: Prefs, input: AlertInput): Promise<boolean> {
  if (!prefs[input.prefKey]) return false;

  let created = false;
  if (prefs.channel_internal) {
    const { error } = await db.from("financial_alerts").insert({
      user_id: input.userId,
      alert_type: input.alertType,
      priority: input.priority ?? "normal",
      title: input.title,
      message: input.message,
      dedupe_key: input.dedupeKey,
      transaction_id: input.transactionId ?? null,
      budget_id: input.budgetId ?? null,
      metadata: (input.metadata ?? {}) as never,
      email_status: prefs.channel_email && input.email ? "queued" : "skipped",
    });
    if (error) {
      // 23505 = alerta já existente. Idempotência garantida pelo banco.
      if (String(error.code) === "23505") return false;
      console.warn("[finance-ai] alerta não registrado:", error.message);
    } else {
      created = true;
    }
  }

  if (prefs.channel_email && input.email) {
    try {
      const { enqueueEmailEvent, siteUrl } = await import("@/lib/email/engine.server");
      await enqueueEmailEvent({
        userId: input.userId,
        eventType: input.email.eventType,
        referenceId: input.dedupeKey,
        payload: { finance_url: `${siteUrl()}/financas`, ...input.email.vars },
      });
    } catch (e) {
      console.warn("[finance-ai] e-mail não enfileirado:", (e as Error).message);
    }
  }

  return created;
}
