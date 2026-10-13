import { createFileRoute } from '@tanstack/react-router';
import { recoverFitcoreProject } from '@/lib/fitcore-recovery.server';

export const Route = createFileRoute('/api/public/fitcore-recovery')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const secret = request.headers.get('x-nexora-secret');
        if (!secret || !process.env.NEXORA_RENDER_SECRET || secret !== process.env.NEXORA_RENDER_SECRET) {
          return new Response('Unauthorized', { status: 401 });
        }
        try {
          const result = await recoverFitcoreProject();
          return new Response(JSON.stringify({ ok: true, result }), {
            headers: { 'Content-Type': 'application/json' }
          });
        } catch (e) {
          return new Response(JSON.stringify({ ok: false, error: (e as Error).message }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
          });
        }
      }
    }
  }
});
