/**
 * Processamento server-side dos disparos do Nexora Mail Center.
 * Lote limitado, trava de execução única e retomada segura.
 * Protegido pelo mesmo segredo da fila de e-mails.
 */
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/mail-center-dispatch")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token =
          request.headers.get("x-email-queue-secret") ??
          request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ??
          request.headers.get("apikey");
        const accepted = [
          process.env["EMAIL_QUEUE_SECRET"],
          process.env["SUPABASE_PUBLISHABLE_KEY"],
        ].filter(Boolean) as string[];
        if (!token || !accepted.includes(token)) {
          return new Response(JSON.stringify({ error: "unauthorized" }), {
            status: 401,
            headers: { "Content-Type": "application/json" },
          });
        }

        const { processMailCampaigns, processInboundEvents } = await import(
          "@/lib/mail-center.server"
        );
        try {
          const result = await processMailCampaigns();
          const inbound = await processInboundEvents();
          return new Response(JSON.stringify({ ok: true, ...result, ...inbound }), {
            headers: { "Content-Type": "application/json" },
          });

        } catch (error) {
          console.error("[mail-center] dispatch falhou: %s", (error as Error).message);
          return new Response(JSON.stringify({ error: "dispatch_failed" }), { status: 500 });
        }
      },
    },
  },
});
