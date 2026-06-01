import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const Input = z.object({
  moduleNumber: z.number().int().min(1).max(200),
  title: z.string().min(1).max(200),
  topics: z.array(z.string().min(1).max(200)).max(20).default([]),
  desired: z.number().int().min(1).max(8).default(4),
});

type Suggestion = {
  title: string;
  url: string;
  language: "pt" | "en";
  has_subtitles_pt: boolean;
  description?: string;
  topic?: string;
  duration?: string;
};

function extractYouTubeId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname === "youtu.be") return u.pathname.slice(1) || null;
    if (u.hostname.includes("youtube.com")) {
      if (u.pathname === "/watch") return u.searchParams.get("v");
      if (u.pathname.startsWith("/embed/")) return u.pathname.split("/")[2] || null;
      if (u.pathname.startsWith("/shorts/")) return u.pathname.split("/")[2] || null;
    }
    return null;
  } catch {
    return null;
  }
}

async function isYouTubeAlive(url: string): Promise<boolean> {
  const id = extractYouTubeId(url);
  if (!id) return false;
  const canonical = `https://www.youtube.com/watch?v=${id}`;
  try {
    const r = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(canonical)}&format=json`,
      { method: "GET" },
    );
    return r.ok;
  } catch {
    return false;
  }
}

async function askAIForVideos(
  apiKey: string,
  moduleTitle: string,
  topics: string[],
  count: number,
  avoidUrls: string[],
): Promise<Suggestion[]> {
  const prompt = `Você é um curador de vídeos do YouTube para um curso brasileiro.

Módulo: "${moduleTitle}"
Tópicos: ${topics.join(", ") || moduleTitle}

Sugira ${count} vídeos do YouTube REAIS, públicos e ATUAIS sobre o conteúdo acima.
Regras OBRIGATÓRIAS:
- Preferência absoluta: vídeos em PORTUGUÊS do Brasil.
- Se não houver bom material em PT, escolha vídeo em INGLÊS que tenha legenda em português disponível (has_subtitles_pt=true).
- Apenas URLs canônicos: https://www.youtube.com/watch?v=ID
- Canais reconhecidos, vídeos com boa audiência e que provavelmente continuam online.
- Não repetir estes URLs: ${avoidUrls.join(", ") || "(nenhum)"}
- Cada vídeo deve cobrir UM dos tópicos listados.

Responda APENAS JSON no formato:
{"videos":[{"title":"...","url":"https://www.youtube.com/watch?v=...","language":"pt|en","has_subtitles_pt":true|false,"description":"breve","topic":"tópico abordado","duration":"ex 12 min"}]}`;

  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "google/gemini-2.5-flash",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
    }),
  });
  if (!res.ok) {
    throw new Error(`AI gateway error ${res.status}: ${await res.text().catch(() => "")}`);
  }
  const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const content = json.choices?.[0]?.message?.content ?? "{}";
  let parsed: { videos?: Suggestion[] } = {};
  try {
    parsed = JSON.parse(content);
  } catch {
    parsed = {};
  }
  return (parsed.videos ?? []).filter((v) => v && typeof v.url === "string" && typeof v.title === "string");
}

export const ensureModuleVideos = createServerFn({ method: "POST" })
  .inputValidator((d) => Input.parse(d))
  .handler(async ({ data }) => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("LOVABLE_API_KEY missing");

    // Ensure module row
    const { data: existingModule } = await supabaseAdmin
      .from("modules")
      .select("id")
      .eq("number", data.moduleNumber)
      .maybeSingle();

    let moduleId = existingModule?.id as string | undefined;
    if (!moduleId) {
      const { data: created, error: cErr } = await supabaseAdmin
        .from("modules")
        .insert({
          number: data.moduleNumber,
          title: data.title,
          position: data.moduleNumber,
          published: true,
        })
        .select("id")
        .single();
      if (cErr || !created) throw new Error(cErr?.message ?? "module create failed");
      moduleId = created.id;
    }

    // Validate existing videos and drop dead ones
    const { data: existing } = await supabaseAdmin
      .from("complementary_videos")
      .select("*")
      .eq("module_id", moduleId)
      .order("position");

    const alive: typeof existing = [];
    const deadIds: string[] = [];
    for (const v of existing ?? []) {
      if (await isYouTubeAlive(v.url)) alive.push(v);
      else deadIds.push(v.id);
    }
    if (deadIds.length) {
      await supabaseAdmin.from("complementary_videos").delete().in("id", deadIds);
    }

    // Fill up to desired count
    const needed = Math.max(0, data.desired - alive.length);
    if (needed > 0) {
      const avoid = alive.map((v) => v.url);
      let toInsert: Suggestion[] = [];
      for (let attempt = 0; attempt < 3 && toInsert.length < needed; attempt++) {
        const want = needed - toInsert.length;
        const suggestions = await askAIForVideos(
          apiKey,
          data.title,
          data.topics,
          want + 2,
          [...avoid, ...toInsert.map((s) => s.url)],
        );
        for (const s of suggestions) {
          if (toInsert.length >= needed) break;
          const id = extractYouTubeId(s.url);
          if (!id) continue;
          const canonical = `https://www.youtube.com/watch?v=${id}`;
          if (avoid.includes(canonical) || toInsert.some((t) => t.url === canonical)) continue;
          if (!(await isYouTubeAlive(canonical))) continue;
          toInsert.push({ ...s, url: canonical });
        }
      }

      if (toInsert.length) {
        const basePos = alive.length;
        await supabaseAdmin.from("complementary_videos").insert(
          toInsert.map((s, i) => ({
            module_id: moduleId!,
            title: s.title.slice(0, 200),
            url: s.url,
            language: s.language === "en" ? "en" : "pt",
            has_subtitles_pt: s.language === "en" ? !!s.has_subtitles_pt : true,
            description: s.description?.slice(0, 500) ?? null,
            topic: s.topic?.slice(0, 200) ?? null,
            duration: s.duration?.slice(0, 50) ?? null,
            position: basePos + i,
          })),
        );
      }
    }

    const { data: final } = await supabaseAdmin
      .from("complementary_videos")
      .select("*")
      .eq("module_id", moduleId)
      .order("position");

    return { moduleId, videos: final ?? [] };
  });
