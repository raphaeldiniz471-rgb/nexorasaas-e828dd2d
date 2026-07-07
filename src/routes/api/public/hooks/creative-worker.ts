import { createFileRoute } from "@tanstack/react-router";
import { generateCreative, type CreativeBody } from "@/lib/creative-engine.server";

/**
 * Worker público da fila da Nexora Creative Engine.
 * - Chamado via fire-and-forget após cada enqueue e por pg_cron a cada minuto.
 * - Reserva jobs atomicamente via RPC nexora_creative_claim_jobs (SKIP LOCKED)
 *   e processa em paralelo. Escala para milhares de jobs simultâneos.
 * Não requer body nem assinatura: apenas lê pendentes e grava o resultado.
 */

const BATCH = 6; // jobs processados por chamada (paralelo)

export const Route = createFileRoute("/api/public/hooks/creative-worker")({
  server: {
    handlers: {
      POST: async () => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const { data: claimed, error: claimErr } = await supabaseAdmin.rpc(
          "nexora_creative_claim_jobs",
          { _limit: BATCH },
        );
        if (claimErr) return new Response(claimErr.message, { status: 500 });
        const jobs = ((claimed ?? []) as unknown) as Array<{
          id: string;
          user_id: string;
          input: CreativeBody;
          cost: number;
          unlimited: boolean;
        }>;

        if (!jobs.length) return Response.json({ processed: 0 });

        // Referências de qualidade (uma leitura só, compartilhada)
        const { data: refsRow } = await supabaseAdmin
          .from("nexora_creative_references")
          .select("url")
          .limit(8);
        const refUrls = (refsRow ?? [])
          .map((r) => r.url as string)
          .filter(Boolean);

        await Promise.all(
          jobs.map(async (job) => {
            try {
              const result = await generateCreative(job.input, refUrls);
              await supabaseAdmin
                .from("nexora_creative_jobs")
                .update({
                  status: "done",
                  result: result as unknown as Record<string, unknown>,
                  finished_at: new Date().toISOString(),
                })
                .eq("id", job.id);
            } catch (e) {
              const msg = (e as Error).message || "engine_failed";
              // Reembolsa créditos se não for unlimited
              if (!job.unlimited && job.cost > 0) {
                await supabaseAdmin.rpc("nexora_consume_credits", {
                  _user_id: job.user_id,
                  _amount: -job.cost,
                  _kind: "creative_refund",
                  _description: "Reembolso Nexora Creative Engine",
                  _project_id: undefined as unknown as string,
                });
              }
              await supabaseAdmin
                .from("nexora_creative_jobs")
                .update({
                  status: "failed",
                  error: msg,
                  finished_at: new Date().toISOString(),
                })
                .eq("id", job.id);
            }
          }),
        );

        return Response.json({ processed: jobs.length });
      },
    },
  },
});
