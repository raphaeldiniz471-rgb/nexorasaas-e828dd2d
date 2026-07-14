import { createFileRoute } from "@tanstack/react-router";

/**
 * Render Service → puxa o próximo job da fila.
 * Auth: header `x-render-secret` = env NEXORA_RENDER_SECRET.
 * Marca o job como GENERATING_SCENES e devolve o RenderSpec.
 */

const H = { "Content-Type": "application/json" };
const J = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: H });

export const Route = createFileRoute("/api/public/v1/render/next")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env.NEXORA_RENDER_SECRET;
        if (!secret) return J({ error: "render_secret_not_configured" }, 500);
        if (request.headers.get("x-render-secret") !== secret)
          return J({ error: "unauthorized" }, 401);

        const workerId =
          request.headers.get("x-worker-id") ?? `worker-${crypto.randomUUID().slice(0, 8)}`;

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // Claim atômico do job mais antigo em QUEUED.
        const { data: candidate } = await supabaseAdmin
          .from("nexora_creative_jobs")
          .select("id")
          .eq("state", "QUEUED")
          .order("created_at", { ascending: true })
          .limit(1)
          .maybeSingle();
        if (!candidate) return J({ job: null });

        const { data: claimed, error } = await supabaseAdmin
          .from("nexora_creative_jobs")
          .update({
            state: "GENERATING_SCENES",
            status: "processing",
            progress: 10,
            claimed_by: workerId,
            claimed_at: new Date().toISOString(),
            started_at: new Date().toISOString(),
          } as never)
          .eq("id", candidate.id)
          .eq("state", "QUEUED")
          .select("id,spec,input,user_id")
          .maybeSingle();
        if (error) return J({ error: error.message }, 500);
        if (!claimed) return J({ job: null }); // outro worker pegou

        return J({ job: claimed });
      },
    },
  },
});
