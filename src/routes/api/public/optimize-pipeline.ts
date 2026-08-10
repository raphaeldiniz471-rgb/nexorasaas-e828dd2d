import { createFileRoute } from '@tanstack/react-router';
import { runSaasPipeline } from '@/lib/saas-pipeline.server';
import { supabaseAdmin } from '@/integrations/supabase/client.server';

export const Route = createFileRoute('/api/public/optimize-pipeline')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = await request.json();
          const { prompt, projectId, spec } = body;
          
          if (!prompt) return new Response('Prompt required', { status: 400 });

          const result = await runSaasPipeline(prompt, { ...spec, projectId });
          
          return new Response(JSON.stringify(result), {
            headers: { 'Content-Type': 'application/json' }
          });
        } catch (e) {
          return new Response(JSON.stringify({ error: (e as Error).message }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
          });
        }
      }
    }
  }
});
