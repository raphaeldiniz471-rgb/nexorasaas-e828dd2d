/**
 * NEXORA CREATIVE JOB DRIVER
 * State machine nativa que executa os jobs criativos passo a passo,
 * dirigida pelo polling do cliente (compatível com runtime serverless).
 *
 * QUEUED → (foto)  RENDERING → UPLOADING → FINISHED
 * QUEUED → (vídeo) GENERATING_SCENES → RENDERING(clipe i/n) → UPLOADING → FINISHED
 *
 * Blindagem nativa: lease lock (anti-duplicação), retry/backoff, circuit breaker
 * e segmentação multi-clipe para durações acima do teto de uma geração.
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
import { segmentSpec } from "./creative-segmentation.server";
import {
  acquireLease,
  classifyError,
  releaseLease,
} from "./creative-resilience.server";

export type DriverResult = {
  id: string;
  state: string;
  progress: number;
  video_url: string | null;
  error: string | null;
  segment_urls?: string[];
  audio_url?: string | null;
};


const STALE_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 4;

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
  attempts: number | null;
  retry_after: string | null;
  segment_index: number | null;
  segment_total: number | null;
  segment_urls: unknown;
  audio_url: string | null;
};

const SELECT =
  "id,user_id,state,progress,spec,video_url,error,provider_job_id,media_type," +
  "claimed_at,attempts,retry_after,segment_index,segment_total,segment_urls,audio_url";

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
  const segments = mode === "video" ? segmentSpec(spec) : [spec];
  const total = Math.max(1, segments.length);
  const index = Math.max(0, job.segment_index ?? 0);
  const urls: string[] = Array.isArray(job.segment_urls) ? (job.segment_urls as string[]) : [];

  const out = (state: string, progress: number, extra?: Partial<DriverResult>): DriverResult => ({
    id: job.id, state, progress, video_url: job.video_url, error: job.error,
    segment_urls: urls, audio_url: job.audio_url ?? null, ...extra,
  });

  if (job.state === "FINISHED" || job.state === "FAILED") {
    return out(job.state, job.progress ?? 0);
  }

  // Backoff persistido: aguarda a janela antes de tocar o provedor de novo.
  if (job.retry_after && Date.parse(job.retry_after) > Date.now()) {
    return out(job.state, job.progress ?? 10);
  }

  // Lease lock: apenas um tick executa o job por vez.
  const lease = await acquireLease(job.id);
  if (!lease) return out(job.state, job.progress ?? 10);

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

  /** Falha transitória: não mata o job, agenda nova tentativa. */
  const defer = async (message: string, waitMs: number): Promise<DriverResult> => {
    const attempts = (job.attempts ?? 0) + 1;
    if (attempts >= MAX_ATTEMPTS) {
      return fail(`${message} (após ${attempts} tentativas automáticas)`);
    }
    await patch({
      attempts,
      error: message.slice(0, 500),
      retry_after: new Date(Date.now() + waitMs).toISOString(),
    });
    return out(job.state, job.progress ?? 10, { error: message });
  };

  /** Narração nativa Nexora (TTS) — nunca derruba o job se falhar. */
  const narrate = async (): Promise<string | null> => {
    if (mode !== "video") return null;
    const script = [
      ...spec.scenes.map((s) => s.narration ?? "").filter(Boolean),
      spec.branding?.cta ?? "",
    ].filter(Boolean).join(" ").trim();
    if (!script) return null;
    try {
      const { synthesizeAndStore } = await import("./nexora-voice-engine.server");
      const asset = await synthesizeAndStore({
        userId, jobId: job.id, text: script, voice: spec.audio?.voice,
      });
      return asset.url;
    } catch {
      return null;
    }
  };

  const finish = async (url: string, kind: "image" | "video", clips: string[]) => {
    const audioUrl = await narrate();
    await patch({
      state: "FINISHED", status: "done", progress: 100,
      video_url: url, result: { url, kind, clips, audio_url: audioUrl },
      segment_urls: clips, audio_url: audioUrl, error: null, retry_after: null,
      finished_at: new Date().toISOString(),
    });
    return out("FINISHED", 100, {
      video_url: url, segment_urls: clips, audio_url: audioUrl, error: null,
    });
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
          segment_total: total,
          segment_index: 0,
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
        return finish(asset.url, "image", [asset.url]);
      }

      const providerJob = await createVideoJob(segments[0]!);
      await patch({ state: "RENDERING", progress: 20, provider_job_id: providerJob.id });
      return out("RENDERING", 20);
    }

    /* ---------------- Vídeo em andamento ---------------- */
    if (job.provider_job_id) {
      const pj = await pollVideoJob(job.provider_job_id);
      if (pj.status === "failed") {
        return fail(pj.error?.message ?? "O motor de vídeo falhou na geração.");
      }
      const base = 20 + Math.round((index / total) * 70);
      if (pj.status !== "completed") {
        const progress = Math.min(90, base + Math.round(((pj.progress ?? 0) / total) * 0.7));
        await patch({ state: "RENDERING", progress });
        return out("RENDERING", progress);
      }

      await patch({ state: "UPLOADING", progress: Math.min(95, base + 5) });
      const bytes = await downloadVideo(job.provider_job_id);
      const asset = await storeAsset({
        userId, jobId: job.id, suffix: total > 1 ? `-c${index + 1}` : "",
        bytes, contentType: "video/mp4", ext: "mp4",
      });
      const clips = [...urls, asset.url];

      if (index + 1 < total) {
        const nextJob = await createVideoJob(segments[index + 1]!);
        await patch({
          state: "RENDERING",
          progress: 20 + Math.round(((index + 1) / total) * 70),
          provider_job_id: nextJob.id,
          segment_index: index + 1,
          segment_total: total,
          segment_urls: clips,
          attempts: 0,
          retry_after: null,
        });
        return out("RENDERING", 20 + Math.round(((index + 1) / total) * 70), { segment_urls: clips });
      }

      return finish(clips[0]!, "video", clips);
    }

    /* ---------------- Recuperação de job travado ---------------- */
    const claimedAt = job.claimed_at ? Date.parse(job.claimed_at) : 0;
    if (claimedAt && Date.now() - claimedAt > STALE_MS) {
      return fail("Job expirou sem resposta do motor. Tente novamente.");
    }
    return out(job.state, job.progress ?? 10);
  } catch (e) {
    const err = e as EngineError;
    const c = classifyError(err);
    if (c.kind === "transient") {
      return defer(c.message, Math.max(5000, c.retryAfterMs * 3));
    }
    return fail(c.message ?? "Falha inesperada no motor Nexora.");
  } finally {
    await releaseLease(job.id, lease);
  }
}
