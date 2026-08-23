/**
 * NEXORA CREATIVE JOB DRIVER — HÍBRIDO ART-DIRECTED
 *
 * Caminho 1: compositor nativo enriquecido (templates, motivos, paleta).
 * Caminho 2: síntese fotográfica real da cena descrita, com fallback nativo
 *            automático — nunca bloqueia a produção.
 * Caminho 3: referências de qualidade treinadas reconectadas ao caminho ativo
 *            (paleta/luz vindas de nexora_creative_quality_standard e a
 *            diretiva de qualidade injetada no prompt de síntese).
 *
 * QUEUED → RENDERING → UPLOADING → FINISHED (em um único tick).
 */

import type { RenderSpec } from "./render-pipeline.server";
import { storeAsset } from "./nexora-render-engine.server";
import { composeMotion, composePoster, svgToBytes } from "./nexora-native-compositor.server";
import { buildArtDirection } from "./creative-art-direction.server";

export type DriverResult = {
  id: string;
  state: string;
  progress: number;
  video_url: string | null;
  error: string | null;
  segment_urls?: string[];
  audio_url?: string | null;
};

type JobRow = {
  id: string;
  user_id: string;
  state: string;
  progress: number | null;
  spec: unknown;
  video_url: string | null;
  error: string | null;
  media_type: string | null;
  segment_urls: unknown;
  audio_url: string | null;
};

const SELECT =
  "id,user_id,state,progress,spec,video_url,error,media_type,segment_urls,audio_url";

function bytesToDataUri(bytes: Uint8Array, mime = "image/png"): string {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return `data:${mime};base64,${btoa(bin)}`;
}

/** Caminho 2 — tenta a cena fotográfica real; devolve null se indisponível.
 *  Não exige provedor primário: o motor já cai no provedor secundário sozinho. */
async function trySynthesizeScene(spec: RenderSpec): Promise<string | null> {
  try {
    const { renderImage } = await import("./nexora-render-engine.server");
    const bytes = await renderImage(spec);
    return bytesToDataUri(bytes);
  } catch (e) {
    console.warn("[creative-driver] síntese indisponível, usando compositor nativo:", (e as Error).message);
    return null;
  }
}

export async function driveJob(jobId: string, userId: string): Promise<DriverResult> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const { data, error } = await supabaseAdmin
    .from("nexora_creative_jobs")
    .select(SELECT)
    .eq("id", jobId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Job não encontrado");

  const job = data as unknown as JobRow;
  const spec = job.spec as RenderSpec;
  const mode = spec?.mode ?? "video";

  const urls: string[] = Array.isArray(job.segment_urls) ? (job.segment_urls as string[]) : [];

  if (job.state === "FINISHED" || job.state === "FAILED") {
    return {
      id: job.id, state: job.state, progress: job.progress ?? 0,
      video_url: job.video_url, error: job.error,
      segment_urls: urls, audio_url: job.audio_url ?? null,
    };
  }

  const patch = async (values: Record<string, unknown>) => {
    await supabaseAdmin.from("nexora_creative_jobs").update(values as never).eq("id", job.id);
  };

  try {
    await patch({
      state: "RENDERING", status: "processing", progress: 35,
      media_type: mode === "photo" ? "image" : "video",
      provider: "nexora-hybrid",
      started_at: new Date().toISOString(),
    });

    const ad = await buildArtDirection(spec);
    const photo = await trySynthesizeScene(spec);

    const svg = mode === "photo"
      ? composePoster(spec, ad, photo)
      : composeMotion(spec, ad, photo);

    const asset = await storeAsset({
      userId,
      jobId: job.id,
      bytes: svgToBytes(svg),
      contentType: "image/svg+xml",
      ext: "svg",
    });

    await patch({
      state: "FINISHED", status: "done", progress: 100,
      video_url: asset.url,
      provider: photo ? "nexora-hybrid-photoreal" : "nexora-native",
      result: {
        url: asset.url,
        kind: mode === "photo" ? "image" : "video",
        clips: [asset.url],
        art_direction: {
          template: ad.template,
          motif: ad.motif,
          palette: ad.palette,
          quality_source: ad.source,
          photoreal: Boolean(photo),
        },
      },
      segment_urls: [asset.url],
      error: null,
      retry_after: null,
      finished_at: new Date().toISOString(),
    });

    return {
      id: job.id, state: "FINISHED", progress: 100,
      video_url: asset.url, error: null,
      segment_urls: [asset.url], audio_url: null,
    };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Falha ao compor o criativo.";
    await patch({
      state: "FAILED", status: "failed", error: message.slice(0, 500),
      progress: 0, finished_at: new Date().toISOString(),
    });
    return {
      id: job.id, state: "FAILED", progress: 0,
      video_url: null, error: message, segment_urls: urls, audio_url: null,
    };
  }
}
