/**
 * NEXORA MAIL CENTER — API do proprietário.
 * Toda autorização é validada no servidor (papel de proprietário).
 */
import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";

async function owner(userId: string) {
  const { assertOwnerAccess } = await import("@/lib/owner-guard.server");
  await assertOwnerAccess(userId);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export const mailCenterAccess = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    try {
      await owner(context.userId);
      return { isOwner: true };
    } catch {
      return { isOwner: false };
    }
  });

/* ---------------------------------- Caixa --------------------------------- */

export type MailFolder =
  | "inbox"
  | "unread"
  | "read"
  | "starred"
  | "archived"
  | "sent"
  | "failed";

export const mailList = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { folder?: MailFolder; search?: string; limit?: number }) => d)
  .handler(async ({ context, data }) => {
    const db = await owner(context.userId);
    let q = db
      .from("mail_messages")
      .select(
        "id, thread_id, direction, sender_email, sender_name, recipient_email, subject, content_text, status, is_read, is_starred, is_archived, labels, received_at, sent_at, created_at",
      )
      .order("created_at", { ascending: false })
      .limit(Math.min(data.limit ?? 50, 200));

    const folder = data.folder ?? "inbox";
    if (folder === "sent") q = q.eq("direction", "outbound");
    else if (folder === "failed") q = q.eq("status", "failed");
    else if (folder === "starred") q = q.eq("is_starred", true);
    else if (folder === "archived") q = q.eq("is_archived", true);
    else {
      q = q.eq("direction", "inbound").eq("is_archived", false);
      if (folder === "unread") q = q.eq("is_read", false);
      if (folder === "read") q = q.eq("is_read", true);
    }

    const term = (data.search ?? "").trim();
    if (term) {
      q = q.or(
        `subject.ilike.%${term}%,sender_email.ilike.%${term}%,sender_name.ilike.%${term}%,content_text.ilike.%${term}%,recipient_email.ilike.%${term}%`,
      );
    }
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return { messages: rows ?? [] };
  });

export const mailThread = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { threadId: string }) => d)
  .handler(async ({ context, data }) => {
    const db = await owner(context.userId);
    const { data: thread } = await db
      .from("mail_threads")
      .select("id, subject, participants, status, last_message_at")
      .eq("id", data.threadId)
      .maybeSingle();
    const { data: messages } = await db
      .from("mail_messages")
      .select(
        "id, direction, sender_email, sender_name, recipient_email, subject, content_text, content_html, message_id, status, is_read, created_at, sent_at, received_at",
      )
      .eq("thread_id", data.threadId)
      .order("created_at", { ascending: true });
    return { thread: thread ?? null, messages: messages ?? [] };
  });

export const mailUpdateMessage = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator(
    (d: {
      id: string;
      is_read?: boolean;
      is_starred?: boolean;
      is_archived?: boolean;
      labels?: string[];
    }) => d,
  )
  .handler(async ({ context, data }) => {
    const db = await owner(context.userId);
    const patch: Record<string, unknown> = {};
    if (data.is_read !== undefined) patch["is_read"] = data.is_read;
    if (data.is_starred !== undefined) patch["is_starred"] = data.is_starred;
    if (data.is_archived !== undefined) patch["is_archived"] = data.is_archived;
    if (data.labels !== undefined) patch["labels"] = data.labels;
    const { error } = await db.from("mail_messages").update(patch as never).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const mailDeleteMessage = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ context, data }) => {
    const db = await owner(context.userId);
    const { error } = await db.from("mail_messages").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    const { auditMail } = await import("@/lib/mail-center.server");
    await auditMail(context.userId, "delete", "message", data.id);
    return { ok: true };
  });

/* --------------------------------- Envio ---------------------------------- */

export const mailSend = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator(
    (d: {
      to: string;
      subject: string;
      content: string;
      threadId?: string | null;
      inReplyTo?: string | null;
      references?: string | null;
      draftId?: string | null;
    }) => d,
  )
  .handler(async ({ context, data }) => {
    const db = await owner(context.userId);
    const to = data.to.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(to)) throw new Error("E-mail do destinatário inválido");
    if (!data.subject.trim()) throw new Error("Informe o assunto");
    const { sendOfficialMessage, auditMail } = await import("@/lib/mail-center.server");
    const result = await sendOfficialMessage({
      to,
      subject: data.subject,
      content: data.content,
      threadId: data.threadId ?? null,
      inReplyTo: data.inReplyTo ?? null,
      references: data.references ?? null,
    });
    if (data.draftId) await db.from("mail_drafts").delete().eq("id", data.draftId);
    await auditMail(context.userId, "send", "message", result.messageId, { to });
    if (!result.ok) throw new Error(result.error ?? "Falha ao enviar");
    return { ok: true, messageId: result.messageId };
  });

export const mailReply = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { messageId: string; content: string; subject?: string }) => d)
  .handler(async ({ context, data }) => {
    const db = await owner(context.userId);
    const { data: original } = await db
      .from("mail_messages")
      .select("id, thread_id, sender_email, subject, message_id, refs")
      .eq("id", data.messageId)
      .maybeSingle();
    const src = original as unknown as {
      thread_id: string | null;
      sender_email: string;
      subject: string;
      message_id: string | null;
      refs: string | null;
    } | null;
    if (!src) throw new Error("Mensagem não encontrada");
    const subject = (data.subject ?? "").trim() || (/^re:/i.test(src.subject) ? src.subject : `Re: ${src.subject}`);
    const { sendOfficialMessage, auditMail } = await import("@/lib/mail-center.server");
    const result = await sendOfficialMessage({
      to: src.sender_email,
      subject,
      content: data.content,
      threadId: src.thread_id,
      inReplyTo: src.message_id,
      references: [src.refs, src.message_id].filter(Boolean).join(" ") || null,
    });
    await auditMail(context.userId, "reply", "message", result.messageId, { to: src.sender_email });
    if (!result.ok) throw new Error(result.error ?? "Falha ao enviar resposta");
    return { ok: true };
  });

/* -------------------------------- Rascunhos ------------------------------- */

export const mailDrafts = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const db = await owner(context.userId);
    const { data } = await db
      .from("mail_drafts")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(100);
    return { drafts: data ?? [] };
  });

export const mailSaveDraft = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator(
    (d: {
      id?: string | null;
      recipient?: string | null;
      subject: string;
      content: string;
      threadId?: string | null;
      eventId?: string | null;
      audienceType?: string | null;
      audienceUserId?: string | null;
    }) => d,
  )
  .handler(async ({ context, data }) => {
    const db = await owner(context.userId);
    const row = {
      recipient: data.recipient ?? null,
      subject: data.subject,
      content: data.content,
      thread_id: data.threadId ?? null,
      event_id: data.eventId ?? null,
      audience_type: data.audienceType ?? null,
      audience_user_id: data.audienceUserId ?? null,
      created_by: context.userId,
    };
    if (data.id) {
      const { error } = await db.from("mail_drafts").update(row as never).eq("id", data.id);
      if (error) throw new Error(error.message);
      return { ok: true, id: data.id };
    }
    const { data: created, error } = await db
      .from("mail_drafts")
      .insert(row as never)
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { ok: true, id: (created as unknown as { id: string }).id };
  });

export const mailDeleteDraft = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ context, data }) => {
    const db = await owner(context.userId);
    await db.from("mail_drafts").delete().eq("id", data.id);
    return { ok: true };
  });

/* --------------------------------- Eventos -------------------------------- */

export const mailEvents = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const db = await owner(context.userId);
    const { data } = await db
      .from("mail_events")
      .select("*")
      .order("created_at", { ascending: true });
    return { events: data ?? [] };
  });

export const mailSaveEvent = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator(
    (d: {
      id?: string | null;
      name: string;
      category: string;
      description?: string | null;
      is_active?: boolean;
    }) => d,
  )
  .handler(async ({ context, data }) => {
    const db = await owner(context.userId);
    if (!data.name.trim()) throw new Error("Informe o nome do evento");
    const row = {
      name: data.name.trim(),
      category: data.category || "comunicado",
      description: data.description ?? null,
      is_active: data.is_active ?? true,
      created_by: context.userId,
    };
    const { auditMail } = await import("@/lib/mail-center.server");
    if (data.id) {
      const { error } = await db.from("mail_events").update(row as never).eq("id", data.id);
      if (error) throw new Error(error.message);
      await auditMail(context.userId, "update", "event", data.id, { name: row.name });
      return { ok: true, id: data.id };
    }
    const { data: created, error } = await db
      .from("mail_events")
      .insert(row as never)
      .select("id")
      .single();
    if (error) throw new Error(error.message.includes("duplicate") ? "Já existe um evento com esse nome" : error.message);
    const id = (created as unknown as { id: string }).id;
    await auditMail(context.userId, "create", "event", id, { name: row.name });
    return { ok: true, id };
  });

/* -------------------------------- Templates ------------------------------- */

export const mailTemplates = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const db = await owner(context.userId);
    const { data } = await db.from("mail_templates").select("*").order("name");
    return { templates: data ?? [] };
  });

export const mailSaveTemplate = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator(
    (d: { id?: string | null; name: string; category?: string | null; subject: string; content: string }) => d,
  )
  .handler(async ({ context, data }) => {
    const db = await owner(context.userId);
    if (!data.name.trim()) throw new Error("Informe o nome do modelo");
    const row = {
      name: data.name.trim(),
      category: data.category ?? null,
      subject: data.subject,
      content: data.content,
      created_by: context.userId,
    };
    const { auditMail } = await import("@/lib/mail-center.server");
    if (data.id) {
      const { error } = await db.from("mail_templates").update(row as never).eq("id", data.id);
      if (error) throw new Error(error.message);
      return { ok: true, id: data.id };
    }
    const { data: created, error } = await db
      .from("mail_templates")
      .insert(row as never)
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    const id = (created as unknown as { id: string }).id;
    await auditMail(context.userId, "create", "template", id, { name: row.name });
    return { ok: true, id };
  });

export const mailDeleteTemplate = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ context, data }) => {
    const db = await owner(context.userId);
    await db.from("mail_templates").delete().eq("id", data.id);
    return { ok: true };
  });

/* -------------------------------- Disparos -------------------------------- */

export const mailAudiencePreview = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { audienceType: "all" | "user" | "admins"; audienceUserId?: string | null }) => d)
  .handler(async ({ context, data }) => {
    await owner(context.userId);
    const { resolveAudience } = await import("@/lib/mail-center.server");
    const list = await resolveAudience({ type: data.audienceType, userId: data.audienceUserId ?? null });
    return { count: list.length, sample: list.slice(0, 5).map((r) => r.email) };
  });

export const mailSearchUsers = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { query: string }) => d)
  .handler(async ({ context, data }) => {
    const db = await owner(context.userId);
    const term = data.query.trim().toLowerCase();
    if (term.length < 2) return { users: [] };
    const { data: page } = await db.auth.admin.listUsers({ page: 1, perPage: 200 });
    const users = (page?.users ?? [])
      .filter((u) => (u.email ?? "").toLowerCase().includes(term))
      .slice(0, 20)
      .map((u) => ({ id: u.id, email: u.email ?? "" }));
    return { users };
  });

export const mailCampaigns = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const db = await owner(context.userId);
    const { data, error } = await db
      .from("mail_campaigns")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);

    type CampaignRow = Record<string, string | number | boolean | null | string[]> & {
      event_id?: string | null;
    };
    const rows = (data ?? []) as unknown as CampaignRow[];
    const eventIds = [...new Set(rows.map((row) => row.event_id).filter((id): id is string => Boolean(id)))];
    const events = eventIds.length
      ? await db.from("mail_events").select("id, name").in("id", eventIds)
      : { data: [], error: null };
    if (events.error) throw new Error(events.error.message);
    const names = new Map(
      ((events.data ?? []) as unknown as { id: string; name: string }[]).map((event) => [event.id, event.name]),
    );
    return {
      campaigns: rows.map((row) => ({
        ...row,
        mail_events: row.event_id ? { name: names.get(row.event_id) ?? "Evento removido" } : null,
      })),
    };
  });

export const mailCampaignDetail = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ context, data }) => {
    const db = await owner(context.userId);
    const { data: campaign } = await db
      .from("mail_campaigns")
      .select("*, mail_events(name)")
      .eq("id", data.id)
      .maybeSingle();
    const { data: recipients } = await db
      .from("mail_campaign_recipients")
      .select("email, status, provider_message_id, sent_at, failed_at, error_message")
      .eq("campaign_id", data.id)
      .order("email")
      .limit(500);
    return { campaign: campaign ?? null, recipients: recipients ?? [] };
  });

export const mailCampaignCreate = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator(
    (d: {
      eventId?: string | null;
      subject: string;
      content: string;
      audienceType: "all" | "user" | "admins";
      audienceUserId?: string | null;
      mode: "now" | "schedule" | "draft";
      scheduledAt?: string | null;
      draftId?: string | null;
    }) => d,
  )
  .handler(async ({ context, data }) => {
    const db = await owner(context.userId);
    if (!data.subject.trim()) throw new Error("Informe o assunto");
    if (!data.content.trim()) throw new Error("Escreva a mensagem");
    if (data.mode === "schedule" && !data.scheduledAt) throw new Error("Informe data e horário");

    const status =
      data.mode === "draft" ? "draft" : data.mode === "schedule" ? "scheduled" : "queued";

    const { data: created, error } = await db
      .from("mail_campaigns")
      .insert({
        event_id: data.eventId ?? null,
        subject: data.subject,
        content: data.content,
        audience_type: data.audienceType,
        audience_user_id: data.audienceUserId ?? null,
        created_by: context.userId,
        status,
        scheduled_at: data.mode === "schedule" ? new Date(data.scheduledAt!).toISOString() : null,
      } as never)
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    const id = (created as unknown as { id: string }).id;

    const { resolveAudience, processMailCampaigns, auditMail } = await import(
      "@/lib/mail-center.server"
    );
    let count = 0;
    if (status !== "draft") {
      const list = await resolveAudience({
        type: data.audienceType,
        userId: data.audienceUserId ?? null,
      });
      const seen = new Set<string>();
      const unique = list.filter((r) => {
        const k = String(r.email || "").trim().toLowerCase();
        if (!k || seen.has(k)) return false;
        seen.add(k);
        return true;
      });
      count = 0;
      for (let i = 0; i < unique.length; i += 500) {
        const chunk = unique.slice(i, i + 500).map((r) => ({
          campaign_id: id,
          user_id: r.userId,
          email: String(r.email).trim().toLowerCase(),
        }));
        const { error: recErr } = await db.from("mail_campaign_recipients").insert(chunk as never);
        if (recErr) {
          await db.from("mail_campaigns").update({ status: "failed", recipient_count: count } as never).eq("id", id);
          throw new Error(`Falha ao salvar destinatários: ${recErr.message}`);
        }
        count += chunk.length;
      }
      await db.from("mail_campaigns").update({ recipient_count: count } as never).eq("id", id);
    }
    if (data.draftId) await db.from("mail_drafts").delete().eq("id", data.draftId);
    await auditMail(context.userId, "create", "campaign", id, {
      subject: data.subject,
      audience: data.audienceType,
      status,
      recipients: count,
    });

    if (status === "queued") await processMailCampaigns();
    return { ok: true, id, recipientCount: count };
  });

export const mailCampaignTest = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { subject: string; content: string }) => d)
  .handler(async ({ context }) => {
    await owner(context.userId);
    return { ok: true, to: context.claims.email ?? null };
  });

export const mailCampaignSendTest = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { subject: string; content: string }) => d)
  .handler(async ({ context, data }) => {
    await owner(context.userId);
    const email = (context.claims as { email?: string }).email;
    if (!email) throw new Error("Conta sem e-mail para o teste");
    const { sendOfficialMessage } = await import("@/lib/mail-center.server");
    const result = await sendOfficialMessage({
      to: email,
      subject: data.subject || "(teste sem assunto)",
      content: data.content,
      label: "MAIL_CENTER_TEST",
    });
    if (!result.ok) throw new Error(result.error ?? "Falha ao enviar teste");
    return { ok: true, to: email };
  });

export const mailCampaignCancel = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ context, data }) => {
    const db = await owner(context.userId);
    const { data: rows, error } = await db
      .from("mail_campaigns")
      .update({ status: "cancelled", locked_until: null } as never)
      .eq("id", data.id)
      .in("status", ["draft", "scheduled", "queued"])
      .select("id");
    if (error) throw new Error(error.message);
    if (!((rows as unknown as unknown[] | null)?.length)) throw new Error("Este disparo já saiu da fila");
    await db
      .from("mail_campaign_recipients")
      .update({ status: "cancelled" } as never)
      .eq("campaign_id", data.id)
      .eq("status", "pending");
    const { auditMail } = await import("@/lib/mail-center.server");
    await auditMail(context.userId, "cancel", "campaign", data.id);
    return { ok: true };
  });

export const mailCampaignUpdate = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator(
    (d: { id: string; subject?: string; content?: string; scheduledAt?: string | null }) => d,
  )
  .handler(async ({ context, data }) => {
    const db = await owner(context.userId);
    const patch: Record<string, unknown> = {};
    if (data.subject !== undefined) patch["subject"] = data.subject;
    if (data.content !== undefined) patch["content"] = data.content;
    if (data.scheduledAt !== undefined) {
      patch["scheduled_at"] = data.scheduledAt ? new Date(data.scheduledAt).toISOString() : null;
    }
    const { data: rows, error } = await db
      .from("mail_campaigns")
      .update(patch as never)
      .eq("id", data.id)
      .in("status", ["draft", "scheduled"])
      .select("id");
    if (error) throw new Error(error.message);
    if (!((rows as unknown as unknown[] | null)?.length)) throw new Error("Só é possível editar disparos ainda não enviados");
    return { ok: true };
  });

/* -------------------------- Métricas e configuração ----------------------- */

export const mailMetrics = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const db = await owner(context.userId);
    const { data: campaigns } = await db
      .from("mail_campaigns")
      .select("recipient_count, sent_count, failed_count, status");
    const { data: messages } = await db.from("mail_messages").select("direction, status, is_read");
    const camp = (campaigns as unknown as {
      recipient_count: number;
      sent_count: number;
      failed_count: number;
      status: string;
    }[] | null) ?? [];
    const msgs = (messages as unknown as { direction: string; status: string; is_read: boolean }[] | null) ?? [];
    const { data: transactional } = await db.from("email_events").select("status");
    const tx = (transactional as unknown as { status: string }[] | null) ?? [];
    return {
      campaigns: {
        total: camp.length,
        recipients: camp.reduce((a, c) => a + c.recipient_count, 0),
        sent: camp.reduce((a, c) => a + c.sent_count, 0),
        failed: camp.reduce((a, c) => a + c.failed_count, 0),
      },
      messages: {
        received: msgs.filter((m) => m.direction === "inbound").length,
        unread: msgs.filter((m) => m.direction === "inbound" && !m.is_read).length,
        sent: msgs.filter((m) => m.direction === "outbound" && m.status === "sent").length,
        failed: msgs.filter((m) => m.status === "failed").length,
      },
      transactional: {
        sent: tx.filter((t) => t.status === "sent").length,
        pending: tx.filter((t) => t.status === "pending").length,
        failed: tx.filter((t) => t.status === "failed").length,
      },
      note: "Aberturas e cliques não são registrados: o provedor atual não envia esses dados para esta conta.",
    };
  });

export const mailSettings = createServerFn({ method: "GET" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    await owner(context.userId);
    const { senderAddress } = await import("@/lib/email/resend.server");
    const { INBOUND_REPLY_ADDRESS } = await import("@/lib/mail-center.server");
    return {
      provider: "resend",
      officialAddress: senderAddress(),
      providerConfigured: Boolean(process.env["RESEND_API_KEY"]),
      inboundConfigured: Boolean(process.env["RESEND_INBOUND_SECRET"]),
      inboundAddress: INBOUND_REPLY_ADDRESS(),
      inboundEndpoint: "/api/public/webhooks/resend-inbound",
      dispatchEndpoint: "/api/public/hooks/mail-center-dispatch",

    };
  });

/* --------------------------- Inbound (eventos) ----------------------------- */

export const mailInboundEvents = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { status?: string; search?: string; limit?: number }) => d)
  .handler(async ({ context, data }) => {
    const db = await owner(context.userId);
    let query = db
      .from("email_inbound_events")
      .select(
        "id, event_id, event_type, message_id, from_email, from_name, to_emails, subject, received_at, status, attempts, error, thread_id, processed_at",
      )
      .order("received_at", { ascending: false })
      .limit(Math.min(Math.max(data.limit ?? 100, 1), 200));

    if (data.status && data.status !== "all") query = query.eq("status", data.status);
    const term = data.search?.trim();
    if (term) query = query.or(`from_email.ilike.%${term}%,subject.ilike.%${term}%`);

    const { data: rows, error } = await query;
    if (error) throw new Error(error.message);
    return { events: rows ?? [] };
  });

export const mailReprocessInboundEvent = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ context, data }) => {
    await owner(context.userId);
    const { reprocessInboundEvent, auditMail } = await import("@/lib/mail-center.server");
    const result = await reprocessInboundEvent(data.id);
    await auditMail(context.userId, "mail.inbound.reprocess", "email_inbound_events", data.id, {
      processed: result.processed,
    });
    return { ok: true, ...result };
  });
