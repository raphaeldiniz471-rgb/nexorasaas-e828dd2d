/**
 * NEXORA FINANCE AI — webhook do provedor bancário.
 * Assinatura obrigatória, proteção contra reenvio e processamento idempotente.
 */
import { createFileRoute } from "@tanstack/react-router";
import { createHmac, timingSafeEqual } from "crypto";

function validSignature(body: string, signature: string | null, secret: string): boolean {
  if (!signature) return false;
  const expected = createHmac("sha256", secret).update(body).digest("hex");
  const a = Buffer.from(signature.replace(/^sha256=/, "").trim());
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const Route = createFileRoute("/api/public/webhooks/banking")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["BANKING_WEBHOOK_SECRET"];
        if (!secret) return new Response("not configured", { status: 503 });

        const body = await request.text();
        const signature =
          request.headers.get("x-signature") ??
          request.headers.get("x-pluggy-signature") ??
          request.headers.get("x-webhook-signature");
        if (!validSignature(body, signature, secret)) {
          return new Response("invalid signature", { status: 401 });
        }

        let payload: Record<string, unknown>;
        try {
          payload = JSON.parse(body) as Record<string, unknown>;
        } catch {
          return new Response("invalid payload", { status: 400 });
        }

        const eventType = String(payload["event"] ?? payload["eventType"] ?? "unknown");
        const itemId = String(payload["itemId"] ?? payload["item_id"] ?? "");
        const eventId = String(payload["id"] ?? payload["eventId"] ?? `${eventType}:${itemId}:${Date.now()}`);

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const { data: conn } = await supabaseAdmin
          .from("financial_connections")
          .select("id, user_id")
          .eq("provider_item_id", itemId)
          .maybeSingle();

        const { error } = await supabaseAdmin.from("financial_sync_events").insert({
          user_id: conn?.user_id ?? null,
          connection_id: conn?.id ?? null,
          provider: "pluggy",
          event_id: eventId,
          event_type: eventType,
          status: "pending",
          payload: payload as never,
        });

        if (error && String(error.code) === "23505") {
          return new Response(JSON.stringify({ ok: true, duplicate: true }), {
            headers: { "Content-Type": "application/json" },
          });
        }
        if (error) {
          console.error("[banking-webhook] registro falhou:", error.message);
          return new Response("storage error", { status: 500 });
        }

        // Reconciliação automática: conclui a autorização sem o usuário
        // precisar informar nenhum identificador técnico.
        if (itemId) {
          const clientUserId = String(
            payload["clientUserId"] ?? payload["client_user_id"] ?? conn?.user_id ?? "",
          );
          if (clientUserId) {
            try {
              const { reconcileSessionByItem, runSync } = await import("@/lib/finance/connect.server");
              if (conn?.id) await runSync(supabaseAdmin as never, clientUserId, conn.id);
              else await reconcileSessionByItem(supabaseAdmin as never, { userId: clientUserId, itemId });
            } catch (e) {
              console.error("[banking-webhook] reconciliação falhou:", (e as Error).message);
            }
          }
        }

        return new Response(JSON.stringify({ ok: true, recorded: true }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
