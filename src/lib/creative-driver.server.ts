/**
 * NEXORA CREATIVE JOB DRIVER
 * State machine nativa que executa os jobs criativos passo a passo,
 * dirigida pelo polling do cliente (compatível com runtime serverless).
 *
 * QUEUED → (foto)  RENDERING → UPLOADING → FINISHED
 * QUEUED → (vídeo) GENERATING_SCENES → RENDERING → UPLOADING → FINISHED
 */

import type { RenderSpec } from "./render-pipeline.server";
import {
  EngineError,
  createVideoJob,
  downloadVideo,
  pollVideoJob,
  renderImage,
  storeAsset,
} from "./nexora-render-engine.server";

export type DriverResult = {
  id: string;
  state: string;
  progress: number;
  video_url: string | null;
  error: string | null;
};

const STALE_MS = 15 * 60 * 1000;

type JobRow = {
  id: string;
  user_id: string;
  state: string;
  progress: number | null;
  spec: unknown;
  video_url: string | null;
  error: string | null;
  provider_job_id: string | null;
  media_type: string | null;
  claimed_at: string | null;
};

export async function driveJob(jobId: string, userId: string): Promise<DriverResult> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const { data, error } = await supabaseAdmin
    .from("nexora_creative_jobs")
    .select("id,user_id,state,progress,spec,video_url,error,provider_job_id,media_type,claimed_at")
    .eq("id", jobId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Job não encontrado");

  const job = data as unknown as JobRow;
  const spec = job.spec as RenderSpec;
  const mode = spec?.mode ?? "video";

  const out = (state: string, progress: number, extra?: Partial<DriverResult>): DriverResult => ({
    id: job.id, state, progress, video_url: job.video_url, error: job.error, ...extra,
  });

  if (job.state === "FINISHED" || job.state === "FAILED") {
    return out(job.state, job.progress ?? 0);
  }

  const patch = async (values: Record<string, unknown>) => {
    await supabaseAdmin.from("nexora_creative_jobs").update(values as never).eq("id", job.id);
  };

  const fail = async (message: string): Promise<DriverResult> => {
    await patch({
      state: "FAILED", status: "failed", error: message.slice(0, 500),
      progress: 0, finished_at: new Date().toISOString(),
    });
    return out("FAILED", 0, { error: message });
  };

  try {
    /* ---------------- QUEUED: claim atômico ---------------- */
    if (job.state === "QUEUED") {
      const nextState = mode === "photo" ? "RENDERING" : "GENERATING_SCENES";
      const { data: claimed } = await supabaseAdmin
        .from("nexora_creative_jobs")
        .update({
          state: nextState, status: "processing", progress: 10,
          media_type: mode === "photo" ? "image" : "video",
          provider: "nexora-native",
          claimed_by: "nexora-engine",
          claimed_at: new Date().toISOString(),
          started_at: new Date().toISOString(),
        } as never)
        .eq("id", job.id)
        .eq("state", "QUEUED")
        .select("id")
        .maybeSingle();
      if (!claimed) return out(nextState, 10); // outro tick já assumiu

      if (mode === "photo") {
        const bytes = await renderImage(spec);
        await patch({ state: "UPLOADING", progress: 85 });
        const asset = await storeAsset({
          userId, jobId: job.id, bytes, contentType: "image/png", ext: "png",
        });
        await patch({
          state: "FINISHED", status: "done", progress: 100,
          video_url: asset.url, asset_path: asset.path,
          result: { url: asset.url, kind: "image" },
          finished_at: new Date().toISOString(),
        });
        return out("FINISHED", 100, { video_url: asset.url });
      }

      const providerJob = await createVideoJob(spec);
      await patch({
        state: "RENDERING", progress: 20, provider_job_id: providerJob.id,
      });
      return out("RENDERING", 20);
    }

    /* ---------------- Vídeo em andamento ---------------- */
    if (job.provider_job_id) {
      const pj = await pollVideoJob(job.provider_job_id);
      if (pj.status === "failed") {
        return fail(pj.error?.message ?? "O motor de vídeo falhou na geração.");
      }
      if (pj.status !== "completed") {
        const progress = Math.min(90, 20 + Math.round((pj.progress ?? 0) * 0.7));
        await patch({ state: "RENDERING", progress });
        return out("RENDERING", progress);
      }
      await patch({ state: "UPLOADING", progress: 92 });
      const bytes = await downloadVideo(job.provider_job_id);
      const asset = await storeAsset({
        userId, jobId: job.id, bytes, contentType: "video/mp4", ext: "mp4",
      });
      await patch({
        state: "FINISHED", status: "done", progress: 100,
        video_url: asset.url, asset_path: asset.path,
        result: { url: asset.url, kind: "video" },
        finished_at: new Date().toISOString(),
      });
      return out("FINISHED", 100, { video_url: asset.url });
    }

    /* ---------------- Recuperação de job travado ---------------- */
    const claimedAt = job.claimed_at ? Date.parse(job.claimed_at) : 0;
    if (claimedAt && Date.now() - claimedAt > STALE_MS) {
      return fail("Job expirou sem resposta do motor. Tente novamente.");
    }
    return out(job.state, job.progress ?? 10);
  } catch (e) {
    const err = e as EngineError;
    return fail(err?.message ?? "Falha inesperada no motor Nexora.");
  }
}
