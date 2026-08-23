/**
 * NEXORA NATIVE VOICE ENGINE (TTS)
 * ---------------------------------------------------------------------------
 * Síntese de voz nativa da Nexora usando o Lovable AI Gateway (/v1/audio/speech).
 * Mesma funcionalidade do sistema de áudio de referência:
 *  - 8 vozes Nexora mapeadas
 *  - direção de tom/ritmo por voz (instructions)
 *  - chunking automático de textos longos
 *  - retry/backoff nativo e erros classificados
 *  - saída MP3 pronta para storage ou data URL
 */

import { withRetry } from "./creative-resilience.server";
import { EngineError, storeAsset } from "./nexora-render-engine.server";

const SPEECH_URL = "https://ai.gateway.lovable.dev/v1/audio/speech";
const TTS_MODEL = "openai/gpt-4o-mini-tts";

export type NexoraVoiceId =
  | "alloy" | "echo" | "fable" | "onyx" | "nova" | "shimmer" | "sage" | "verse";

/** Direção de interpretação por voz (tom, ritmo, energia). */
const VOICE_INSTRUCTIONS: Record<string, string> = {
  nova: "Fale em português do Brasil, voz feminina calorosa, moderna e confiante, ritmo publicitário.",
  shimmer: "Fale em português do Brasil, voz feminina suave, amigável e íntima, ritmo tranquilo.",
  alloy: "Fale em português do Brasil, voz neutra, clara e equilibrada, dicção de locução profissional.",
  fable: "Fale em português do Brasil, voz de contador de histórias, cinematográfica e expressiva.",
  echo: "Fale em português do Brasil, voz masculina energética e persuasiva, ritmo acelerado.",
  onyx: "Fale em português do Brasil, voz masculina grave e autoritária, presença de marca premium.",
  sage: "Fale em português do Brasil, voz calma, madura e confiável, ritmo pausado.",
  verse: "Fale em português do Brasil, voz jovem, vibrante e animada, energia alta.",
};

const SUPPORTED: NexoraVoiceId[] = [
  "alloy", "echo", "fable", "onyx", "nova", "shimmer", "sage", "verse",
];

export function normalizeVoice(voice?: string | null): NexoraVoiceId {
  const v = String(voice ?? "").toLowerCase() as NexoraVoiceId;
  return SUPPORTED.includes(v) ? v : "nova";
}

function gatewayKey(): string {
  const k = process.env["LOVABLE_API_KEY"];
  if (!k) throw new EngineError("NEXORA_VOICE_NO_KEY: motor de voz não configurado.", 500, "voice_no_key");
  return k;
}

/** Divide o texto em blocos seguros, preferindo fronteiras de frase. */
export function chunkNarration(text: string, maxWords = 350): string[] {
  const words = (s: string) => (s.match(/\S+/g) ?? []).length;
  const sentences = text.match(/[^.!?]+[.!?]*\s*/g) ?? [text];
  const chunks: string[] = [];
  let cur = "";
  const flush = () => { if (cur.trim()) chunks.push(cur.trim()); cur = ""; };
  for (const s of sentences) {
    if (words(s) > maxWords) {
      flush();
      const w = s.match(/\S+/g) ?? [];
      for (let i = 0; i < w.length; i += maxWords) chunks.push(w.slice(i, i + maxWords).join(" "));
      continue;
    }
    if (cur && words(cur) + words(s) > maxWords) flush();
    cur += s;
  }
  flush();
  return chunks.length ? chunks : [text];
}

async function speakChunk(text: string, voice: NexoraVoiceId, speed: number): Promise<Uint8Array> {
  return await withRetry(async () => {
    const res = await fetch(SPEECH_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${gatewayKey()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: TTS_MODEL,
        input: text,
        voice,
        instructions: VOICE_INSTRUCTIONS[voice] ?? VOICE_INSTRUCTIONS["nova"],
        response_format: "mp3",
        speed,
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      let msg = body.slice(0, 400);
      try {
        const j = JSON.parse(body) as { error?: { message?: string }; message?: string };
        msg = j.error?.message ?? j.message ?? msg;
      } catch { /* texto cru */ }
      throw new EngineError(
        msg || `Falha na síntese de voz (${res.status})`,
        res.status,
        res.status === 429 ? "rate_limited" : "voice_error",
      );
    }
    return new Uint8Array(await res.arrayBuffer());
  });
}

/** Sintetiza a narração completa (com chunking) e devolve o MP3 concatenado. */
export async function synthesizeNarration(args: {
  text: string;
  voice?: string | null;
  speed?: number;
}): Promise<Uint8Array> {
  const text = args.text.trim();
  if (!text) throw new EngineError("Narração vazia.", 400, "voice_empty_input");
  const voice = normalizeVoice(args.voice);
  const speed = Math.max(0.25, Math.min(4, args.speed ?? 1));

  const parts: Uint8Array[] = [];
  for (const chunk of chunkNarration(text)) {
    parts.push(await speakChunk(chunk, voice, speed));
  }
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) { out.set(p, offset); offset += p.length; }
  return out;
}

/** Sintetiza e persiste no storage privado da Nexora, devolvendo signed URL. */
export async function synthesizeAndStore(args: {
  userId: string;
  jobId: string;
  text: string;
  voice?: string | null;
  speed?: number;
}): Promise<{ path: string; url: string }> {
  const bytes = await synthesizeNarration(args);
  return storeAsset({
    userId: args.userId,
    jobId: args.jobId,
    suffix: "-voice",
    bytes,
    contentType: "audio/mpeg",
    ext: "mp3",
  });
}

export function bytesToDataUrl(bytes: Uint8Array): string {
  let bin = "";
  const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) {
    bin += String.fromCharCode(...bytes.subarray(i, i + CH));
  }
  return `data:audio/mpeg;base64,${btoa(bin)}`;
}
