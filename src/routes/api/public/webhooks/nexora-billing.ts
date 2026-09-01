/**
 * Webhook de billing da Nexora (Mercado Pago).
 *
 * Confirma pagamento SOMENTE após validar a assinatura HMAC do provedor.
 * Idempotente: o mesmo evento nunca é processado duas vezes.
 */
import { createFileRoute } from "@tanstack/react-router";
import { createHmac, timingSafeEqual } from "crypto";

function verifySignature(request: Request, dataId: string | null) {
  const secret = process.env["MP_WEBHOOK_SECRET"];
  if (!secret) return { ok: false as const, reason: "secret_not_configured" };
  const sig = request.headers.get("x-signature");
  const reqId = request.headers.get("x-request-id");
  if (!sig || !reqId || !dataId) return { ok: false as const, reason: "missing_signature" };
  const parts = Object.fromEntries(sig.split(",").map((p) => p.trim().split("=") as [string, string]));
  const ts = parts["ts"];
  const v1 = parts["v1"];
  if (!ts || !v1) return { ok: false as const, reason: "missing_signature" };
  const age = Math.abs(Date.now() / 1000 - Number(ts) / 1000);
  if (!Number.isFinite(age) || age > 300) return { ok: false as const, reason: "stale_signature" };
  const manifest = `id:${dataId};request-id:${reqId};ts:${ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest("hex");
  try {
    const a = Buffer.from(v1, "hex");
    const b = Buffer.from(expected, "hex");
    if (a.length !== b.length) return { ok: false as const, reason: "invalid_signature" };
    return timingSafeEqual(a, b) ? { ok: true as const } : { ok: false as const, reason: "invalid_signature" };
  } catch {
    return { ok: false as const, reason: "invalid_signature" };
  }
}

export const Route = createFileRoute("/api/public/webhooks/nexora-billing")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const raw = await request.text();
        let payload: Record<string, unknown> = {};
        try {
          payload = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
        } catch {
          return new Response("invalid_json", { status: 400 });
        }
        const url = new URL(request.url);
        const type =
          (payload["type"] as string) ||
          (payload["topic"] as string) ||
          String(payload["action"] ?? "").split(".")[0] ||
          url.searchParams.get("type") ||
          url.searchParams.get("topic") ||
          "";
        const dataId =
          ((payload["data"] as { id?: string | number } | undefined)?.id as string | undefined) ??
          url.searchParams.get("data.id") ??
          url.searchParams.get("id") ??
          null;

        const verified = verifySignature(request, dataId ? String(dataId) : null);
        if (!verified.ok) {
          console.error(`[billing-webhook] rejeitado: ${verified.reason}`);
          return new Response(verified.reason, { status: 401 });
        }
        if (!dataId || !type) return new Response("ok");

        const eventId = String(payload["id"] ?? `${type}:${dataId}`);
        try {
          const { processProviderEvent } = await import("@/lib/billing/subscription.server");
          const result = await processProviderEvent({
            eventId,
            type,
            resourceId: String(dataId),
            payload,
          });
          return Response.json(result);
        } catch (error) {
          console.error("[billing-webhook] falha:", (error as Error).message);
          return new Response("processing_error", { status: 500 });
        }
      },
    },
  },
});
