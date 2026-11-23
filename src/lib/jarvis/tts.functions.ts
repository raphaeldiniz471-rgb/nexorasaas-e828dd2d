import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Voz da Sora gerada no servidor (Microsoft Antonio Neural) e devolvida como MP3 — nada é baixado no aparelho.
export const soraSpeak = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { text: string }) => ({ text: String(d?.text ?? "").slice(0, 1500).trim() }))
  .handler(async ({ data }) => {
    if (!data.text) return { audio: "" };
    const { elevenMp3 } = await import("./eleven-tts.server");
    const mp3 = (await elevenMp3(data.text)) ?? (await (await import("./edge-tts.server")).edgeTts(data.text));
    let s = ""; for (let i = 0; i < mp3.length; i += 0x8000) s += String.fromCharCode(...mp3.subarray(i, i + 0x8000));
    return { audio: btoa(s) };
  });
