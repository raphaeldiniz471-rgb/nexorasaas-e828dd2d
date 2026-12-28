/**
 * FASE 12 — Reaper de nexora_creative_jobs.
 * Corrige jobs presos em QUEUED/pending (sem worker) ou em GENERATING_SCENES (worker morto).
 * Regras:
 *   - QUEUED/pending > 30min sem claim → attempts++; se >=3 → failed + refund.
 *   - GENERATING_SCENES/processing > 20min sem progresso → volta pra QUEUED (retry) ou failed.
 *   - Registra motivo em .error e loga em execution_memory como visibilidade.
 */
import { createFileRoute } from "@tanstack/react-router";

const MAX_ATTEMPTS = 3;

export const Route = createFileRoute("/api/public/hooks/creative-jobs-reaper")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apikey =
          request.headers.get("apikey") ??
          request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
        const expected = process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_ANON_KEY;
        if (!apikey || !expected || apikey !== expected) {
          return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const now = new Date();
        const stuckQueuedCutoff = new Date(now.getTime() - 30 * 60_000).toISOString();
        const stuckProcCutoff = new Date(now.getTime() - 20 * 60_000).toISOString();

        // 1) Jobs presos em QUEUED/pending/queued sem worker.
        const { data: queuedStuck } = await supabaseAdmin
          .from("nexora_creative_jobs")
          .select("id, user_id, attempts, cost, unlimited, created_at, input")
          .in("state", ["QUEUED"])
          .lt("created_at", stuckQueuedCutoff)
          .limit(50);

        // 2) Jobs presos em GENERATING_SCENES/processing (worker morreu).
        const { data: procStuck } = await supabaseAdmin
          .from("nexora_creative_jobs")
          .select("id, user_id, attempts, cost, unlimited, claimed_at, started_at")
          .eq("state", "GENERATING_SCENES")
          .lt("claimed_at", stuckProcCutoff)
          .limit(50);

        const results: Array<Record<string, unknown>> = [];

        for (const j of [...(queuedStuck ?? []), ...(procStuck ?? [])]) {
          const nextAttempts = (j.attempts ?? 0) + 1;
          const reason = "reaper: sem progresso do worker";
          if (nextAttempts >= MAX_ATTEMPTS) {
            // Falha definitiva + refund se cost > 0 e não unlimited.
            await supabaseAdmin
              .from("nexora_creative_jobs")
              .update({
                state: "FAILED",
                status: "failed",
                error: reason,
                attempts: nextAttempts,
                finished_at: now.toISOString(),
                updated_at: now.toISOString(),
              } as never)
              .eq("id", j.id);

            const cost = Number((j as { cost?: number }).cost ?? 0);
            const unlimited = Boolean((j as { unlimited?: boolean }).unlimited ?? false);
            if (cost > 0 && !unlimited && j.user_id) {
              try {
                const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
                const { data: op } = await db
                  .from("credit_operations" as never)
                  .select("id")
                  .eq("user_id", j.user_id)
                  .eq("ai_reference", j.id)
                  .in("state", ["RESERVED", "PROCESSING", "CONSUMED"])
                  .maybeSingle();
                const { releaseCredits } = await import("@/lib/credit-engine/engine.server");
                const operationId = (op as { id?: string } | null)?.id ?? null;
                if (operationId) await releaseCredits(operationId, `reaper_refund:${j.id}`);
              } catch (e) {
                console.warn("[reaper] refund failed", (e as Error).message);
              }
            }
            results.push({ id: j.id, action: "failed", attempts: nextAttempts });
          } else {
            // Retry: volta pra QUEUED, incrementa attempts.
            await supabaseAdmin
              .from("nexora_creative_jobs")
              .update({
                state: "QUEUED",
                status: "queued",
                error: reason,
                attempts: nextAttempts,
                claimed_by: null,
                claimed_at: null,
                started_at: null,
                progress: 0,
                updated_at: now.toISOString(),
              } as never)
              .eq("id", j.id);
            results.push({ id: j.id, action: "retry", attempts: nextAttempts });
          }
        }

        // Log agregado em execution_memory p/ observabilidade.
        if (results.length > 0) {
          await supabaseAdmin.from("nexora_brain_execution_memory").insert({
            brain_id: "creative_jobs_reaper",
            task_ref: "reaper_cycle",
            decisions: results.map((r) => `${r.action}:${r.id}`) as never,
            errors: [] as never,
            improvements: [] as never,
            alternatives: [] as never,
            duration_ms: 0,
            quality: 1,
            confidence: 1,
            used_gateway: false,
          } as never);
        }

        // Reservas de crédito vencidas nunca ficam presas.
        let expiredReservations = 0;
        try {
          const { data: expired } = await supabaseAdmin.rpc(
            "credit_expire_reservations" as never,
            { _older_than_minutes: 20 } as never,
          );
          expiredReservations = Number(expired ?? 0);
        } catch (e) {
          console.warn("[reaper] credit_expire_reservations falhou", (e as Error).message);
        }

        return new Response(
          JSON.stringify({ ok: true, processed: results.length, expiredReservations, results }, null, 2),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
