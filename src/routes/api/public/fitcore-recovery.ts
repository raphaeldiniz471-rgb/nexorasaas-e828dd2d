import { createFileRoute } from '@tanstack/react-router';
import { recoverFitcoreProject } from '@/lib/fitcore-recovery.server';

export const Route = createFileRoute('/api/public/fitcore-recovery')({
  server: {
    handlers: {
      GET: async () => {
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
