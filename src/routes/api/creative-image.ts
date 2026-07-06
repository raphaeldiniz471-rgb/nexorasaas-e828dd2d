import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type Body = {
  prompt: string;
  aspect?: "1:1" | "9:16" | "16:9" | "4:5";
  frames?: number;
  duration?: number; // segundos totais do vídeo (5,10,15,20,30,45,60)
  mode?: "photo" | "video";
};

const SIZE: Record<NonNullable<Body["aspect"]>, string> = {
  "1:1": "1024x1024",
  "9:16": "1024x1536",
  "16:9": "1536x1024",
  "4:5": "1024x1280",
};

async function generateOne(key: string, prompt: string, size: string): Promise<string> {
  const res = await fetch("https://ai.gateway.lovable.dev/v1/images/generations", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "openai/gpt-image-2", prompt, size, quality: "high", n: 1 }),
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

async function generateStoryboardScript(
  key: string,
  productPrompt: string,
  frames: number,
  duration: number,
): Promise<Array<{ visual: string; narration: string }>> {
  const perScene = Math.max(2, Math.round(duration / frames));
  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "google/gemini-2.5-flash",
      messages: [
        {
          role: "system",
          content:
            "Você é um diretor de vídeo brasileiro. Devolva SOMENTE JSON válido no formato {\"scenes\":[{\"visual\":\"...\",\"narration\":\"...\"}]}. Narração em português brasileiro coloquial, natural, sem clichês de IA.",
        },
        {
          role: "user",
          content: `Crie um roteiro de vídeo publicitário com EXATAMENTE ${frames} cenas, duração total ~${duration}s (~${perScene}s por cena). Tema/produto: ${productPrompt}\n\nPara cada cena devolva:\n- visual: descrição fotorrealista da imagem (inglês, detalhada, coerente entre cenas — mesma paleta, mesmo estilo, mesmo protagonista)\n- narration: fala do narrador em PT-BR, ${perScene === 2 ? "curtíssima (6-10 palavras)" : perScene <= 4 ? "curta (12-18 palavras)" : "média (20-28 palavras)"}, direta, persuasiva`,
        },
      ],
      response_format: { type: "json_object" },
    }),
  });
  if (!res.ok) throw new Error(`Roteiro falhou: ${res.status}`);
  const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const raw = json.choices?.[0]?.message?.content ?? "{}";
  const parsed = JSON.parse(raw) as { scenes?: Array<{ visual?: string; narration?: string }> };
  const scenes = (parsed.scenes ?? []).slice(0, frames).map((s) => ({
    visual: String(s.visual ?? productPrompt),
    narration: String(s.narration ?? ""),
  }));
  while (scenes.length < frames) {
    scenes.push({ visual: productPrompt, narration: "" });
  }
  return scenes;
}

function framesFromDuration(duration: number): number {
  if (duration <= 5) return 2;
  if (duration <= 10) return 3;
  if (duration <= 15) return 4;
  if (duration <= 20) return 5;
  if (duration <= 30) return 6;
  return 6;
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
        const mode = body.mode ?? (body.frames && body.frames > 1 ? "video" : "photo");
        const duration = Math.max(5, Math.min(60, Math.floor(body.duration ?? 10)));
        const frames =
          mode === "video"
            ? Math.max(2, Math.min(6, Math.floor(body.frames ?? framesFromDuration(duration))))
            : 1;
        const size = SIZE[aspect];

        const key = process.env.LOVABLE_API_KEY;
        if (!key) return new Response("Missing LOVABLE_API_KEY", { status: 500 });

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
            _kind: mode === "video" ? "creative_video_generate" : "creative_image_generate",
            _description:
              mode === "video"
                ? `Vídeo Nexora (${frames} cenas, ${duration}s) ${aspect}`
                : `Foto Nexora ${aspect}`,
            _project_id: undefined as unknown as string,
          });
          if (creditErr) return new Response("NEXORA_NO_CREDITS", { status: 402 });
        }

        const baseDirection = `Ultra-photorealistic, 8K detail, cinematic lighting, sharp focus, professional commercial photography, natural skin texture, no text overlay, no watermark, no logos. Format: ${aspect === "9:16" ? "vertical reel/story" : aspect === "16:9" ? "landscape ad" : "square post"}.`;

        try {
          if (mode === "photo") {
            const dataUrl = await generateOne(key, `${body.prompt}. ${baseDirection}`, size);
            return Response.json({
              mode: "photo",
              images: [{ dataUrl, caption: body.prompt, narration: "" }],
              duration: 0,
            });
          }

          // Vídeo: roteiro + storyboard
          const script = await generateStoryboardScript(key, body.prompt, frames, duration);
          const images = await Promise.all(
            script.map((s) =>
              generateOne(
                key,
                `${s.visual}. Consistent characters, palette, and lighting across all frames of the same campaign. ${baseDirection}`,
                size,
              ).then((dataUrl) => ({
                dataUrl,
                caption: s.visual,
                narration: s.narration,
              })),
            ),
          );

          return Response.json({ mode: "video", images, duration, frames });
        } catch (e) {
          const msg = e instanceof Error ? e.message : "Falha ao gerar";
          return new Response(msg, { status: 500 });
        }
      },
    },
  },
});
