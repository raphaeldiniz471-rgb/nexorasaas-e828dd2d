import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type Body = {
  prompt: string;
  aspect?: "1:1" | "9:16" | "16:9" | "4:5";
  frames?: number; // 1 = foto única; 2..6 = storyboard de vídeo
};

const SIZE: Record<NonNullable<Body["aspect"]>, string> = {
  "1:1": "1024x1024",
  "9:16": "1024x1536",
  "16:9": "1536x1024",
  "4:5": "1024x1280",
};

async function generateOne(
  key: string,
  prompt: string,
  size: string,
): Promise<string> {
  const res = await fetch("https://ai.gateway.lovable.dev/v1/images/generations", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "openai/gpt-image-2",
      prompt,
      size,
      quality: "high",
      n: 1,
    }),
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`AI Gateway ${res.status}: ${txt.slice(0, 300)}`);
  }
  const json = (await res.json()) as { data?: Array<{ b64_json?: string }> };
  const b64 = json.data?.[0]?.b64_json;
  if (!b64) throw new Error("Resposta sem imagem");
  return `data:image/png;base64,${b64}`;
}

export const Route = createFileRoute("/api/creative-image")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = request.headers.get("authorization") ?? "";
        if (!auth.startsWith("Bearer ")) return new Response("Unauthorized", { status: 401 });
        const token = auth.slice(7);

        const SUPABASE_URL = process.env.SUPABASE_URL!;
        const SUPABASE_PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY!;
        const authClient = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
          global: { headers: { Authorization: `Bearer ${token}` } },
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data: identity, error } = await authClient.auth.getUser(token);
        if (error || !identity.user) return new Response("Unauthorized", { status: 401 });
        const userId = identity.user.id;

        const body = (await request.json()) as Body;
        if (!body?.prompt || body.prompt.trim().length < 5) {
          return new Response("Prompt inválido", { status: 400 });
        }
        const aspect = body.aspect ?? "1:1";
        const frames = Math.max(1, Math.min(6, Math.floor(body.frames ?? 1)));
        const size = SIZE[aspect];

        const key = process.env.LOVABLE_API_KEY;
        if (!key) return new Response("Missing LOVABLE_API_KEY", { status: 500 });

        // Créditos: 2 por imagem (isento para admin/owner)
        const { data: roles } = await authClient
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
          const { error: creditErr } = await authClient.rpc("nexora_consume_credits", {
            _user_id: userId,
            _amount: cost,
            _kind: "creative_image_generate",
            _description: `Criativo visual (${frames} frame${frames > 1 ? "s" : ""}) ${aspect}`,
            _project_id: undefined as unknown as string,
          });
          if (creditErr) return new Response("NEXORA_NO_CREDITS", { status: 402 });
        }

        // Prompt base com direção fotorrealista
        const baseDirection = `Ultra-photorealistic, 8K detail, cinematic lighting, sharp focus, professional commercial photography, natural skin texture when applicable, no text, no watermark, no logos, ready for social media ${
          aspect === "9:16" ? "reel/story" : aspect === "16:9" ? "landscape ad" : "post"
        }.`;

        try {
          if (frames === 1) {
            const dataUrl = await generateOne(key, `${body.prompt}. ${baseDirection}`, size);
            return Response.json({ images: [{ dataUrl, caption: body.prompt }] });
          }

          // Storyboard de vídeo: gera N cenas consistentes
          const scenes = Array.from({ length: frames }).map((_, i) => {
            const beat =
              i === 0
                ? "Cena de abertura: apresenta o produto/personagem principal, gancho visual forte"
                : i === frames - 1
                  ? "Cena final: chamada emocional forte, close no produto/resultado"
                  : `Cena ${i + 1}: desenvolvimento da narrativa, mostra benefício/uso em contexto real`;
            return { index: i + 1, beat };
          });

          const images = await Promise.all(
            scenes.map((s) =>
              generateOne(
                key,
                `${s.beat}. Contexto geral: ${body.prompt}. Mantenha coerência visual, mesma paleta e iluminação em todas as cenas. ${baseDirection}`,
                size,
              ).then((dataUrl) => ({ dataUrl, caption: s.beat })),
            ),
          );

          return Response.json({ images });
        } catch (e) {
          const msg = e instanceof Error ? e.message : "Falha ao gerar";
          return new Response(msg, { status: 500 });
        }
      },
    },
  },
});
