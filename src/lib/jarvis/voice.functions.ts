// Voz do JARVIS: STT/TTS da OpenAI só no servidor; chaves em segredos do projeto, nunca no navegador.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const b64 = (buf: ArrayBuffer) => { const u = new Uint8Array(buf); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };

export const jarvisTranscribe = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ audio: z.string().min(10).max(14_000_000), mime: z.string().max(60) }).parse(d))
  .handler(async ({ data }) => {
    const key = process.env.OPENAI_STT_API_KEY || process.env.OPENAI_API_KEY;
    if (!key) return { text: "", error: "Voz indisponível" };
    const bin = Uint8Array.from(atob(data.audio), (c) => c.charCodeAt(0));
    const ext = data.mime.includes("mp4") ? "mp4" : data.mime.includes("ogg") ? "ogg" : "webm";
    const fd = new FormData();
    fd.append("file", new Blob([bin], { type: data.mime }), `voz.${ext}`);
    fd.append("model", "whisper-1"); fd.append("language", "pt");
    const r = await fetch("https://api.openai.com/v1/audio/transcriptions", { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: fd });
    if (!r.ok) { console.error("jarvis stt", r.status); return { text: "", error: "Não consegui entender o áudio" }; }
    const j: any = await r.json();
    return { text: String(j.text ?? "").trim(), error: null };
  });

export const jarvisSpeak = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ text: z.string().min(1).max(4000) }).parse(d))
  .handler(async ({ data }) => {
    const key = process.env.OPENAI_TTS_API_KEY || process.env.OPENAI_API_KEY;
    if (!key) return { audio: null };
    const r = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "gpt-4o-mini-tts", voice: "onyx", input: data.text, response_format: "mp3", instructions: "Fale em português do Brasil, tom calmo, preciso e confiante, como um assistente de IA futurista." }),
    });
    if (!r.ok) { console.error("jarvis tts", r.status); return { audio: null }; }
    return { audio: b64(await r.arrayBuffer()) };
  });
