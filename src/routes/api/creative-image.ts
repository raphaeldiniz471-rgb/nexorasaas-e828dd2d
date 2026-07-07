import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import {
  framesFromDuration,
  generateCreative,
  type CreativeBody,
  type CreativeResult,
} from "@/lib/creative-engine.server";

/**
 * Nexora Creative Engine — endpoint síncrono.
 * Sem fila. Sem IA externa. Cada requisição roda direto na Nexora e volta
 * o resultado em até ~30s, para qualquer duração de vídeo.
 * O sistema escala em paralelo — várias pessoas podem gerar ao mesmo tempo.
 */

export const Route = createFileRoute("/api/creative-image")({
  server: {
    handlers: {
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
            ? Math.max(2, Math.min(4, Math.floor(body.frames ?? framesFromDuration(duration))))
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

        // Referências de qualidade (best-effort, não bloqueia)
        let refUrls: string[] = [];
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data: refsRow } = await supabaseAdmin
            .from("nexora_creative_references")
            .select("url")
            .limit(8);
          refUrls = (refsRow ?? [])
            .map((r) => r.url as string)
            .filter(Boolean);
        } catch {
          refUrls = [];
        }

        // Execução direta — sem fila
        const input = { ...body, aspect, mode, duration, frames } as CreativeBody;
        try {
          const result: CreativeResult = await generateCreative(input, refUrls);
          return Response.json({ status: "done", result });
        } catch (e) {
          const msg = (e as Error).message || "engine_failed";
          if (!unlimited) {
            await supa.rpc("nexora_consume_credits", {
              _user_id: userId,
              _amount: -cost,
              _kind: "creative_refund",
              _description: "Reembolso Nexora Creative Engine",
              _project_id: undefined as unknown as string,
            });
          }
          return new Response(
            msg === "NEXORA_ENGINE_EMPTY"
              ? "A Nexora Creative Engine não conseguiu concluir agora. Tente novamente."
              : "Falha na Nexora Creative Engine. Tente novamente.",
            { status: 500 },
          );
        }
      },
    },
  },
});
