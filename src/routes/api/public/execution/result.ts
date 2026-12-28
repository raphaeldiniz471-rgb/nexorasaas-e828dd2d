/** Resultado final do Node Execution Worker (idempotente). */
import { createFileRoute } from "@tanstack/react-router";
import { authorizeExecutionWorker, jsonResponse } from "./-_auth";

export const Route = createFileRoute("/api/public/execution/result")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = authorizeExecutionWorker(request);
        if (!auth.ok) return auth.response;
        const body = (await request.json().catch(() => ({}))) as any;
        const { executionId, workerId, status } = body ?? {};
        if (!executionId || !workerId) return jsonResponse({ error: "executionId/workerId obrigatórios" }, 400);
        if (!["SUCCEEDED", "FAILED", "UNSUPPORTED"].includes(status)) {
          return jsonResponse({ error: "status inválido" }, 400);
        }
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.rpc("nexora_finish_execution_job" as any, {
          _execution_id: executionId,
          _worker_id: workerId,
          _status: status,
          _result: body as any,
        } as any);
        if (error) return jsonResponse({ error: error.message }, 500);
        // false = já finalizado por outro worker: idempotente, não é erro.
        return jsonResponse({ finalized: Boolean(data), duplicate: !data });
      },
    },
  },
});
