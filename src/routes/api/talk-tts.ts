import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

// Voz do Nexora Talk em fluxo: ElevenLabs (voz própria) e, se falhar, MP3 da Microsoft em pedaços (toca enquanto gera). Exige sessão.
export const Route = createFileRoute("/api/talk-tts")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
        if (!token) return new Response("unauthorized", { status: 401 });
        const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
        const { data: u } = await sb.auth.getUser(token);
        if (!u?.user) return new Response("unauthorized", { status: 401 });
        const body: any = await request.json().catch(() => ({}));
        const text = String(body?.text ?? "").slice(0, 1500).trim();
        if (!text) return new Response("empty", { status: 400 });
        const { elevenStream } = await import("@/lib/jarvis/eleven-tts.server");
        const eleven = await elevenStream(text);
        if (eleven) return new Response(eleven, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
        const { edgeTts } = await import("@/lib/jarvis/edge-tts.server");
        const stream = new ReadableStream<Uint8Array>({
          async start(ctrl) {
            try { await edgeTts(text, undefined, undefined, (c) => ctrl.enqueue(c)); ctrl.close(); }
            catch (e) { ctrl.error(e); }
          },
        });
        return new Response(stream, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
      },
    },
  },
});
