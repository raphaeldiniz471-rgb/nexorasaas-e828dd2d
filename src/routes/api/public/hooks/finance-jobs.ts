/**
 * NEXORA FINANCE AI — rotina agendada.
 * Sincroniza conexões ativas, verifica orçamentos, processa eventos do
 * provedor e envia resumos semanais/mensais pela fila de e-mails existente.
 * Protegida pelo mesmo segredo das demais rotinas.
 */
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/finance-jobs")({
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

        try {
          const { runFinanceJobs } = await import("@/lib/finance/jobs.server");
          const result = await runFinanceJobs();
          return new Response(JSON.stringify({ ok: true, ...result }), {
            headers: { "Content-Type": "application/json" },
          });
        } catch (error) {
          console.error("[finance-ai] rotina falhou: %s", (error as Error).message);
          return new Response(JSON.stringify({ error: "finance_jobs_failed" }), { status: 500 });
        }
      },
    },
  },
});
