import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Narração nativa Nexora — síntese de voz sob demanda para o Criador de Criativos.
 */

const Schema = z.object({
  text: z.string().min(1).max(8000),
  voice: z.string().max(30).optional(),
  speed: z.number().min(0.5).max(2).optional(),
});

export const generateNarration = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Schema.parse(d))
  .handler(async ({ data }) => {
    const { synthesizeNarration, bytesToDataUrl, normalizeVoice } = await import(
      "./nexora-voice-engine.server"
    );
    const bytes = await synthesizeNarration({
      text: data.text,
      voice: data.voice,
      speed: data.speed,
    });
    return { dataUrl: bytesToDataUrl(bytes), voice: normalizeVoice(data.voice) };
  });
