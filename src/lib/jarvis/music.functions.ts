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
      const hit = html.match(/"videoId":"([\w-]{11})"/);
      const id = hit?.[1] ?? null;
      // Título lido a partir do vídeo encontrado (antes pegava rótulos da página, como "Filtros de pesquisa").
      const title = html.slice(hit?.index ?? 0).match(/"title":\{"runs":\[\{"text":"([^"]{1,140})"/)?.[1] ?? data.q;
      return { id, title };
    } catch { return { id: null, title: data.q }; }
  });
