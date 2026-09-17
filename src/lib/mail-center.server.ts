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
 * Endereço que recebe respostas. O MX de inbound do provedor fica no
 * subdomínio `enviar.` (registro criado no DNS), então respostas só chegam
 * a <local>@enviar.<domínio>. Configurável por EMAIL_INBOUND_ADDRESS.
 */
export const INBOUND_REPLY_ADDRESS = (): string => {
  const configured = process.env["EMAIL_INBOUND_ADDRESS"];
  if (configured) return configured.trim().toLowerCase();
  const official = OFFICIAL_ADDRESS();
  const at = official.lastIndexOf("@");
  if (at <= 0) return official;
  return `${official.slice(0, at)}@enviar.${official.slice(at + 1)}`;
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
    identity: "support",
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
