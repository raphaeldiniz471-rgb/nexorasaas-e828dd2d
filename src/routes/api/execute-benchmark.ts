import { createFileRoute } from '@tanstack/react-router';
import { runUniversalBenchmark } from '@/lib/universal-benchmark-test.server';

export const Route = createFileRoute('/api/execute-benchmark')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        // Simulação de middleware manual para endpoint público se necessário
        // Mas o runUniversalBenchmark já tem middleware de auth.
        // Para este teste benchmark, podemos querer disparar via browser logs.
        return new Response(JSON.stringify({ message: "Dispare via POST em /api/execute-benchmark com auth header ou via UI" }), {
           headers: { 'Content-Type': 'application/json' }
        });
      },
      POST: async ({ request }) => {
        // Este endpoint é para disparo via cURL/RedTeam se necessário.
        return new Response("Use a UI do Builder para disparar o benchmark oficial.", { status: 400 });
      }
    }
  }
});
