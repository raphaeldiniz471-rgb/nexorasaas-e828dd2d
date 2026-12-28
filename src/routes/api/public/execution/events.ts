/** Log stream do Node Execution Worker para a Nexora. */
import { createFileRoute } from "@tanstack/react-router";
import { authorizeExecutionWorker, jsonResponse } from "./-_auth";

type Incoming = {
  executionId: string;
  traceId: string;
  stage: string;
  event: string;
  level?: string;
  message?: string;
  metadata?: Record<string, unknown>;
  timestamp?: string;
};

export const Route = createFileRoute("/api/public/execution/events")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = authorizeExecutionWorker(request);
        if (!auth.ok) return auth.response;
        const body = (await request.json().catch(() => ({}))) as { events?: Incoming[] };
        const events = (body.events ?? []).slice(0, 200);
        if (!events.length) return jsonResponse({ inserted: 0 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { error } = await supabaseAdmin.from("application_execution_events" as any).insert(
          events.map((e) => ({
            execution_id: e.executionId,
            trace_id: e.traceId,
            stage: e.stage,
            event: e.event,
            level: e.level ?? "info",
            message: (e.message ?? "").slice(0, 8000),
            metadata: (e.metadata ?? {}) as any,
            created_at: e.timestamp ?? new Date().toISOString(),
          })) as any,
        );
        if (error) return jsonResponse({ error: error.message }, 500);
        return jsonResponse({ inserted: events.length });
      },
    },
  },
});
