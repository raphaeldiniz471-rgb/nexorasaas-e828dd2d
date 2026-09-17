/**
 * Apelido do endpoint de recebimento (mesma verificação de assinatura).
 * Existe para aceitar configurações do provedor apontadas para /webhooks/resend.
 */
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/webhooks/resend")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { handleResendInbound } = await import("@/lib/mail-inbound-webhook.server");
        return handleResendInbound(request);
      },
    },
  },
});
