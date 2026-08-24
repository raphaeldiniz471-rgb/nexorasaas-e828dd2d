/**
 * NEXORA — HARVEST DO BANCO DE IMAGENS (PEXELS → nexora_media_bank).
 * Busca fotos por nicho e persiste na tabela pública do banco de imagens.
 */
import { NICHE_QUERIES } from "./media-bank-queries";

const BAD = /(nude|naked|sexy|lingerie|erotic|bikini|underwear)/i;

type PexelsPhoto = {
  alt?: string;
  width?: number;
  height?: number;
  photographer?: string;
  src?: Record<string, string>;
};

export async function harvestMediaBankBatch(
  niches: string[],
  target = 500,
): Promise<Record<string, number | string>> {
  const key = process.env["PEXELS_API_KEY"];
  if (!key) return { error: "PEXELS_API_KEY ausente" };

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const report: Record<string, number | string> = {};

  for (const niche of niches) {
    const queries = NICHE_QUERIES[niche] ?? [niche.replace(/_/g, " ")];
    const seen = new Set<string>();
    const rows: Array<Record<string, unknown>> = [];

    for (let page = 1; page <= 8 && rows.length < target; page++) {
      for (const q of queries) {
        if (rows.length >= target) break;
        const url =
          `https://api.pexels.com/v1/search?query=${encodeURIComponent(q)}` +
          `&per_page=80&page=${page}&orientation=landscape&size=medium`;
        let photos: PexelsPhoto[] = [];
        try {
          const res = await fetch(url, { headers: { Authorization: key } });
          if (!res.ok) {
            report[`${niche}:http`] = res.status;
            continue;
          }
          const json = (await res.json()) as { photos?: PexelsPhoto[] };
          photos = json.photos ?? [];
        } catch {
          continue;
        }
        for (const p of photos) {
          const src = p.src ?? {};
          const u = src["large2x"] || src["landscape"] || src["large"];
          if (!u || seen.has(u)) continue;
          const alt = (p.alt || q).trim();
          if (BAD.test(alt)) continue;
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
      else report[`${niche}:db`] = error.message;
    }
    report[niche] = inserted;
  }

  return report;
}
