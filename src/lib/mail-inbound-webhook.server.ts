/**
 * Recebimento de e-mails (inbound) do provedor atual — SERVER ONLY.
 * Verificação de assinatura obrigatória: sem assinatura válida nada entra
 * no banco. O handler apenas persiste o evento e devolve 200 rápido; o
 * processamento acontece na fila do Mail Center.
 */
import { createHmac, timingSafeEqual } from "crypto";

function verifySignature(secret: string, headers: Headers, body: string): boolean {
  const id = headers.get("svix-id") ?? headers.get("webhook-id");
  const timestamp = headers.get("svix-timestamp") ?? headers.get("webhook-timestamp");
  const signature = headers.get("svix-signature") ?? headers.get("webhook-signature");
  if (!id || !timestamp || !signature) return false;

  // Janela de 5 minutos contra reenvio antigo.
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > 300) return false;

  const key = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  const expected = createHmac("sha256", key.length ? key : Buffer.from(secret))
    .update(`${id}.${timestamp}.${body}`)
    .digest("base64");

  return signature
    .split(" ")
    .map((part) => part.split(",").pop() ?? "")
    .some((candidate) => {
      const a = Buffer.from(candidate);
      const b = Buffer.from(expected);
      return a.length === b.length && timingSafeEqual(a, b);
    });
}

type InboundHeaders = Array<{ name?: string; value?: string }> | Record<string, string> | undefined;

type InboundPayload = {
  type?: string;
  created_at?: string;
  data?: {
    from?: string | { address?: string; name?: string };
    to?: string | string[];
    subject?: string;
    text?: string;
    html?: string;
    message_id?: string;
    created_at?: string;
    headers?: InboundHeaders;
  };
};

function headerValue(headers: InboundHeaders, name: string): string | null {
  if (!headers) return null;
  const wanted = name.toLowerCase();
  if (Array.isArray(headers)) {
    const found = headers.find((h) => (h.name ?? "").toLowerCase() === wanted);
    return found?.value ?? null;
  }
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === wanted) return value;
  }
  return null;
}

const json = (payload: unknown, status = 200) =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });

export async function handleResendInbound(request: Request): Promise<Response> {
  const secret = process.env["RESEND_INBOUND_SECRET"];
  const body = await request.text();

  if (!secret) {
    console.error("[mail-center] inbound sem RESEND_INBOUND_SECRET configurado");
    return json({ error: "inbound_not_configured" }, 503);
  }
  if (!verifySignature(secret, request.headers, body)) {
    console.error("[mail-center] inbound com assinatura inválida");
    return json({ error: "invalid_signature" }, 401);
  }

  let payload: InboundPayload;
  try {
    payload = JSON.parse(body) as InboundPayload;
  } catch {
    return json({ error: "invalid_json" }, 400);
  }

  const data = payload.data ?? {};
  const type = payload.type ?? "email.received";

  if (!/received|inbound/i.test(type)) {
    // Outros eventos do provedor (entrega, bounce) não pertencem ao inbound.
    return json({ ok: true, ignored: type });
  }

  const rawFrom = typeof data.from === "string" ? data.from : data.from?.address ?? "";
  const emailMatch = rawFrom.match(/<([^>]+)>/);
  const from = (emailMatch ? emailMatch[1] : rawFrom).trim().toLowerCase();
  const fromName =
    (typeof data.from === "string"
      ? rawFrom.replace(/<[^>]+>/, "").replace(/"/g, "").trim()
      : data.from?.name) || null;
  const recipients = (Array.isArray(data.to) ? data.to : [data.to ?? ""])
    .map((v) => (v ?? "").trim().toLowerCase())
    .filter(Boolean);
  const to = recipients[0] ?? "";

  if (!from || !to) return json({ error: "missing_participants" }, 400);

  const providerMessageId = data.message_id ?? headerValue(data.headers, "message-id");
  const eventId =
    request.headers.get("svix-id") ??
    request.headers.get("webhook-id") ??
    providerMessageId ??
    `${from}|${to}|${data.subject ?? ""}`;

  try {
    const { recordInboundEvent } = await import("@/lib/mail-center.server");
    const result = await recordInboundEvent({
      eventId,
      eventType: type,
      from,
      fromName,
      to,
      toAll: recipients,
      subject: data.subject ?? "",
      text: data.text ?? null,
      html: data.html ?? null,
      messageId: providerMessageId,
      inReplyTo: headerValue(data.headers, "in-reply-to"),
      references: headerValue(data.headers, "references"),
      receivedAt: data.created_at ?? payload.created_at ?? null,
    });
    console.info(
      "[mail-center] inbound recebido event=%s recorded=%s duplicate=%s",
      eventId,
      String(result.recorded),
      String(result.duplicate),
    );
    return json({ ok: true, ...result });
  } catch (error) {
    console.error("[mail-center] falha no inbound: %s", (error as Error).message);
    return json({ error: "processing_failed" }, 500);
  }
}
