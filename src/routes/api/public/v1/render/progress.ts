import { createFileRoute } from "@tanstack/react-router";

/** Render Service → reporta progresso e mudança de estado. */
const H = { "Content-Type": "application/json" };
const J = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: H });

const STATES = new Set([
  "GENERATING_SCENES",
  "GENERATING_AUDIO",
  "RENDERING",
  "UPLOADING",
]);

export const Route = createFileRoute("/api/public/v1/render/progress")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env.NEXORA_RENDER_SECRET;
        if (!secret || request.headers.get("x-render-secret") !== secret)
          return J({ error: "unauthorized" }, 401);

        const body = (await request.json().catch(() => null)) as
          | { id?: string; state?: string; progress?: number } | null;
        if (!body?.id || !body.state || !STATES.has(body.state))
          return J({ error: "invalid_body" }, 400);

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { error } = await supabaseAdmin
          .from("nexora_creative_jobs")
          .update({
            state: body.state,
            progress: Math.max(0, Math.min(99, Math.floor(body.progress ?? 0))),
            updated_at: new Date().toISOString(),
          } as never)
          .eq("id", body.id);
        if (error) return J({ error: error.message }, 500);
        return J({ ok: true });
      },
    },
  },
});
