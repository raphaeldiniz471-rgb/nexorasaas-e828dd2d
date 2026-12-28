/** Renovação de lease do Node Execution Worker. */
import { createFileRoute } from "@tanstack/react-router";
import { authorizeExecutionWorker, jsonResponse } from "./-_auth";

export const Route = createFileRoute("/api/public/execution/heartbeat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = authorizeExecutionWorker(request);
        if (!auth.ok) return auth.response;
        const body = (await request.json().catch(() => ({}))) as {
          executionId?: string;
          workerId?: string;
          status?: "CLAIMED" | "RUNNING";
          leaseSeconds?: number;
        };
        if (!body.executionId || !body.workerId) return jsonResponse({ error: "executionId/workerId obrigatórios" }, 400);
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.rpc("nexora_heartbeat_execution_job" as any, {
          _execution_id: body.executionId,
          _worker_id: body.workerId,
          _status: body.status ?? "RUNNING",
          _lease_seconds: Math.min(Math.max(body.leaseSeconds ?? 900, 30), 3600),
        } as any);
        if (error) return jsonResponse({ error: error.message }, 500);
        return jsonResponse({ renewed: Boolean(data) });
      },
    },
  },
});
