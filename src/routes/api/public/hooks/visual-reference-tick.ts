/**
 * Hook público para expansão automática do Banco Visual (pg_cron).
 * Protegido por NEXORA_RENDER_SECRET.
 */
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/visual-reference-tick")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = request.headers.get("x-nexora-secret");
        if (!secret || secret !== process.env.NEXORA_RENDER_SECRET) {
          return new Response("unauthorized", { status: 401 });
        }
        try {
          const { runLibraryTick } = await import("@/lib/visual-reference-bank.server");
          const out = await runLibraryTick();
          return new Response(JSON.stringify({ ok: true, ...out }), {
            headers: { "Content-Type": "application/json" },
          });
        } catch (e) {
          return new Response(
            JSON.stringify({ ok: false, error: (e as Error).message }),
            { status: 500, headers: { "Content-Type": "application/json" } },
          );
        }
      },
    },
  },
});
