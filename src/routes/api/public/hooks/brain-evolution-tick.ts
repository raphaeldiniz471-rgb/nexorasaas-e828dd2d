/**
 * FASE 5 — Cron endpoint: executa candidatos pending do Brain Evolution.
 * Autenticação via apikey (Supabase anon).
 */
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/brain-evolution-tick")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apikey = request.headers.get("apikey") ?? request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
        const expected = process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_ANON_KEY;
        if (!apikey || !expected || apikey !== expected) {
          return new Response(JSON.stringify({ error: "unauthorized" }), {
            status: 401,
            headers: { "Content-Type": "application/json" },
          });
        }
        try {
          const { runPendingSimulations } = await import("@/lib/brain-evolution-simulator.server");
          const { generateEvolutionCandidates } = await import("@/lib/brain-evolution.server");
          await generateEvolutionCandidates().catch(() => undefined);
          const result = await runPendingSimulations(10);
          return new Response(JSON.stringify({ ok: true, ...result }), {
            headers: { "Content-Type": "application/json" },
          });
        } catch (err) {
          return new Response(
            JSON.stringify({ ok: false, error: (err as Error)?.message }),
            { status: 500, headers: { "Content-Type": "application/json" } },
          );
        }
      },
    },
  },
});
