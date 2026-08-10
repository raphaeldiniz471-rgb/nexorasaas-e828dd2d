import { createFileRoute } from '@tanstack/react-router';
import { runP5E2ETest } from '../../lib/p5-e2e-test.server';

export const Route = createFileRoute('/api/execute-test')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        // Para o teste forensic, bypassamos o middleware requireSupabaseAuth se for local ou usamos context
        // Mas como runP5E2ETest usa requireSupabaseAuth, vamos chamar diretamente no runner local
        return new Response(JSON.stringify({ ok: true, message: "Use direct invocation" }));
      }
    }
  }
});
