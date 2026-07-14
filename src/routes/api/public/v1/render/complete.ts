import { createFileRoute } from "@tanstack/react-router";

/** Render Service → finaliza o job (sucesso ou falha). */
const H = { "Content-Type": "application/json" };
const J = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: H });

export const Route = createFileRoute("/api/public/v1/render/complete")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env.NEXORA_RENDER_SECRET;
        if (!secret || request.headers.get("x-render-secret") !== secret)
          return J({ error: "unauthorized" }, 401);

        const body = (await request.json().catch(() => null)) as
          | { id?: string; video_url?: string; error?: string } | null;
        if (!body?.id) return J({ error: "invalid_body" }, 400);

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        if (body.error) {
          const { error } = await supabaseAdmin
            .from("nexora_creative_jobs")
            .update({
              state: "FAILED",
              status: "failed",
              error: body.error.slice(0, 500),
              progress: 0,
              finished_at: new Date().toISOString(),
            } as never)
            .eq("id", body.id);
          if (error) return J({ error: error.message }, 500);
          return J({ ok: true, state: "FAILED" });
        }

        if (!body.video_url) return J({ error: "missing_video_url" }, 400);

        const { error } = await supabaseAdmin
          .from("nexora_creative_jobs")
          .update({
            state: "FINISHED",
            status: "done",
            progress: 100,
            video_url: body.video_url,
            result: { video_url: body.video_url } as never,
            finished_at: new Date().toISOString(),
          } as never)
          .eq("id", body.id);
        if (error) return J({ error: error.message }, 500);
        return J({ ok: true, state: "FINISHED" });
      },
    },
  },
});
