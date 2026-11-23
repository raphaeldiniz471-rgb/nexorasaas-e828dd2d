import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Busca o primeiro vídeo do YouTube para tocar no player do Nexora Talk.
export const findMusic = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ q: z.string().min(1).max(200) }).parse(d))
  .handler(async ({ data }) => {
    try {
      const r = await fetch(`https://www.youtube.com/results?search_query=${encodeURIComponent(data.q)}&hl=pt-BR`, { headers: { "User-Agent": "Mozilla/5.0", "Accept-Language": "pt-BR" } });
      const html = await r.text();
      const id = html.match(/"videoId":"([\w-]{11})"/)?.[1] ?? null;
      const title = html.match(/"title":\{"runs":\[\{"text":"([^"]{1,140})"/)?.[1] ?? data.q;
      return { id, title };
    } catch { return { id: null, title: data.q }; }
  });
