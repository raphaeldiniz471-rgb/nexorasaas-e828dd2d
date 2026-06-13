import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const Input = z.object({
  moduleNumber: z.number().int().min(1).max(200),
  title: z.string().min(1).max(200),
  topics: z.array(z.string().min(1).max(200)).max(20).default([]),
  desired: z.number().int().min(1).max(8).default(4),
});

type Candidate = {
  videoId: string;
  title: string;
  topic: string;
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

async function fetchOEmbed(videoId: string): Promise<{ ok: boolean; title?: string }> {
  try {
    const r = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`,
    );
    if (!r.ok) return { ok: false };
    const j = (await r.json()) as { title?: string };
    return { ok: true, title: j.title };
  } catch {
    return { ok: false };
  }
}

// Real YouTube search via results page; returns ordered videoIds
async function searchYouTube(query: string, lang: "pt" | "en"): Promise<string[]> {
  const url =
    `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}` +
    `&hl=${lang === "pt" ? "pt-BR" : "en"}&gl=${lang === "pt" ? "BR" : "US"}&sp=EgIQAQ%253D%253D`; // filter: videos only
  try {
    const r = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36",
        "Accept-Language": lang === "pt" ? "pt-BR,pt;q=0.9" : "en-US,en;q=0.9",
      },
    });
    if (!r.ok) return [];
    const html = await r.text();
    const ids = new Set<string>();
    const re = /"videoId":"([A-Za-z0-9_-]{11})"/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(html)) !== null) ids.add(m[1]);
    return Array.from(ids).slice(0, 12);
  } catch {
    return [];
  }
}

async function askQueries(
  apiKey: string,
  moduleTitle: string,
  topics: string[],
  count: number,
): Promise<{ topic: string; query: string }[]> {
  const prompt = `Gere ${count} consultas curtas de busca no YouTube, em PORTUGUÊS do Brasil, para encontrar AULAS/EXPLICAÇÕES sobre o módulo abaixo. Cada consulta cobre UM tópico distinto. Use termos práticos que canais brasileiros usariam.

Módulo: "${moduleTitle}"
Tópicos: ${topics.join(" | ") || moduleTitle}

Responda APENAS JSON: {"queries":[{"topic":"...","query":"..."}]}`;
  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: "google/gemini-2.5-flash",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
    }),
  });
  if (!res.ok)
    return topics
      .slice(0, count)
      .map((t) => ({ topic: t, query: `${t} ${moduleTitle} aula português` }));
  const j = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  try {
    const parsed = JSON.parse(j.choices?.[0]?.message?.content ?? "{}") as {
      queries?: { topic: string; query: string }[];
    };
    return (parsed.queries ?? []).filter((q) => q.query && q.topic).slice(0, count);
  } catch {
    return topics
      .slice(0, count)
      .map((t) => ({ topic: t, query: `${t} ${moduleTitle} aula português` }));
  }
}

export const ensureModuleVideos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => Input.parse(d))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Acesso negado");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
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

    // Validate existing videos
    const { data: existing } = await supabaseAdmin
      .from("complementary_videos")
      .select("*")
      .eq("module_id", moduleId)
      .order("position");

    const alive: NonNullable<typeof existing> = [];
    const deadIds: string[] = [];
    for (const v of existing ?? []) {
      const id = extractYouTubeId(v.url);
      const check = id ? await fetchOEmbed(id) : { ok: false };
      if (check.ok) alive.push(v);
      else deadIds.push(v.id);
    }
    if (deadIds.length) await supabaseAdmin.from("complementary_videos").delete().in("id", deadIds);

    // Need more?
    const needed = Math.max(0, data.desired - alive.length);
    if (needed > 0) {
      const queries = await askQueries(apiKey, data.title, data.topics, needed);
      const used = new Set(alive.map((v) => extractYouTubeId(v.url)).filter(Boolean) as string[]);
      const found: Candidate[] = [];

      for (const q of queries) {
        if (found.length >= needed) break;
        // Try PT first, then EN
        let ids = await searchYouTube(q.query, "pt");
        let lang: "pt" | "en" = "pt";
        if (ids.length === 0) {
          ids = await searchYouTube(q.query, "en");
          lang = "en";
        }
        for (const id of ids) {
          if (used.has(id)) continue;
          const check = await fetchOEmbed(id);
          if (!check.ok) continue;
          used.add(id);
          found.push({ videoId: id, title: check.title ?? q.topic, topic: q.topic });
          // store language with candidate via tuple
          (found[found.length - 1] as Candidate & { language: "pt" | "en" }).language = lang;
          break;
        }
      }

      if (found.length) {
        const basePos = alive.length;
        await supabaseAdmin.from("complementary_videos").insert(
          found.map((c, i) => {
            const lang = (c as Candidate & { language?: "pt" | "en" }).language ?? "pt";
            return {
              module_id: moduleId!,
              title: c.title.slice(0, 200),
              url: `https://www.youtube.com/watch?v=${c.videoId}`,
              language: lang,
              has_subtitles_pt: lang === "en",
              topic: c.topic.slice(0, 200),
              position: basePos + i,
            };
          }),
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

// ===== Expand lesson texts =====
const ExpandInput = z.object({
  moduleTitle: z.string().min(1).max(200),
  parts: z
    .array(z.object({ title: z.string().min(1).max(200), body: z.string().min(1).max(2000) }))
    .min(1)
    .max(30),
});

export const expandModuleLessons = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => ExpandInput.parse(d))
  .handler(async ({ data }) => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("LOVABLE_API_KEY missing");

    const prompt = `Você é instrutor brasileiro de um curso premium sobre criação de sites com IA. Reescreva e EXPANDA cada aula abaixo do módulo "${data.moduleTitle}".

Para CADA aula entregue uma explicação completa, didática e prática em PORTUGUÊS do Brasil:
- 4 a 6 parágrafos curtos.
- Linguagem simples (como se explicasse para um iniciante), porém profissional.
- Inclua: o que é, por que importa, como aplicar passo a passo, exemplo prático real e um erro comum a evitar.
- Sem listas numeradas longas. Use parágrafos fluidos. Pode usar **negrito** em pontos-chave.
- NÃO mencione "como instrutor" ou frases meta. Vá direto ao conteúdo.

Aulas:
${data.parts.map((p, i) => `[${i}] ${p.title}\nResumo base: ${p.body}`).join("\n\n")}

Responda APENAS JSON: {"lessons":[{"index":0,"expanded":"texto longo aqui..."}]}`;

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
      }),
    });
    if (!res.ok) throw new Error(`AI error ${res.status}`);
    const j = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    let parsed: { lessons?: { index: number; expanded: string }[] } = {};
    try {
      parsed = JSON.parse(j.choices?.[0]?.message?.content ?? "{}");
    } catch {
      parsed = {};
    }
    const map: Record<number, string> = {};
    for (const l of parsed.lessons ?? []) {
      if (typeof l.index === "number" && typeof l.expanded === "string") map[l.index] = l.expanded;
    }
    return { expansions: data.parts.map((_, i) => map[i] ?? "") };
  });
