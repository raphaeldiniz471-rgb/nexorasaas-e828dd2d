import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/assistant-automations")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = request.headers.get("apikey") ?? request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
        const expected = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["SUPABASE_ANON_KEY"];
        if (!token || !expected || token !== expected) return Response.json({ error: "unauthorized" }, { status: 401 });
        try {
          const { processDueAssistantAutomations } = await import("@/lib/assistant/automation-runtime.server");
          return Response.json({ ok: true, ...(await processDueAssistantAutomations(20)) });
        } catch (error) {
          console.error("[assistant-automations] execução falhou", error instanceof Error ? error.message : error);
          return Response.json({ error: "assistant_automations_failed" }, { status: 500 });
        }
      },
    },
  },
});