import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const schema = z.object({
  texts: z.array(z.string().min(1).max(400)).min(1).max(120),
  target: z.enum(["en-US", "es-ES", "pt-BR"]),
});

const LANG_NAME: Record<string, string> = {
  "en-US": "English (US)",
  "es-ES": "Spanish (Spain)",
  "pt-BR": "Brazilian Portuguese",
};

export const translateStrings = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => schema.parse(data))
  .handler(async ({ data }) => {
    const { aiGateway } = await import("@/lib/ai/gateway.server");

    const payload = data.texts.map((t, i) => ({ i, t }));
    const res = await aiGateway.generate({
      taskType: "simple",
      cacheable: true,
      cacheTtlMs: 24 * 60 * 60 * 1000,
      rateLimit: false,
      flow: "ui-translation",
      brainName: "translator",
      request: {
        system:
          `You are a UI localization engine. Translate each string to ${LANG_NAME[data.target]}.\n` +
          `Rules: keep brand names (Nexora), numbers, emojis, URLs and placeholders unchanged. ` +
          `Preserve capitalization style and length as much as possible. ` +
          `Return ONLY a JSON array of objects: [{"i":number,"t":"translation"}]. No markdown.`,
        prompt: JSON.stringify(payload),
        temperature: 0,
      },
    });

    let out: Record<string, string> = {};
    try {
      const raw = res.text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
      const parsed = JSON.parse(raw) as Array<{ i: number; t: string }>;
      for (const item of parsed) {
        const src = data.texts[item.i];
        if (src && typeof item.t === "string" && item.t.trim()) out[src] = item.t;
      }
    } catch {
      out = {};
    }

    return { translations: out };
  });
