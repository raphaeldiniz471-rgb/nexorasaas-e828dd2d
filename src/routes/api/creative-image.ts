import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type Body = {
  prompt: string;
  aspect?: "1:1" | "9:16" | "16:9" | "4:5";
  frames?: number;
  duration?: number;
  mode?: "photo" | "video";
  category?: string;
};

function framesFromDuration(duration: number): number {
  if (duration <= 5) return 2;
  if (duration <= 10) return 3;
  if (duration <= 15) return 4;
  if (duration <= 20) return 5;
  return 6;
}

function pickN<T>(arr: T[], n: number): T[] {
  const copy = [...arr];
  const out: T[] = [];
  while (out.length < n && copy.length) {
    const i = Math.floor(Math.random() * copy.length);
    out.push(copy.splice(i, 1)[0]);
    if (!copy.length && out.length < n) copy.push(...arr);
  }
  return out;
}

function splitNarration(prompt: string, frames: number): string[] {
  const words = prompt.trim().split(/\s+/);
  const per = Math.max(3, Math.ceil(words.length / frames));
  const out: string[] = [];
  for (let i = 0; i < frames; i++) {
    const chunk = words.slice(i * per, (i + 1) * per).join(" ");
    out.push(chunk || prompt);
  }
  return out;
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
        if (!body?.prompt || body.prompt.trim().length < 3) {
          return new Response("Prompt inválido", { status: 400 });
        }
        const aspect = body.aspect ?? "9:16";
        const mode = body.mode ?? (body.frames && body.frames > 1 ? "video" : "photo");
        const duration = Math.max(5, Math.min(60, Math.floor(body.duration ?? 10)));
        const frames =
          mode === "video"
            ? Math.max(2, Math.min(6, Math.floor(body.frames ?? framesFromDuration(duration))))
            : 1;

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

        // Biblioteca própria da Nexora — sem qualquer IA externa.
        // Escolhe referências salvas no banco por categoria/tags e devolve.
        const pText = body.prompt.toLowerCase();
        const inferredCategory =
          body.category ??
          (pText.match(/saas|neg[oó]cio|empresa|software|plataforma/) ? "saas"
          : pText.match(/pack|conte[uú]do|v[ií]deos? virais|reels|shorts/) ? "pack"
          : "viral");

        let refsQuery = authClient
          .from("nexora_creative_references")
          .select("url,category,tags")
          .eq("aspect", aspect);
        const { data: refsAspect } = await refsQuery;
        let pool = refsAspect ?? [];
        // Se nada bater no aspect, cai para tudo
        if (!pool.length) {
          const { data: all } = await authClient
            .from("nexora_creative_references")
            .select("url,category,tags");
          pool = all ?? [];
        }
        // Prioriza categoria inferida
        const primary = pool.filter((r) => r.category === inferredCategory);
        const chosenPool = primary.length ? primary : pool;
        if (!chosenPool.length) {
          return new Response("Biblioteca de referências vazia", { status: 500 });
        }
        const picked = pickN(chosenPool, frames);

        if (mode === "photo") {
          const r = picked[0];
          return Response.json({
            mode: "photo",
            images: [{ dataUrl: r.url, caption: body.prompt, narration: "" }],
            duration: 0,
          });
        }

        const narrations = splitNarration(body.prompt, frames);
        const images = picked.map((r, i) => ({
          dataUrl: r.url,
          caption: body.prompt,
          narration: narrations[i] ?? "",
        }));
        return Response.json({ mode: "video", images, duration, frames });
      },
    },
  },
});
