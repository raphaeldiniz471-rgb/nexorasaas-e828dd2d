/**
 * FASE 11.5 — Seleção vertical automática.
 * Recebe um briefing e retorna os cérebros verticais recomendados
 * + score da vertical (via view nexora_vertical_intelligence_score).
 */
import { createFileRoute } from "@tanstack/react-router";

type ReqBody = { prompt?: string };

const VERTICAL_MATCHERS: Array<{ vertical: string; match: RegExp; brains: string[] }> = [
  {
    vertical: "education",
    match: /(curso|aula|ead|escola|mentoria|treinamento|educa|academia|fitness|treino|wellness|saúde|saude)/i,
    brains: ["project_creator", "education_brain", "chatbot_brain", "growth_marketing_brain", "site_builder"],
  },
  {
    vertical: "marketplace",
    match: /(marketplace|delivery|classificados|vendedor.*comprador|multi[- ]?vendedor)/i,
    brains: ["project_creator", "marketplace_brain", "site_builder", "growth_marketing_brain", "chatbot_brain"],
  },
  {
    vertical: "video",
    match: /(vídeo|video|reels|tiktok|youtube|storyboard|roteiro)/i,
    brains: ["video_director_brain", "video_creator", "creative_creator", "growth_marketing_brain"],
  },
  {
    vertical: "marketing",
    match: /(campanha|anúncio|ads|funil|growth|lançamento|copy)/i,
    brains: ["growth_marketing_brain", "marketing_brain", "creative_creator", "video_director_brain"],
  },
];

const DEFAULT = { vertical: "saas", brains: ["project_creator", "site_builder", "marketing_brain", "creative_creator"] };

export const Route = createFileRoute("/api/public/hooks/brain-vertical-select")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { prompt } = (await request.json().catch(() => ({}))) as ReqBody;
        const text = (prompt || "").toString();
        const hit = VERTICAL_MATCHERS.find((v) => v.match.test(text)) ?? DEFAULT;

        let score: number | null = null;
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data } = await supabaseAdmin
            .from("nexora_vertical_intelligence_score" as never)
            .select("score")
            .eq("vertical", hit.vertical)
            .limit(1)
            .maybeSingle();
          score = (data as { score: number } | null)?.score ?? null;
        } catch {}

        return new Response(
          JSON.stringify({ vertical: hit.vertical, brains: hit.brains, score, phase: "11.5" }),
          { headers: { "content-type": "application/json" } },
        );
      },
    },
  },
});
