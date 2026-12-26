import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/**
 * Construção do SaaS em resposta contínua (SSE) até o navegador: cada etapa roda aqui e o servidor
 * envia progresso + batimento a cada 3s, então a conexão nunca fica muda (sem corte por inatividade).
 */
export const Route = createFileRoute("/api/saas-job-stream")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = (request.headers.get("authorization") ?? "").replace(/^Bearer /, "");
        const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_PUBLISHABLE_KEY;
        if (!token || !url || !key) return new Response("Unauthorized", { status: 401 });
        const sb = createClient<Database>(url, key, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
        const { data: cl } = await sb.auth.getClaims(token);
        if (!cl?.claims?.sub) return new Response("Unauthorized", { status: 401 });
        const { id } = (await request.json().catch(() => ({}))) as { id?: string };
        const { data: r } = await sb.from("nx_saas_jobs").select("*").eq("id", String(id ?? "")).eq("user_id", String(cl.claims.sub)).maybeSingle();
        if (!r) return new Response("Not found", { status: 404 });
        // Trava única: outra aba/reconexão com construção ativa (<130s) não roda em paralelo.
        const lk = ((r.data ?? {}) as { _lock?: { at?: number } })._lock;
        if (lk?.at && Date.now() - lk.at < 130_000 && r.step !== "done" && r.step !== "failed") return new Response("Busy", { status: 409 });
        const { advanceJob, STEP_ORDER } = await import("@/lib/nexora-engine-v2/saas/jobs");
        const { saasStepRunner, view } = await import("@/lib/nexora-engine-v2/saas/jobs.functions");
        const enc = new TextEncoder();
        const stream = new ReadableStream({
          async start(ctrl) {
            const send = (s: string) => { try { ctrl.enqueue(enc.encode(s)); } catch { /* navegador saiu */ } };
            const beat = setInterval(() => send(": ping\n\n"), 3000);
            let job = { id: r.id, step: r.step, repairs: r.repairs, data: (r.data ?? {}) as Record<string, unknown>, issues: (r.issues ?? []) as string[], startedAt: 0, updatedAt: 0 } as Parameters<typeof advanceJob>[0];
            const t0 = Date.now();
            try {
              send(`data: ${JSON.stringify(view(job))}\n\n`);
              job.data = { ...job.data, _lock: { at: Date.now() } };
              await sb.from("nx_saas_jobs").update({ data: job.data as never }).eq("id", job.id);
              while (job.step !== "done" && job.step !== "failed" && !job.data.planningHold && Date.now() - t0 < 300_000) {
                // Uma etapa por vez (todas marcadas como pesadas), salva e avisa o navegador.
                job = await advanceJob(job, saasStepRunner, () => Date.now(), 1e9, 0, STEP_ORDER);
                job.data = { ...job.data, _lock: job.data.awaiting ? null : { at: Date.now() } };
                await sb.from("nx_saas_jobs").update({ step: job.step, repairs: job.repairs, data: job.data as never, issues: job.issues as never, updated_at: new Date().toISOString() }).eq("id", job.id);
                send(`data: ${JSON.stringify(view(job))}\n\n`);
                if (job.data.awaiting) break; // o navegador testa o sistema e retoma a fila
              }
            } catch (e) {
              send(`event: error\ndata: ${JSON.stringify({ message: String((e as Error)?.message ?? e) })}\n\n`);
            } finally {
              clearInterval(beat);
              if (!job.data.awaiting) await sb.from("nx_saas_jobs").update({ data: { ...job.data, _lock: null } as never }).eq("id", job.id);
              try { ctrl.close(); } catch { /* já fechado */ }
            }
          },
        });
        return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" } });
      },
    },
  },
});
