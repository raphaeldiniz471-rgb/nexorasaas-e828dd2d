import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import {
  framesFromDuration,
  type CreativeBody,
  type CreativeResult,
} from "@/lib/creative-engine.server";

/**
 * Nexora Creative Engine — endpoint da fila.
 *  - POST  → autentica, cobra créditos, cria o job (pending) e dispara o worker
 *            (fire-and-forget). Retorna { jobId } imediatamente.
 *            Escala para milhares de pessoas em paralelo — nunca "sobrecarrega".
 *  - GET ?jobId=… → retorna { status, result?, error? } para polling.
 *  Nomes de provedores nunca são expostos: mensagens citam apenas Nexora.
 */

function siteOrigin(request: Request): string {
  const url = new URL(request.url);
  return `${url.protocol}//${url.host}`;
}

function kickWorker(origin: string) {
  // Fire-and-forget: não bloqueia a resposta.
  fetch(`${origin}/api/public/hooks/creative-worker`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  }).catch(() => {});
}

export const Route = createFileRoute("/api/creative-image")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const auth = request.headers.get("authorization") ?? "";
        if (!auth.startsWith("Bearer "))
          return new Response("Sessão Nexora expirada", { status: 401 });
        const token = auth.slice(7);
        const url = new URL(request.url);
        const jobId = url.searchParams.get("jobId");
        if (!jobId) return new Response("jobId obrigatório", { status: 400 });

        const supa = createClient<Database>(
          process.env.SUPABASE_URL!,
          process.env.SUPABASE_PUBLISHABLE_KEY!,
          {
            global: { headers: { Authorization: `Bearer ${token}` } },
            auth: { persistSession: false, autoRefreshToken: false },
          },
        );
        const { data: identity, error: idErr } = await supa.auth.getUser(token);
        if (idErr || !identity.user)
          return new Response("Sessão Nexora expirada", { status: 401 });

        const { data: job, error } = await supa
          .from("nexora_creative_jobs")
          .select("id,status,result,error,created_at,finished_at")
          .eq("id", jobId)
          .maybeSingle();
        if (error || !job) return new Response("Job não encontrado", { status: 404 });

        // Reaviva o worker se o job estiver preso em pending há muito tempo
        if (job.status === "pending") kickWorker(siteOrigin(request));

        return Response.json({
          jobId: job.id,
          status: job.status,
          result: job.status === "done" ? (job.result as unknown as CreativeResult) : null,
          error: job.status === "failed" ? job.error : null,
        });
      },

      POST: async ({ request }) => {
        const auth = request.headers.get("authorization") ?? "";
        if (!auth.startsWith("Bearer "))
          return new Response("Sessão Nexora expirada", { status: 401 });
        const token = auth.slice(7);

        const supa = createClient<Database>(
          process.env.SUPABASE_URL!,
          process.env.SUPABASE_PUBLISHABLE_KEY!,
          {
            global: { headers: { Authorization: `Bearer ${token}` } },
            auth: { persistSession: false, autoRefreshToken: false },
          },
        );
        const { data: identity, error: idErr } = await supa.auth.getUser(token);
        if (idErr || !identity.user)
          return new Response("Sessão Nexora expirada", { status: 401 });
        const userId = identity.user.id;

        let body: CreativeBody;
        try {
          body = (await request.json()) as CreativeBody;
        } catch {
          return new Response("Requisição inválida para a Nexora Creative Engine", {
            status: 400,
          });
        }
        if (!body?.prompt || body.prompt.trim().length < 3) {
          return new Response("Descreva o criativo com pelo menos 3 caracteres.", {
            status: 400,
          });
        }

        const aspect = body.aspect ?? "9:16";
        const mode = body.mode ?? (body.frames && body.frames > 1 ? "video" : "photo");
        const duration = Math.max(5, Math.min(60, Math.floor(body.duration ?? 10)));
        const frames =
          mode === "video"
            ? Math.max(2, Math.min(6, Math.floor(body.frames ?? framesFromDuration(duration))))
            : 1;

        // Créditos
        const { data: roles } = await supa
          .from("user_roles")
          .select("role")
          .eq("user_id", userId);
        const roleSet = new Set((roles ?? []).map((r) => r.role as string));
        const unlimited =
          roleSet.has("admin") ||
          roleSet.has("owner") ||
          String(identity.user.email ?? "").toLowerCase() === "raphaeldiniz471@gmail.com";
        const cost = frames * 2;
        if (!unlimited) {
          const { error: creditErr } = await supa.rpc("nexora_consume_credits", {
            _user_id: userId,
            _amount: cost,
            _kind: mode === "video" ? "creative_video_generate" : "creative_image_generate",
            _description:
              mode === "video"
                ? `Nexora Creative Engine · vídeo (${frames} cenas, ${duration}s) ${aspect}`
                : `Nexora Creative Engine · imagem ${aspect}`,
            _project_id: undefined as unknown as string,
          });
          if (creditErr) return new Response("NEXORA_NO_CREDITS", { status: 402 });
        }

        // Enfileira o job
        const input = { ...body, aspect, mode, duration, frames } as CreativeBody;
        const { data: job, error: jobErr } = await supa
          .from("nexora_creative_jobs")
          .insert({
            user_id: userId,
            status: "pending",
            input: input as unknown as never,
            cost,
            unlimited,
          })
          .select("id")
          .single();
        if (jobErr || !job) {
          if (!unlimited) {
            await supa.rpc("nexora_consume_credits", {
              _user_id: userId,
              _amount: -cost,
              _kind: "creative_refund",
              _description: "Reembolso Nexora Creative Engine",
              _project_id: undefined as unknown as string,
            });
          }
          return new Response("Não foi possível enfileirar o criativo.", { status: 500 });
        }

        // Dispara o worker sem esperar
        kickWorker(siteOrigin(request));

        return Response.json({ jobId: job.id, status: "pending" });
      },
    },
  },
});
