/**
 * CONTROL PLANE → EXECUTION PLANE: reserva de job com lease.
 * Chamado exclusivamente pelo Node Execution Worker (token dedicado).
 */
import { createFileRoute } from "@tanstack/react-router";
import { authorizeExecutionWorker, jsonResponse } from "./-_auth";

export const Route = createFileRoute("/api/public/execution/claim")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = authorizeExecutionWorker(request);
        if (!auth.ok) return auth.response;
        const body = (await request.json().catch(() => ({}))) as { workerId?: string; leaseSeconds?: number };
        if (!body.workerId) return jsonResponse({ error: "workerId obrigatório" }, 400);

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.rpc("nexora_claim_execution_job" as any, {
          _worker_id: body.workerId,
          _lease_seconds: Math.min(Math.max(body.leaseSeconds ?? 900, 30), 3600),
        } as any);
        if (error) return jsonResponse({ error: error.message }, 500);
        const row = Array.isArray(data) ? data[0] : data;
        if (!row) return jsonResponse({ job: null });

        return jsonResponse({
          job: {
            executionId: (row as any).execution_id,
            applicationId: (row as any).application_id,
            projectId: (row as any).project_id,
            traceId: (row as any).trace_id,
            attempt: (row as any).attempt,
            leaseUntil: (row as any).lease_until,
            contract: (row as any).contract,
            files: (row as any).files,
          },
        });
      },
    },
  },
});
