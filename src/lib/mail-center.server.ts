/**
 * NEXORA MAIL CENTER — núcleo server-only.
 *
 * Reaproveita a infraestrutura de e-mail existente (Resend + moldura oficial).
 * Nenhum outro provedor é criado. Nenhum segredo sai daqui.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { escapeHtml, renderOwnerEmail } from "@/lib/email/templates";
import { sendWithResend, senderAddress } from "@/lib/email/resend.server";

export const OFFICIAL_ADDRESS = () => senderAddress();

/**
 * Endereço que recebe respostas. O provedor entrega o inbound no endereço
 * hospedado por ele (`<algo>@ousioshua.resend.app`), sem depender de MX
 * próprio. Configurável por EMAIL_INBOUND_ADDRESS.
 */
export const DEFAULT_INBOUND_ADDRESS = "nexora@ousioshua.resend.app";

export const INBOUND_REPLY_ADDRESS = (): string => {
  const configured = process.env["EMAIL_INBOUND_ADDRESS"];
  if (configured) return configured.trim().toLowerCase();
  return DEFAULT_INBOUND_ADDRESS;
};


/** Conteúdo do proprietário: só transformação técnica de transporte. */
export function ownerContentToHtml(content: string): string {
  const trimmed = content.replace(/\r\n/g, "\n");
  const looksHtml = /<\/?(p|div|br|h[1-6]|ul|ol|li|table|a|strong|em|span)\b/i.test(trimmed);
  if (looksHtml) return sanitizeHtml(trimmed);
  const blocks = trimmed.split(/\n{2,}/).map((b) => escapeHtml(b).replace(/\n/g, "<br>"));
  return blocks
    .map(
      (b) =>
        `<p style="margin:0 0 18px;font-size:16px;line-height:26px;color:#e6e6e6;">${b}</p>`,
    )
    .join("");
}

/** Remove qualquer vetor executável de HTML (recebido ou colado). */
export function sanitizeHtml(html: string): string {
  return html
    .replace(/<\s*(script|style|iframe|object|embed|link|meta|base)\b[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
    .replace(/<\s*(script|style|iframe|object|embed|link|meta|base)\b[^>]*>/gi, "")
    .replace(/\son[a-z]+\s*=\s*"[^"]*"/gi, "")
    .replace(/\son[a-z]+\s*=\s*'[^']*'/gi, "")
    .replace(/\son[a-z]+\s*=\s*[^\s>]+/gi, "")
    .replace(/(href|src)\s*=\s*("|')\s*javascript:[^"']*\2/gi, '$1="#"')
    .replace(/(href|src)\s*=\s*("|')\s*data:text\/html[^"']*\2/gi, '$1="#"');
}

export async function auditMail(
  userId: string,
  action: string,
  entity: string,
  entityId: string | null,
  after: Record<string, unknown> = {},
) {
  await supabaseAdmin
    .from("audit_logs")
    .insert({
      user_id: userId,
      entity: `mail_center:${entity}`,
      entity_id: entityId,
      action,
      after: after as never,
    } as never)
    .then(
      () => undefined,
      () => undefined,
    );
}

const norm = (v: string | null | undefined) => (v ?? "").trim().toLowerCase();
const cleanSubject = (s: string) => s.replace(/^((re|res|enc|fwd|fw)\s*:\s*)+/i, "").trim();

/** Encontra/cria a conversa correta usando os identificadores da mensagem. */
export async function resolveThread(input: {
  subject: string;
  participants: string[];
  inReplyTo?: string | null;
  references?: string | null;
}): Promise<string> {
  const ids = [input.inReplyTo, ...(input.references ?? "").split(/\s+/)]
    .map((v) => norm(v))
    .filter(Boolean);

  if (ids.length) {
    const { data } = await supabaseAdmin
      .from("mail_messages")
      .select("thread_id, message_id")
      .in("message_id", ids)
      .not("thread_id", "is", null)
      .limit(1);
    const found = (data as unknown as { thread_id: string }[] | null)?.[0];
    if (found?.thread_id) return found.thread_id;
  }

  const base = cleanSubject(input.subject) || "(sem assunto)";
  const { data: bySubject } = await supabaseAdmin
    .from("mail_threads")
    .select("id, participants")
    .ilike("subject", base)
    .order("last_message_at", { ascending: false })
    .limit(5);
  const wanted = input.participants.map(norm).filter(Boolean);
  const match = (bySubject as unknown as { id: string; participants: string[] }[] | null)?.find(
    (t) => t.participants.map(norm).some((p) => wanted.includes(p)),
  );
  if (match) return match.id;

  const { data: created, error } = await supabaseAdmin
    .from("mail_threads")
    .insert({ subject: base, participants: input.participants } as never)
    .select("id")
    .single();
  if (error) throw new Error(`MAIL_THREAD_FAILED: ${error.message}`);
  return (created as unknown as { id: string }).id;
}

async function touchThread(threadId: string, participants: string[]) {
  const { data } = await supabaseAdmin
    .from("mail_threads")
    .select("participants")
    .eq("id", threadId)
    .maybeSingle();
  const current = ((data as unknown as { participants: string[] } | null)?.participants ?? []).map(
    (p) => p,
  );
  const merged = Array.from(new Set([...current, ...participants].filter(Boolean)));
  await supabaseAdmin
    .from("mail_threads")
    .update({ last_message_at: new Date().toISOString(), participants: merged } as never)
    .eq("id", threadId);
}

/** Registra e envia uma mensagem oficial da Nexora (individual ou resposta). */
export async function sendOfficialMessage(input: {
  to: string;
  subject: string;
  content: string;
  threadId?: string | null;
  inReplyTo?: string | null;
  references?: string | null;
  label?: string;
}): Promise<{ ok: boolean; messageId: string; providerId: string | null; error?: string }> {
  const contentHtml = ownerContentToHtml(input.content);
  const html = renderOwnerEmail(input.subject, contentHtml);
  const threadId =
    input.threadId ??
    (await resolveThread({
      subject: input.subject,
      participants: [input.to, OFFICIAL_ADDRESS()],
      inReplyTo: input.inReplyTo ?? null,
      references: input.references ?? null,
    }));

  const headers: Record<string, string> = {};
  if (input.inReplyTo) headers["In-Reply-To"] = input.inReplyTo;
  const refs = [input.references, input.inReplyTo].filter(Boolean).join(" ").trim();
  if (refs) headers["References"] = refs;

  const { data: row, error } = await supabaseAdmin
    .from("mail_messages")
    .insert({
      thread_id: threadId,
      direction: "outbound",
      sender_email: OFFICIAL_ADDRESS(),
      sender_name: "Nexora",
      recipient_email: input.to,
      subject: input.subject,
      content_text: input.content,
      content_html: html,
      in_reply_to: input.inReplyTo ?? null,
      refs: refs || null,
      status: "queued",
      is_read: true,
    } as never)
    .select("id")
    .single();
  if (error) throw new Error(`MAIL_MESSAGE_FAILED: ${error.message}`);
  const messageId = (row as unknown as { id: string }).id;

  const result = await sendWithResend({
    to: input.to,
    subject: input.subject,
    html,
    identity: "default",
    replyTo: INBOUND_REPLY_ADDRESS(),
    label: input.label ?? "MAIL_CENTER_REPLY",
    headers,
  });

  await supabaseAdmin
    .from("mail_messages")
    .update(
      result.ok
        ? ({
            status: "sent",
            provider_message_id: result.id || null,
            sent_at: new Date().toISOString(),
          } as never)
        : ({ status: "failed" } as never),
    )
    .eq("id", messageId);
  await touchThread(threadId, [input.to, OFFICIAL_ADDRESS()]);

  return {
    ok: result.ok,
    messageId,
    providerId: result.ok ? result.id : null,
    ...(result.ok ? {} : { error: result.error }),
  };
}

/** Registra uma mensagem recebida e mantém o agrupamento da conversa. */
export async function storeInboundMessage(input: {
  from: string;
  fromName?: string | null;
  to: string;
  subject: string;
  text?: string | null;
  html?: string | null;
  messageId?: string | null;
  inReplyTo?: string | null;
  references?: string | null;
}): Promise<{ stored: boolean; threadId?: string; duplicate?: boolean }> {
  const messageId = norm(input.messageId) || null;
  if (messageId) {
    const { data: exists } = await supabaseAdmin
      .from("mail_messages")
      .select("id")
      .eq("message_id", messageId)
      .maybeSingle();
    if (exists) return { stored: false, duplicate: true };
  }

  const subject = input.subject?.trim() || "(sem assunto)";
  const threadId = await resolveThread({
    subject,
    participants: [input.from, input.to],
    inReplyTo: input.inReplyTo ?? null,
    references: input.references ?? null,
  });

  const { error } = await supabaseAdmin.from("mail_messages").insert({
    thread_id: threadId,
    direction: "inbound",
    sender_email: input.from,
    sender_name: input.fromName ?? null,
    recipient_email: input.to,
    subject,
    content_text: input.text ?? null,
    content_html: input.html ? sanitizeHtml(input.html) : null,
    message_id: messageId,
    in_reply_to: input.inReplyTo ?? null,
    refs: input.references ?? null,
    status: "received",
    received_at: new Date().toISOString(),
  } as never);
  if (error) {
    if (String((error as { code?: string }).code) === "23505") return { stored: false, duplicate: true };
    throw new Error(`MAIL_INBOUND_FAILED: ${error.message}`);
  }
  await touchThread(threadId, [input.from, input.to]);
  return { stored: true, threadId };
}

export type Audience = { type: "all" | "user" | "admins"; userId?: string | null };

/** Público real do disparo, sempre calculado no servidor. */
export async function resolveAudience(
  audience: Audience,
): Promise<{ userId: string | null; email: string }[]> {
  const out: { userId: string | null; email: string }[] = [];
  const seen = new Set<string>();
  const push = (userId: string | null, email: string | null | undefined) => {
    const value = norm(email);
    if (!value || !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(value) || seen.has(value)) return;
    seen.add(value);
    out.push({ userId, email: value });
  };

  if (audience.type === "user") {
    if (!audience.userId) return [];
    const { data } = await supabaseAdmin.auth.admin.getUserById(audience.userId);
    push(audience.userId, data?.user?.email ?? null);
    return out;
  }

  if (audience.type === "admins") {
    const { data } = await supabaseAdmin
      .from("user_roles")
      .select("user_id, role")
      .in("role", ["admin", "owner"]);
    for (const row of (data as unknown as { user_id: string }[] | null) ?? []) {
      const { data: u } = await supabaseAdmin.auth.admin.getUserById(row.user_id);
      push(row.user_id, u?.user?.email ?? null);
    }
    return out;
  }

  for (let page = 1; page <= 40; page += 1) {
    const { data } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 200 });
    const users = data?.users ?? [];
    for (const u of users) push(u.id, u.email);
    if (users.length < 200) break;
  }
  return out;
}

const BATCH = 25;
const LOCK_MINUTES = 5;

/**
 * Processa disparos server-side: lote limitado, trava de execução única,
 * cada destinatário marcado individualmente (retomada segura).
 */
export async function processMailCampaigns(): Promise<{
  campaigns: number;
  sent: number;
  failed: number;
}> {
  const nowIso = new Date().toISOString();
  const { data: pending } = await supabaseAdmin
    .from("mail_campaigns")
    .select("id, subject, content, status, scheduled_at, locked_until")
    .in("status", ["queued", "sending", "scheduled"])
    .order("created_at", { ascending: true })
    .limit(5);

  let campaigns = 0;
  let sent = 0;
  let failed = 0;

  for (const row of (pending as unknown as {
    id: string;
    subject: string;
    content: string;
    status: string;
    scheduled_at: string | null;
    locked_until: string | null;
  }[] | null) ?? []) {
    if (row.status === "scheduled" && row.scheduled_at && row.scheduled_at > nowIso) continue;
    if (row.locked_until && row.locked_until > nowIso) continue;

    // Trava de execução única (condicional no banco).
    const lockUntil = new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString();
    const { data: locked } = await supabaseAdmin
      .from("mail_campaigns")
      .update({ status: "sending", locked_until: lockUntil } as never)
      .eq("id", row.id)
      .or(`locked_until.is.null,locked_until.lt.${nowIso}`)
      .select("id");
    if (!((locked as unknown as unknown[] | null)?.length)) continue;

    campaigns += 1;
    const { data: recipients } = await supabaseAdmin
      .from("mail_campaign_recipients")
      .select("id, email, attempts")
      .eq("campaign_id", row.id)
      .eq("status", "pending")
      .limit(BATCH);

    const html = renderOwnerEmail(row.subject, ownerContentToHtml(row.content));
    for (const r of (recipients as unknown as { id: string; email: string; attempts: number }[] | null) ?? []) {
      const result = await sendWithResend({
        to: r.email,
        subject: row.subject,
        html,
        identity: "default",
        replyTo: INBOUND_REPLY_ADDRESS(),
        label: "MAIL_CENTER_CAMPAIGN",
      });
      const attempts = r.attempts + 1;
      if (result.ok) {
        sent += 1;
        await supabaseAdmin
          .from("mail_campaign_recipients")
          .update({
            status: "sent",
            attempts,
            provider_message_id: result.id || null,
            sent_at: new Date().toISOString(),
          } as never)
          .eq("id", r.id);
      } else if (result.retryable && attempts < 3) {
        await supabaseAdmin
          .from("mail_campaign_recipients")
          .update({ attempts, error_message: result.error.slice(0, 300) } as never)
          .eq("id", r.id);
      } else {
        failed += 1;
        await supabaseAdmin
          .from("mail_campaign_recipients")
          .update({
            status: "failed",
            attempts,
            failed_at: new Date().toISOString(),
            error_message: result.error.slice(0, 300),
          } as never)
          .eq("id", r.id);
      }
    }

    await refreshCampaignCounters(row.id);
  }

  return { campaigns, sent, failed };
}

/** Recalcula contadores e conclui a campanha quando não há mais pendentes. */
export async function refreshCampaignCounters(campaignId: string) {
  const { data } = await supabaseAdmin
    .from("mail_campaign_recipients")
    .select("status")
    .eq("campaign_id", campaignId);
  const rows = (data as unknown as { status: string }[] | null) ?? [];
  const sent = rows.filter((r) => r.status === "sent").length;
  const failedCount = rows.filter((r) => r.status === "failed").length;
  const pending = rows.filter((r) => r.status === "pending").length;
  const done = pending === 0;
  const status = done
    ? failedCount === 0
      ? "completed"
      : sent === 0
        ? "failed"
        : "completed_with_failures"
    : "sending";
  await supabaseAdmin
    .from("mail_campaigns")
    .update({
      recipient_count: rows.length,
      sent_count: sent,
      failed_count: failedCount,
      status,
      locked_until: null,
      ...(done ? { sent_at: new Date().toISOString() } : {}),
    } as never)
    .eq("id", campaignId);
}

/* --------------------------- Inbound (eventos) ----------------------------- */

export type InboundEventInput = {
  eventId: string;
  eventType: string;
  from: string;
  fromName?: string | null;
  to: string;
  toAll?: string[];
  subject?: string | null;
  text?: string | null;
  html?: string | null;
  messageId?: string | null;
  inReplyTo?: string | null;
  references?: string | null;
  receivedAt?: string | null;
};

const INBOUND_MAX_ATTEMPTS = 3;

/**
 * Grava o evento cru e devolve imediatamente (resposta rápida ao provedor).
 * Idempotente pelo event_id: reenvio não cria registro novo.
 */
export async function recordInboundEvent(
  input: InboundEventInput,
): Promise<{ recorded: boolean; duplicate: boolean }> {
  const { error } = await supabaseAdmin.from("email_inbound_events").insert({
    event_id: input.eventId,
    event_type: input.eventType || "email.received",
    message_id: norm(input.messageId) || null,
    from_email: input.from,
    from_name: input.fromName ?? null,
    to_emails: input.toAll?.length ? input.toAll : [input.to],
    subject: input.subject?.trim() || "",
    received_at: input.receivedAt ?? new Date().toISOString(),
    status: "pending",
    payload: {
      to: input.to,
      text: input.text ?? null,
      html: input.html ?? null,
      inReplyTo: input.inReplyTo ?? null,
      references: input.references ?? null,
    },
  } as never);

  if (error) {
    if (String((error as { code?: string }).code) === "23505") {
      return { recorded: false, duplicate: true };
    }
    throw new Error(`MAIL_INBOUND_RECORD_FAILED: ${error.message}`);
  }
  return { recorded: true, duplicate: false };
}

type InboundRow = {
  id: string;
  event_id: string;
  event_type: string;
  message_id: string | null;
  from_email: string;
  from_name: string | null;
  to_emails: string[] | null;
  subject: string | null;
  attempts: number;
  payload: {
    to?: string;
    text?: string | null;
    html?: string | null;
    inReplyTo?: string | null;
    references?: string | null;
  } | null;
};

async function processInboundRow(row: InboundRow) {
  const payload = row.payload ?? {};
  const to = norm(payload.to) || norm(row.to_emails?.[0]) || INBOUND_REPLY_ADDRESS();
  try {
    if (row.event_type && !/received|inbound/i.test(row.event_type)) {
      await supabaseAdmin
        .from("email_inbound_events")
        .update({
          status: "ignored",
          attempts: row.attempts + 1,
          processed_at: new Date().toISOString(),
        } as never)
        .eq("id", row.id);
      return { processed: false, ignored: true };
    }

    const result = await storeInboundMessage({
      from: row.from_email,
      fromName: row.from_name,
      to,
      subject: row.subject ?? "",
      text: payload.text ?? null,
      html: payload.html ?? null,
      messageId: row.message_id,
      inReplyTo: payload.inReplyTo ?? null,
      references: payload.references ?? null,
    });

    await supabaseAdmin
      .from("email_inbound_events")
      .update({
        status: result.duplicate ? "duplicate" : "processed",
        attempts: row.attempts + 1,
        error: null,
        thread_id: result.threadId ?? null,
        processed_at: new Date().toISOString(),
      } as never)
      .eq("id", row.id);

    console.info(
      "[mail-center] inbound event=%s stored=%s duplicate=%s",
      row.event_id,
      String(result.stored),
      String(Boolean(result.duplicate)),
    );
    return { processed: result.stored, ignored: false };
  } catch (error) {
    const attempts = row.attempts + 1;
    const message = (error as Error).message.slice(0, 500);
    await supabaseAdmin
      .from("email_inbound_events")
      .update({
        status: attempts >= INBOUND_MAX_ATTEMPTS ? "failed" : "pending",
        attempts,
        error: message,
      } as never)
      .eq("id", row.id);
    console.error("[mail-center] inbound event=%s erro=%s", row.event_id, message);
    return { processed: false, ignored: false, failed: true };
  }
}

/** Processa a fila de eventos recebidos (chamado pelo cron do Mail Center). */
export async function processInboundEvents(limit = 50) {
  const { data } = await supabaseAdmin
    .from("email_inbound_events")
    .select("id, event_id, event_type, message_id, from_email, from_name, to_emails, subject, attempts, payload")
    .eq("status", "pending")
    .lt("attempts", INBOUND_MAX_ATTEMPTS)
    .order("received_at", { ascending: true })
    .limit(limit);

  const rows = (data as unknown as InboundRow[] | null) ?? [];
  let stored = 0;
  let failed = 0;
  for (const row of rows) {
    const r = await processInboundRow(row);
    if (r.processed) stored += 1;
    if ((r as { failed?: boolean }).failed) failed += 1;
  }
  return { inboundProcessed: rows.length, inboundStored: stored, inboundFailed: failed };
}

/** Reprocessa manualmente um evento (usado pelo painel do proprietário). */
export async function reprocessInboundEvent(id: string) {
  const { data } = await supabaseAdmin
    .from("email_inbound_events")
    .select("id, event_id, event_type, message_id, from_email, from_name, to_emails, subject, attempts, payload")
    .eq("id", id)
    .maybeSingle();
  const row = data as unknown as InboundRow | null;
  if (!row) throw new Error("INBOUND_EVENT_NOT_FOUND");
  await supabaseAdmin
    .from("email_inbound_events")
    .update({ attempts: 0, error: null, status: "pending" } as never)
    .eq("id", id);
  return processInboundRow({ ...row, attempts: 0 });
}
