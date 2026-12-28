/**
 * NEXORA — PADRÃO DE QUALIDADE DO CRIADOR DE CRIATIVOS
 * ---------------------------------------------------------------------------
 * Memória de qualidade treinada com referências reais 4K/QHD enviadas pelo dono.
 * As referências NUNCA são copiadas: elas definem o TETO de realismo, movimento,
 * iluminação e cor que toda mídia gerada precisa alcançar ou superar.
 *
 * Server-only. Exclusivo do Criador de Criativos (scope = creative_studio).
 */

export type QualityStandardRow = {
  label: string;
  media_type: "video" | "image";
  storage_path: string;
  width: number;
  height: number;
  fps: number | null;
  resolution_tier: string;
  realism_tokens: string[];
  motion_tokens: string[];
  lighting_tokens: string[];
  color_tokens: string[];
  forbidden_tokens: string[];
  analysis: Record<string, unknown>;
  weight: number;
};

type Cache = { at: number; rows: QualityStandardRow[] };
let cache: Cache | null = null;
const TTL = 5 * 60 * 1000;

export async function loadQualityStandard(): Promise<QualityStandardRow[]> {
  if (cache && Date.now() - cache.at < TTL) return cache.rows;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("nexora_creative_quality_standard")
      .select("*")
      .eq("scope", "creative_studio")
      .eq("is_active", true)
      .order("weight", { ascending: false });
    const rows = (data ?? []) as unknown as QualityStandardRow[];
    cache = { at: Date.now(), rows };
    return rows;
  } catch {
    return [];
  }
}

function uniq(list: string[]): string[] {
  return Array.from(new Set(list.filter(Boolean)));
}

/** Diretiva textual injetada nos prompts de imagem/vídeo. */
export function buildQualityDirective(
  rows: QualityStandardRow[],
  mediaType: "video" | "image",
): string {
  const scoped = rows.filter((r) => r.media_type === mediaType);
  const pool = scoped.length ? scoped : rows;
  if (!pool.length) return "";

  const realism = uniq(pool.flatMap((r) => r.realism_tokens));
  const motion = uniq(pool.flatMap((r) => r.motion_tokens));
  const lighting = uniq(pool.flatMap((r) => r.lighting_tokens));
  const color = uniq(pool.flatMap((r) => r.color_tokens));
  const forbidden = uniq(pool.flatMap((r) => r.forbidden_tokens));
  const maxPixels = Math.max(...pool.map((r) => r.width * r.height));
  const dims = pool.find((r) => r.width * r.height === maxPixels);

  const lines = [
    "QUALITY STANDARD (Nexora trained benchmark — match or exceed, never copy):",
    `Reference master quality: ${dims?.width ?? 2560}x${dims?.height ?? 1440} or higher, ${pool[0]?.resolution_tier ?? "4k"} grade${
      mediaType === "video" ? `, ${pool.find((r) => r.fps)?.fps ?? 30}fps or higher` : ""
    }.`,
    `Realism: ${realism.join("; ")}.`,
    lighting.length ? `Lighting: ${lighting.join("; ")}.` : "",
    color.length ? `Color: ${color.join("; ")}.` : "",
    mediaType === "video" && motion.length ? `Motion: ${motion.join("; ")}.` : "",
    forbidden.length ? `Absolutely forbidden: ${forbidden.join(", ")}.` : "",
    "The output must look indistinguishable from a real professional production. If any element looks synthetic, low-resolution or artifacted, it fails the standard.",
  ].filter(Boolean);

  return lines.join("\n");
}

export async function qualityDirective(mediaType: "video" | "image"): Promise<string> {
  return buildQualityDirective(await loadQualityStandard(), mediaType);
}
