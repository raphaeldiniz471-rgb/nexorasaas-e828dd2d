import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type Body = {
  text: string;
  voice?: string; // alloy, ash, ballad, coral, echo, fable, onyx, nova, sage, shimmer, verse
  speed?: number; // 0.7 - 1.3
  instructions?: string;
};

export const Route = createFileRoute("/api/creative-tts")({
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

        const body = (await request.json()) as Body;
        if (!body?.text || body.text.trim().length < 1) {
          return new Response("Texto vazio", { status: 400 });
        }

        const key = process.env.LOVABLE_API_KEY;
        if (!key) return new Response("Missing LOVABLE_API_KEY", { status: 500 });

        const voice = body.voice ?? "nova";
        const speed = Math.max(0.7, Math.min(1.3, body.speed ?? 1.0));

        const res = await fetch("https://ai.gateway.lovable.dev/v1/audio/speech", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${key}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "openai/gpt-4o-mini-tts",
            voice,
            input: body.text,
            response_format: "mp3",
            speed,
            instructions:
              body.instructions ??
              "Fale em português brasileiro, tom natural, expressivo e persuasivo, como um narrador profissional de anúncio publicitário.",
          }),
        });

        if (!res.ok) {
          const txt = await res.text().catch(() => "");
          return new Response(`TTS falhou: ${txt.slice(0, 200)}`, { status: 500 });
        }

        const buf = await res.arrayBuffer();
        return new Response(buf, {
          status: 200,
          headers: {
            "Content-Type": "audio/mpeg",
            "Cache-Control": "no-store",
          },
        });
      },
    },
  },
});
