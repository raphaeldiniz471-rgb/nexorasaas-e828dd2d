/**
 * NEXORA — HARVEST DO BANCO DE IMAGENS (PEXELS → nexora_media_bank).
 *
 * Uso interno/administrativo: popula a tabela `nexora_media_bank` com fotos
 * do Pexels por nicho. Executado em lotes para não estourar o tempo da função.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const harvestMediaBank = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        niches: z.array(z.string()).min(1).max(6),
        target: z.number().int().min(20).max(600).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const key = process.env["PEXELS_API_KEY"];
    if (!key) return { ok: false, error: "PEXELS_API_KEY ausente" };

    const { NICHE_QUERIES } = await import("./media-bank-queries");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const target = data.target ?? 500;
    const report: Record<string, number> = {};
    const bad = /(nude|naked|sexy|lingerie|erotic|bikini|underwear)/i;

    for (const niche of data.niches) {
      const queries = NICHE_QUERIES[niche] ?? [niche.replace(/_/g, " ")];
      const seen = new Set<string>();
      const rows: Array<Record<string, unknown>> = [];

      for (let page = 1; page <= 8 && rows.length < target; page++) {
        for (const q of queries) {
          if (rows.length >= target) break;
          const url =
            `https://api.pexels.com/v1/search?query=${encodeURIComponent(q)}` +
            `&per_page=80&page=${page}&orientation=landscape&size=medium`;
          let json: {
            photos?: Array<{
              alt?: string;
              width?: number;
              height?: number;
              photographer?: string;
              src?: Record<string, string>;
            }>;
          } = {};
          try {
            const res = await fetch(url, { headers: { Authorization: key } });
            if (!res.ok) continue;
            json = await res.json();
          } catch {
            continue;
          }
          for (const p of json.photos ?? []) {
            const src = p.src ?? {};
            const u = src["large2x"] || src["landscape"] || src["large"];
            if (!u || seen.has(u)) continue;
            const alt = (p.alt || q).trim();
            if (bad.test(alt)) continue;
            const w = p.width ?? 0;
            const h = p.height ?? 0;
            if (w && h && w / h < 1.2) continue;
            seen.add(u);
            rows.push({
              niche,
              url: u,
              description: alt.slice(0, 300),
              tags: q.split(/\s+/).filter(Boolean),
              width: w || null,
              height: h || null,
              photographer: (p.photographer ?? "").slice(0, 120),
              source: "pexels",
            });
            if (rows.length >= target) break;
          }
        }
      }

      let inserted = 0;
      for (let i = 0; i < rows.length; i += 200) {
        const chunk = rows.slice(i, i + 200);
        const { error } = await supabaseAdmin
          .from("nexora_media_bank")
          .upsert(chunk as never, { onConflict: "niche,url", ignoreDuplicates: true });
        if (!error) inserted += chunk.length;
      }
      report[niche] = inserted;
    }

    return { ok: true, report };
  });
