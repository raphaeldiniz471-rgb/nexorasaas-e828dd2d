import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

export const Route = createFileRoute("/api/public/automations/webhook/$id")({
  server: { handlers: {
    POST: async ({ request, params }) => {
      if (!z.string().uuid().safeParse(params.id).success) return Response.json({ error: "unauthorized" }, { status: 401 });
      const master = process.env["NEXORA_VAULT_MASTER_KEY"];
      if (!master) return Response.json({ error: "unavailable" }, { status: 503 });
      try {
        const { consumeRateLimit, rateSubject, tooManyRequests } = await import("@/lib/security/rate-limit.server");
        const limit = await consumeRateLimit("webhook", rateSubject(null));
        if (!limit.allowed) return tooManyRequests(limit);
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { receiveInboundWebhook, processInboundWebhook } = await import("@/lib/assistant/inbound-webhook.server");
        const receipt = await receiveInboundWebhook(supabaseAdmin, params.id, request, master);
        if (receipt.accepted) {
          const { deferRequestWork } = await import("@/lib/request-lifecycle.server");
          await deferRequestWork(() => processInboundWebhook(supabaseAdmin, params.id, master));
        }
        return Response.json(receipt.accepted ? { accepted: true } : { error: "event_rejected" }, {
          status: receipt.status, headers: { "cache-control": "no-store", ...(receipt.status === 429 ? { "retry-after": "60" } : {}) },
        });
      } catch { return Response.json({ error: "unavailable" }, { status: 503, headers: { "cache-control": "no-store" } }); }
    },
  } },
});