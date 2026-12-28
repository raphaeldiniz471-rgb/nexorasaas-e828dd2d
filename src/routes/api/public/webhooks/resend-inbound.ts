/**
 * Recebimento de e-mails do endereço oficial da Nexora.
 * Webhook do provedor atual (Resend), com verificação de assinatura.
 */
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/webhooks/resend-inbound")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { handleResendInbound } = await import("@/lib/mail-inbound-webhook.server");
        return handleResendInbound(request);
      },
    },
  },
});
