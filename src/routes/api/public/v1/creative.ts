import { createFileRoute } from "@tanstack/react-router";

/**
 * DESCONTINUADO — Fase 2 da migração para Render Jobs.
 * O pipeline síncrono legado (creative-engine.server) foi removido.
 * Clientes externos devem migrar para o Render Service (fila via
 * `enqueueRenderJob` / endpoints /api/public/v1/render/*).
 */

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, x-api-key",
  "Access-Control-Max-Age": "86400",
};

const GONE_BODY = {
  error: "endpoint_deprecated",
  message:
    "Este endpoint foi descontinuado. Utilize o novo pipeline de Render Jobs.",
  migration: {
    enqueue: "chame enqueueRenderJob no app ou integre-se ao Render Service",
    poll: "consulte o job via getRenderJob até state=FINISHED",
  },
};

export const Route = createFileRoute("/api/public/v1/creative")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      POST: async () =>
        new Response(JSON.stringify(GONE_BODY), {
          status: 410,
          headers: { "Content-Type": "application/json", ...CORS },
        }),
    },
  },
});
