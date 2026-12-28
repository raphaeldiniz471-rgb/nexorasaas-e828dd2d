/**
 * Cron hook: dispara o seed diário dos cérebros da Nexora.
 * Autenticado por NEXORA_RENDER_SECRET no header `x-nexora-secret`.
 */
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/brain-seed-tick")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = request.headers.get("x-nexora-secret");
        if (!secret || secret !== process.env.NEXORA_RENDER_SECRET) {
          return new Response("Unauthorized", { status: 401 });
        }
        try {
          const { seedBrainKnowledge } = await import(
            "@/lib/brain-knowledge-seeder.server"
          );
          const stats = await seedBrainKnowledge();
          return Response.json({ ok: true, stats });
        } catch (e) {
          return Response.json(
            { ok: false, error: (e as Error).message },
            { status: 500 },
          );
        }
      },
    },
  },
});
