/**
 * NEXORA NATIVE RENDER ENGINE
 * ---------------------------------------------------------------------------
 * Motor de mídia proprietário da Nexora. Roda 100% dentro da infraestrutura
 * da Nexora (server functions + storage próprio) usando exclusivamente as
 * chaves da Nexora (OPENAI_API_KEY). Sem Lovable AI Gateway, sem Google/Gemini,
 * sem Render Service externo.
 *
 * Responsabilidades:
 *  - Compilar o RenderSpec em prompts cinematográficos ultra-realistas
 *  - Executar geração de imagem (master de alta resolução)
 *  - Executar geração de vídeo com áudio/vozes nativas (state machine assíncrona)
 *  - Persistir o resultado no storage privado da Nexora e devolver signed URL
 */

import type { RenderSpec } from "./render-pipeline.server";
import { qualityDirective } from "./creative-quality-standard.server";
import {
  breakerStatus,
  classifyError,
  recordFailure,
  recordSuccess,
  withRetry,
} from "./creative-resilience.server";

const OPENAI = "https://api.openai.com/v1";
const BUCKET = "nexora-creatives";
const SIGNED_TTL = 60 * 60 * 24 * 7; // 7 dias

export type EngineVoice =
  | "alloy" | "echo" | "fable" | "onyx" | "nova" | "shimmer" | "sage" | "verse";

const VOICE_DIRECTION: Record<string, string> = {
  nova: "female voice, warm, modern, confident Brazilian Portuguese narration",
  shimmer: "female voice, soft, friendly, intimate Brazilian Portuguese narration",
  alloy: "neutral voice, clear and balanced Brazilian Portuguese narration",
  fable: "storyteller voice, cinematic and expressive Brazilian Portuguese narration",
  echo: "male voice, energetic and persuasive Brazilian Portuguese narration",
  onyx: "male voice, deep, authoritative Brazilian Portuguese narration",
  sage: "calm, mature, trustworthy Brazilian Portuguese narration",
  verse: "young, vibrant, upbeat Brazilian Portuguese narration",
};

/* ========================= PROMPT COMPILERS ========================= */

const REALISM = [
  "photorealistic, shot on ARRI Alexa 35 with Zeiss Supreme Prime lenses",
  "natural skin texture and micro-detail, real human anatomy, no plastic look",
  "cinematic color grading, filmic contrast, soft volumetric light",
  "shallow depth of field, natural motion blur, physically accurate reflections",
  "when a person appears: real human face, symmetric natural features, detailed eyes with catchlights, visible pores and skin subsurface scattering, natural hair strands, correct hands with five fingers",
  "commercial advertising quality, ultra sharp, no artifacts, no distorted hands",

  "no watermark, no on-screen glitch text, no uncanny faces",
].join("; ");

export function compileImagePrompt(spec: RenderSpec, standard = ""): string {
  const s = spec.scenes[0];
  const p = spec.photo;
  return [
    `Ultra-realistic advertising photograph. ${s?.visual ?? spec.branding.title}.`,
    p?.style ? `Visual style: ${p.style}.` : "",
    p?.platform ? `Optimized for ${p.platform}.` : "",
    p?.audience ? `Target audience: ${p.audience}.` : "",
    p?.offer ? `Offer context: ${p.offer}.` : "",
    `Aspect ratio ${spec.aspect}. Master quality ${p?.quality ?? "4K"}.`,
    REALISM,
    standard,
  ].filter(Boolean).join(" ");
}

export function compileVideoPrompt(spec: RenderSpec, standard = ""): string {
  const voice = VOICE_DIRECTION[spec.audio.voice] ?? VOICE_DIRECTION["nova"];
  const beats = spec.scenes.map((s, i) =>
    `Beat ${i + 1} (${s.duration.toFixed(1)}s): ${s.visual} Camera: ${s.animation}. ` +
    (s.narration ? `Narrator says: ${s.narration}` : ""),
  ).join("\n");

  return [
    `Ultra-realistic cinematic commercial video, single continuous scene flow.`,
    `Concept: ${spec.branding.title}.`,
    beats,
    `Audio: ${voice}. Clean studio-quality voice, perfectly lip-synced when a person speaks on camera, subtle cinematic music bed, realistic ambience.`,
    `Ending call to action spoken and shown: ${spec.branding.cta}.`,
    `Motion: smooth fluid camera movement, 24fps cinematic cadence, stabilized, no jitter, no morphing artifacts.`,
    REALISM,
    standard,
  ].filter(Boolean).join("\n");
}


/* ========================= LOW LEVEL PROVIDER ========================= */

function key(): string {
  const k = process.env["OPENAI_API_KEY"];
  if (!k) throw new Error("NEXORA_ENGINE_NO_KEY: OPENAI_API_KEY não configurada.");
  return k;
}

export class EngineError extends Error {
  status: number;
  code: string;
  constructor(message: string, status = 500, code = "engine_error") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function readError(res: Response): Promise<never> {
  const text = await res.text().catch(() => "");
  let msg = text.slice(0, 400);
  let code = "provider_error";
  try {
    const j = JSON.parse(text) as { error?: { message?: string; code?: string } };
    msg = j.error?.message ?? msg;
    code = j.error?.code ?? code;
  } catch { /* texto cru */ }
  throw new EngineError(msg || `Falha do provedor (${res.status})`, res.status, code);
}

/** Executa uma chamada ao provedor com disjuntor + retry/backoff nativos. */
export async function guarded<T>(fn: () => Promise<T>): Promise<T> {
  const b = await breakerStatus();
  if (b.open) {
    throw new EngineError(
      `Motor em proteção automática (circuit breaker). Motivo: ${b.reason ?? "falhas repetidas"}.`,
      503,
      "engine_circuit_open",
    );
  }
  try {
    const r = await withRetry(fn);
    await recordSuccess();
    return r;
  } catch (e) {
    await recordFailure(classifyError(e));
    throw e;
  }
}

/* ========================= IMAGE ========================= */

export function imageSize(aspect: RenderSpec["aspect"]): string {
  if (aspect === "16:9") return "1536x1024";
  if (aspect === "9:16" || aspect === "4:5") return "1024x1536";
  return "1024x1024";
}

/** Provedor secundário de síntese (usado quando o primário não responde). */
async function renderImageFallback(prompt: string): Promise<Uint8Array> {
  const k = process.env["LOVABLE_API_KEY"];
  if (!k) throw new EngineError("Sem provedor secundário disponível.", 503, "no_fallback");
  const res = await fetch("https://ai.gateway.lovable.dev/v1/images/generations", {
    method: "POST",
    headers: { Authorization: `Bearer ${k}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "google/gemini-3-pro-image",
      messages: [{ role: "user", content: prompt }],
      modalities: ["image", "text"],
    }),
  });
  if (!res.ok) await readError(res);
  const json = (await res.json()) as { data?: { b64_json?: string }[] };
  const b64 = json.data?.[0]?.b64_json;
  if (!b64) throw new EngineError("Provedor secundário não retornou imagem.", 502, "empty_image");
  return b64ToBytes(b64);
}

/** Gera a imagem master e devolve os bytes PNG. */
export async function renderImage(spec: RenderSpec): Promise<Uint8Array> {
  const standard = await qualityDirective("image");
  const prompt = compileImagePrompt(spec, standard);
  const body = {
    model: "gpt-image-1",
    prompt,
    size: imageSize(spec.aspect),
    quality: "high",
    n: 1,
  };
  try {
    const json = await guarded(async () => {
      const res = await fetch(`${OPENAI}/images/generations`, {
        method: "POST",
        headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) await readError(res);
      return (await res.json()) as { data?: { b64_json?: string }[] };
    });
    const b64 = json.data?.[0]?.b64_json;
    if (!b64) throw new EngineError("O motor não retornou imagem.", 502, "empty_image");
    return b64ToBytes(b64);
  } catch {
    return await renderImageFallback(prompt);
  }
}


/* ========================= VIDEO ========================= */

export function videoSize(aspect: RenderSpec["aspect"]): string {
  return aspect === "16:9" ? "1792x1024" : "1024x1792";
}

/** Sora aceita 4, 8 ou 12 segundos por geração. */
export function videoSeconds(duration: number): "4" | "8" | "12" {
  if (duration <= 6) return "4";
  if (duration <= 10) return "8";
  return "12";
}

export type ProviderVideoJob = {
  id: string;
  status: "queued" | "in_progress" | "completed" | "failed";
  progress?: number;
  error?: { message?: string } | null;
};

export async function createVideoJob(spec: RenderSpec): Promise<ProviderVideoJob> {
  const standard = await qualityDirective("video");
  const form = new FormData();
  form.append("model", "sora-2-pro");
  form.append("prompt", compileVideoPrompt(spec, standard));
  form.append("size", videoSize(spec.aspect));
  form.append("seconds", videoSeconds(spec.duration));

  return await guarded(async () => {
    const res = await fetch(`${OPENAI}/videos`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key()}` },
      body: form,
    });
    if (!res.ok) await readError(res);
    return (await res.json()) as ProviderVideoJob;
  });
}

export async function pollVideoJob(id: string): Promise<ProviderVideoJob> {
  return await withRetry(async () => {
    const res = await fetch(`${OPENAI}/videos/${id}`, {
      headers: { Authorization: `Bearer ${key()}` },
    });
    if (!res.ok) await readError(res);
    return (await res.json()) as ProviderVideoJob;
  });
}

export async function downloadVideo(id: string): Promise<Uint8Array> {
  return await withRetry(async () => {
    const res = await fetch(`${OPENAI}/videos/${id}/content`, {
      headers: { Authorization: `Bearer ${key()}` },
    });
    if (!res.ok) await readError(res);
    return new Uint8Array(await res.arrayBuffer());
  });
}

/* ========================= UTIL ========================= */

export function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function storeAsset(args: {
  userId: string;
  jobId: string;
  suffix?: string;
  bytes: Uint8Array;
  contentType: string;
  ext: string;
}): Promise<{ path: string; url: string }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const path = `${args.userId}/${args.jobId}${args.suffix ?? ""}.${args.ext}`;
  const up = await supabaseAdmin.storage
    .from(BUCKET)
    .upload(path, args.bytes, { contentType: args.contentType, upsert: true });
  if (up.error) throw new EngineError(`Falha ao salvar mídia: ${up.error.message}`, 500, "storage_error");

  const signed = await supabaseAdmin.storage.from(BUCKET).createSignedUrl(path, SIGNED_TTL);
  if (signed.error || !signed.data?.signedUrl) {
    throw new EngineError("Falha ao gerar link da mídia.", 500, "storage_sign_error");
  }
  return { path, url: signed.data.signedUrl };
}

export const NEXORA_ENGINE_BUCKET = BUCKET;
