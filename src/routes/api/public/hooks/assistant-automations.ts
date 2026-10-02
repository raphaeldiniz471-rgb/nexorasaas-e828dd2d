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
          const { processDueSocialAutomations } = await import("@/lib/social/executor.server");
          const base = await processDueAssistantAutomations(20);
          const social = await processDueSocialAutomations(20).catch((e) => ({ social: 0, socialError: String(e?.message ?? e) }));
          return Response.json({ ok: true, ...base, ...social });
        } catch (error) {
          console.error("[assistant-automations] execução falhou", error instanceof Error ? error.message : error);
          return Response.json({ error: "assistant_automations_failed" }, { status: 500 });
        }
      },
    },
  },
});