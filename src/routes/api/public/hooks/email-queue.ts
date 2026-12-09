/**
 * Processamento server-side da fila de e-mails da Nexora.
 * Agenda os lembretes de renovação e envia os eventos pendentes.
 * Protegido por segredo próprio (EMAIL_QUEUE_SECRET).
 */
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/email-queue")({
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


        const { scheduleRenewalReminders } = await import("@/lib/email/renewal-scheduler.server");
        const { processEmailQueue } = await import("@/lib/email/engine.server");

        let schedule: Awaited<ReturnType<typeof scheduleRenewalReminders>> | { error: string };
        try {
          schedule = await scheduleRenewalReminders();
        } catch (error) {
          console.error("[email-queue] falha ao agendar lembretes", (error as Error).message);
          schedule = { error: "schedule_failed" };
        }

        const queue = await processEmailQueue(50);

        // Panorama diário do dono: só envia entre 9h e 11h59 de Brasília, uma vez por dia.
        let panorama: { sent: number; skipped: string | null } | { error: string };
        try {
          const { sendDailyOwnerPanorama } = await import("@/lib/jarvis/panorama.server");
          panorama = await sendDailyOwnerPanorama();
        } catch (error) {
          console.error("[email-queue] panorama do dono falhou", (error as Error).message);
          panorama = { error: "panorama_failed" };
        }

        return new Response(JSON.stringify({ ok: true, schedule, queue, panorama }, null, 2), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
