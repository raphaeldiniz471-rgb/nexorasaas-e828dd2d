/**
 * NEXORA EMAIL ENGINE — SERVER ONLY.
 *
 * Ponto único de disparo de e-mails transacionais da Nexora:
 * evento → email_events → fila → template → Resend → status + log.
 * Nenhum outro módulo chama o Resend diretamente.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  EVENT_TEMPLATE,
  renderEmail,
  type EmailEventType,
  type TemplateVars,
} from "./templates";
import { resendConfigured, sendWithResend } from "./resend.server";

const TABLE = "email_events" as never;
export const MAX_ATTEMPTS = 3;
const RETRY_BACKOFF_MINUTES = [2, 10, 30];

export type EmailEventRow = {
  id: string;
  user_id: string | null;
  event_type: EmailEventType;
  email: string;
  template_key: string;
  payload: Record<string, unknown>;
  status: "pending" | "processing" | "sent" | "failed" | "cancelled";
  provider_message_id: string | null;
  reference_id: string;
  scheduled_date: string | null;
  scheduled_for: string;
  attempts: number;
};

export function siteUrl(): string {
  return (process.env["PUBLIC_SITE_URL"] || "https://mynexora.org").replace(/\/$/, "");
}

const EMAIL_RX = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
export function isValidEmail(value: string | null | undefined): value is string {
  return typeof value === "string" && EMAIL_RX.test(value.trim());
}

/** Nome e e-mail autoritativos do destinatário (nunca vêm do frontend). */
export async function resolveRecipient(
  userId: string,
): Promise<{ email: string | null; name: string }> {
  let email: string | null = null;
  let name = "";
  try {
    const { data } = await supabaseAdmin.auth.admin.getUserById(userId);
    email = data?.user?.email ?? null;
    const meta = (data?.user?.user_metadata ?? {}) as { full_name?: string; name?: string };
    name = meta.full_name || meta.name || "";
  } catch {
    email = null;
  }
  if (!name) {
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("full_name")
      .eq("id", userId)
      .maybeSingle();
    name = (profile as { full_name?: string } | null)?.full_name || "";
  }
  if (!name && email) name = email.split("@")[0] ?? "";
  return { email, name: name || "por aqui" };
}

export type EnqueueInput = {
  userId: string;
  eventType: EmailEventType;
  /** Identidade lógica do evento (ex.: id da assinatura ou do pagamento). */
  referenceId?: string;
  /** Data de referência para eventos agendados (lembretes). */
  scheduledDate?: string | null;
  /** Momento a partir do qual o envio pode acontecer. */
  scheduledFor?: Date;
  payload?: TemplateVars;
  email?: string;
};

export type EnqueueResult =
  | { queued: true; id: string }
  | { queued: false; reason: "duplicate" | "invalid_email" | "no_recipient" };

/** Registra o evento na fila. Duplicidade é bloqueada pelo banco. */
export async function enqueueEmailEvent(input: EnqueueInput): Promise<EnqueueResult> {
  const recipient = input.email && isValidEmail(input.email)
    ? { email: input.email, name: String(input.payload?.["user_name"] ?? "") }
    : await resolveRecipient(input.userId);

  if (!recipient.email) return { queued: false, reason: "no_recipient" };
  if (!isValidEmail(recipient.email)) return { queued: false, reason: "invalid_email" };

  const payload: TemplateVars = {
    user_name: recipient.name || "por aqui",
    user_email: recipient.email,
    dashboard_url: `${siteUrl()}/dashboard`,
    pro_url: `${siteUrl()}/planos`,
    payment_url: `${siteUrl()}/planos`,
    current_year: new Date().getFullYear(),
    ...(input.payload ?? {}),
  };

  const { data, error } = await supabaseAdmin
    .from(TABLE)
    .insert({
      user_id: input.userId,
      event_type: input.eventType,
      email: recipient.email,
      template_key: EVENT_TEMPLATE[input.eventType],
      payload: payload as never,
      status: "pending",
      provider: "resend",
      reference_id: input.referenceId ?? "",
      scheduled_date: input.scheduledDate ?? null,
      scheduled_for: (input.scheduledFor ?? new Date()).toISOString(),
    } as never)
    .select("id")
    .single();

  if (error) {
    if (String((error as { code?: string }).code) === "23505") {
      return { queued: false, reason: "duplicate" };
    }
    throw new Error(`EMAIL_ENQUEUE_FAILED: ${error.message}`);
  }
  return { queued: true, id: (data as unknown as { id: string }).id };
}

/** Cancela eventos ainda não enviados (assinatura cancelada, data alterada). */
export async function cancelPendingEvents(args: {
  userId: string;
  eventType: EmailEventType;
  referenceId?: string;
}): Promise<number> {
  let query = supabaseAdmin
    .from(TABLE)
    .update({ status: "cancelled" } as never)
    .eq("user_id", args.userId)
    .eq("event_type", args.eventType)
    .in("status", ["pending"]);
  if (args.referenceId !== undefined) query = query.eq("reference_id", args.referenceId);
  const { data } = await query.select("id");
  return (data as unknown as unknown[] | null)?.length ?? 0;
}

/** Envia um evento específico já registrado. Usa retry limitado. */
export async function deliverEvent(row: EmailEventRow): Promise<"sent" | "failed" | "retry"> {
  const attempts = row.attempts + 1;
  try {
    const { subject, html } = renderEmail(row.template_key, {
      ...(row.payload as TemplateVars),
      email_subject: undefined,
    });
    const identity =
      row.event_type === "USER_CREATED" ? ("default" as const) : ("billing" as const);
    const result = await sendWithResend({
      to: row.email,
      subject,
      html,
      identity,
      label: row.event_type,
    });


    if (result.ok) {
      await supabaseAdmin
        .from(TABLE)
        .update({
          status: "sent",
          attempts,
          provider_message_id: result.id || null,
          sent_at: new Date().toISOString(),
          error_message: null,
        } as never)
        .eq("id", row.id);
      return "sent";
    }

    const canRetry = result.retryable && attempts < MAX_ATTEMPTS;
    await supabaseAdmin
      .from(TABLE)
      .update(
        canRetry
          ? ({
              status: "pending",
              attempts,
              error_message: result.error.slice(0, 400),
              scheduled_for: new Date(
                Date.now() +
                  (RETRY_BACKOFF_MINUTES[attempts - 1] ?? 30) * 60_000,
              ).toISOString(),
            } as never)
          : ({
              status: "failed",
              attempts,
              error_message: result.error.slice(0, 400),
              failed_at: new Date().toISOString(),
            } as never),
      )
      .eq("id", row.id);
    console.error(`[email-engine] envio falhou (${row.event_type}): ${result.error.slice(0, 200)}`);
    return canRetry ? "retry" : "failed";
  } catch (error) {
    const message = (error as Error).message.slice(0, 400);
    const canRetry = attempts < MAX_ATTEMPTS;
    await supabaseAdmin
      .from(TABLE)
      .update(
        canRetry
          ? ({
              status: "pending",
              attempts,
              error_message: message,
              scheduled_for: new Date(
                Date.now() + (RETRY_BACKOFF_MINUTES[attempts - 1] ?? 30) * 60_000,
              ).toISOString(),
            } as never)
          : ({
              status: "failed",
              attempts,
              error_message: message,
              failed_at: new Date().toISOString(),
            } as never),
      )
      .eq("id", row.id);
    console.error(`[email-engine] erro ao processar ${row.event_type}: ${message}`);
    return canRetry ? "retry" : "failed";
  }
}

/** Processa a fila: eventos pendentes cujo horário já chegou. */
export async function processEmailQueue(limit = 25): Promise<{
  processed: number;
  sent: number;
  failed: number;
  retry: number;
  skipped?: string;
}> {
  if (!resendConfigured()) {
    return { processed: 0, sent: 0, failed: 0, retry: 0, skipped: "provider_not_configured" };
  }

  const { data } = await supabaseAdmin
    .from(TABLE)
    .select("*")
    .eq("status", "pending")
    .lte("scheduled_for", new Date().toISOString())
    .order("scheduled_for", { ascending: true })
    .limit(limit);

  const rows = (data ?? []) as unknown as EmailEventRow[];
  let sent = 0;
  let failed = 0;
  let retry = 0;

  for (const row of rows) {
    // Trava otimista: só processa quem ainda está pendente.
    const { data: claimed } = await supabaseAdmin
      .from(TABLE)
      .update({ status: "processing" } as never)
      .eq("id", row.id)
      .eq("status", "pending")
      .select("id");
    if (!(claimed as unknown as unknown[] | null)?.length) continue;

    const outcome = await deliverEvent(row);
    if (outcome === "sent") sent += 1;
    else if (outcome === "failed") failed += 1;
    else retry += 1;
  }

  return { processed: sent + failed + retry, sent, failed, retry };
}

/** Enfileira e tenta enviar imediatamente (eventos instantâneos). */
export async function sendEmailEventNow(input: EnqueueInput): Promise<EnqueueResult> {
  const result = await enqueueEmailEvent(input);
  if (!result.queued) return result;
  const { data } = await supabaseAdmin
    .from(TABLE)
    .update({ status: "processing" } as never)
    .eq("id", result.id)
    .eq("status", "pending")
    .select("*")
    .maybeSingle();
  const row = data as unknown as EmailEventRow | null;
  if (row) await deliverEvent(row);
  return result;
}
