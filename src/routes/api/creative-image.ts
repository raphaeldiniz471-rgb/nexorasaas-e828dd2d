import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type Body = {
  prompt: string;
  aspect?: "1:1" | "9:16" | "16:9" | "4:5";
  frames?: number;
  duration?: number;
  mode?: "photo" | "video";
};

const SIZE: Record<NonNullable<Body["aspect"]>, string> = {
  "1:1": "1024x1024",
  "9:16": "1024x1792",
  "16:9": "1792x1024",
  "4:5": "1024x1280",
};

async function generateViaGemini(geminiKey: string, prompt: string): Promise<string> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image-preview:generateContent?key=${geminiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseModalities: ["IMAGE", "TEXT"] },
      }),
    },
  );
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`Gemini Images ${res.status}: ${txt.slice(0, 300)}`);
  }
  const json = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> } }>;
  };
  const parts = json.candidates?.[0]?.content?.parts ?? [];
  for (const p of parts) {
    if (p.inlineData?.data) {
      const mime = p.inlineData.mimeType ?? "image/png";
      return `data:${mime};base64,${p.inlineData.data}`;
    }
  }
  throw new Error("Gemini: resposta sem imagem");
}

async function generateViaOpenAI(key: string, prompt: string, size: string): Promise<string> {
  const res = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "gpt-image-1", prompt, size, quality: "high", n: 1 }),
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`OpenAI Images ${res.status}: ${txt.slice(0, 300)}`);
  }
  const json = (await res.json()) as { data?: Array<{ b64_json?: string; url?: string }> };
  const item = json.data?.[0];
  if (item?.b64_json) return `data:image/png;base64,${item.b64_json}`;
  if (item?.url) {
    const img = await fetch(item.url);
    const buf = new Uint8Array(await img.arrayBuffer());
    let bin = "";
    for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
    return `data:image/png;base64,${btoa(bin)}`;
  }
  throw new Error("OpenAI: resposta sem imagem");
}

async function generateOne(
  openaiKey: string | undefined,
  geminiKey: string | undefined,
  prompt: string,
  size: string,
): Promise<string> {
  // Nexora tenta Gemini (chave própria) primeiro — modelo estável e barato.
  // Faz fallback para OpenAI se Gemini falhar. Zero dependência de gateway externo.
  const errors: string[] = [];
  if (geminiKey) {
    try {
      return await generateViaGemini(geminiKey, prompt);
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
    }
  }
  if (openaiKey) {
    try {
      return await generateViaOpenAI(openaiKey, prompt, size);
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
    }
  }
  throw new Error(`Falha ao gerar imagem: ${errors.join(" | ") || "sem provedores configurados"}`);
}

async function generateStoryboardScript(
  userId: string,
  productPrompt: string,
  frames: number,
  duration: number,
): Promise<Array<{ visual: string; narration: string }>> {
  const perScene = Math.max(2, Math.round(duration / frames));
  const { aiGateway } = await import("@/lib/ai/gateway.server");
  const prompt = `Crie um roteiro de vídeo publicitário com EXATAMENTE ${frames} cenas, duração total ~${duration}s (~${perScene}s por cena). Tema/produto: ${productPrompt}

Devolva SOMENTE JSON válido, sem markdown, no formato:
{"scenes":[{"visual":"...","narration":"..."}]}

Para cada cena:
- visual: descrição fotorrealista em inglês, detalhada, coerente entre cenas (mesma paleta, mesmo protagonista)
- narration: PT-BR ${perScene === 2 ? "curtíssima (6-10 palavras)" : perScene <= 4 ? "curta (12-18 palavras)" : "média (20-28 palavras)"}, direta, persuasiva, sem clichês de IA`;
  const { text } = await aiGateway.generate({
    userId,
    taskType: "medium",
    costCredits: 0,
    request: { prompt } as Parameters<typeof aiGateway.generate>[0]["request"],
  });
  const raw = String(text ?? "").replace(/```json|```/g, "").trim();
  const parsed = JSON.parse(raw) as { scenes?: Array<{ visual?: string; narration?: string }> };
  const scenes = (parsed.scenes ?? []).slice(0, frames).map((s) => ({
    visual: String(s.visual ?? productPrompt),
    narration: String(s.narration ?? ""),
  }));
  while (scenes.length < frames) scenes.push({ visual: productPrompt, narration: "" });
  return scenes;
}

function framesFromDuration(duration: number): number {
  if (duration <= 5) return 2;
  if (duration <= 10) return 3;
  if (duration <= 15) return 4;
  if (duration <= 20) return 5;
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

        const openaiKey = process.env.OPENAI_API_KEY;
        const geminiKey = process.env.GEMINI_API_KEY;
        if (!openaiKey && !geminiKey)
          return new Response("Missing image provider key (OPENAI_API_KEY or GEMINI_API_KEY)", { status: 500 });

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
            const dataUrl = await generateOne(openaiKey, geminiKey, `${body.prompt}. ${baseDirection}`, size);
            return Response.json({
              mode: "photo",
              images: [{ dataUrl, caption: body.prompt, narration: "" }],
              duration: 0,
            });
          }

          // Vídeo: roteiro + storyboard
          const script = await generateStoryboardScript(userId, body.prompt, frames, duration);
          const images = await Promise.all(
            script.map((s) =>
              generateOne(
                openaiKey,
                geminiKey,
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
