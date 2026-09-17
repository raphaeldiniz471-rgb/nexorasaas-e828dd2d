/**
 * Recebimento de e-mails do endereço oficial da Nexora.
 * Webhook do provedor atual (Resend), com verificação de assinatura.
 * Sem assinatura válida nada entra no banco.
 */
import { createFileRoute } from "@tanstack/react-router";
import { createHmac, timingSafeEqual } from "crypto";

function verifySignature(
  secret: string,
  headers: Headers,
  body: string,
): boolean {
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

type InboundPayload = {
  type?: string;
  data?: {
    from?: string | { address?: string; name?: string };
    to?: string | string[];
    subject?: string;
    text?: string;
    html?: string;
    message_id?: string;
    headers?: Array<{ name?: string; value?: string }> | Record<string, string>;
  };
};

function headerValue(
  headers: InboundPayload["data"] extends undefined ? never : NonNullable<InboundPayload["data"]>["headers"],
  name: string,
): string | null {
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

export const Route = createFileRoute("/api/public/webhooks/resend-inbound")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["RESEND_INBOUND_SECRET"];
        const body = await request.text();

        if (!secret) {
          console.error("[mail-center] inbound sem RESEND_INBOUND_SECRET configurado");
          return new Response(JSON.stringify({ error: "inbound_not_configured" }), {
            status: 503,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (!verifySignature(secret, request.headers, body)) {
          console.error("[mail-center] inbound com assinatura inválida");
          return new Response(JSON.stringify({ error: "invalid_signature" }), {
            status: 401,
            headers: { "Content-Type": "application/json" },
          });
        }

        let payload: InboundPayload;
        try {
          payload = JSON.parse(body) as InboundPayload;
        } catch {
          return new Response(JSON.stringify({ error: "invalid_json" }), { status: 400 });
        }

        const data = payload.data ?? {};
        const type = payload.type ?? "email.received";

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

        if (!/received|inbound/i.test(type)) {
          // Outros eventos do provedor não pertencem ao inbound.
          return new Response(JSON.stringify({ ok: true, ignored: type }), {
            headers: { "Content-Type": "application/json" },
          });
        }
        if (!from || !to) {
          return new Response(JSON.stringify({ error: "missing_participants" }), { status: 400 });
        }

        const providerMessageId = data.message_id ?? headerValue(data.headers, "message-id");
        const eventId =
          request.headers.get("svix-id") ??
          request.headers.get("webhook-id") ??
          providerMessageId ??
          `${from}|${to}|${data.subject ?? ""}`;

        const { recordInboundEvent } = await import("@/lib/mail-center.server");
        try {
          // Resposta rápida: só persiste o evento; o processamento é assíncrono.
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
          });
          console.info(
            "[mail-center] inbound recebido event=%s recorded=%s duplicate=%s",
            eventId,
            String(result.recorded),
            String(result.duplicate),
          );
          return new Response(JSON.stringify({ ok: true, ...result }), {
            headers: { "Content-Type": "application/json" },
          });
        } catch (error) {
          console.error("[mail-center] falha no inbound: %s", (error as Error).message);
          return new Response(JSON.stringify({ error: "processing_failed" }), { status: 500 });
        }

      },
    },
  },
});
