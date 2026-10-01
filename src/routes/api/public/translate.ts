import { createFileRoute } from "@tanstack/react-router";
import { nativeTranslateBatch, type TargetLang } from "@/lib/native-translate.server";
import { externalAiAvailable } from "@/lib/ai/native-sovereign.server";

/**
 * Endpoint público de tradução de UI (apresentação apenas).
 * Recebe { texts: string[], target: "en-US" | "es-ES" | "pt-BR" }
 * Retorna { translations: Record<original, traduzido> }
 */

const LANG_NAME: Record<string, string> = {
  en: "English",
  es: "Spanish",
  fr: "French",
  de: "German",
  it: "Italian",
  "pt-PT": "European Portuguese",
  "pt-BR": "Brazilian Portuguese",
};

async function callOpenAI(system: string, prompt: string): Promise<string> {
  const key = process.env["OPENAI_API_KEY"];
  if (!key) throw new Error("no-openai");
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      temperature: 0,
      messages: [
        { role: "system", content: system },
        { role: "user", content: prompt },
      ],
    }),
  });
  if (!r.ok) throw new Error(`openai ${r.status}`);
  const j = (await r.json()) as any;
  return String(j?.choices?.[0]?.message?.content ?? "");
}

async function callAnthropic(system: string, prompt: string): Promise<string> {
  const key = process.env["ANTHROPIC_API_KEY"];
  if (!key) throw new Error("no-anthropic");
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-3-5-haiku-20241022",
      max_tokens: 4000,
      temperature: 0,
      system,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!r.ok) throw new Error(`anthropic ${r.status}`);
  const j = (await r.json()) as any;
  return String(j?.content?.[0]?.text ?? "");
}

export const Route = createFileRoute("/api/public/translate")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: { texts?: unknown; target?: unknown };
        try {
          body = (await request.json()) as typeof body;
        } catch {
          return Response.json({ translations: {}, error: "bad-json" }, { status: 400 });
        }

        const target = String(body.target ?? "");
        const texts = Array.isArray(body.texts)
          ? (body.texts as unknown[])
              .filter((t): t is string => typeof t === "string" && t.trim().length > 0)
              .slice(0, 120)
              .map((t) => t.slice(0, 400))
          : [];

        if (!LANG_NAME[target] || target === "pt-BR" || texts.length === 0) {
          return Response.json({ translations: {} });
        }

        const system =
          `You are a UI localization engine. Translate each string to ${LANG_NAME[target]}. ` +
          `Keep brand names (Nexora), numbers, emojis, URLs and placeholders unchanged. ` +
          `Preserve capitalization style. Return ONLY a JSON array: [{"i":number,"t":"translation"}]. No markdown.`;
        const prompt = JSON.stringify(texts.map((t, i) => ({ i, t })));

        // Camada 1 — tradução nativa da Nexora (sem IA externa, sem rede).
        const native = nativeTranslateBatch(texts, target as TargetLang);
        const missing = texts.filter((t) => !native[t]);
        if (missing.length === 0 || !externalAiAvailable()) {
          return Response.json({ translations: native, engine: "native" });
        }

        // Camada 2 — refino opcional apenas para o que o dicionário não cobre.
        let raw = "";
        try {
          raw = await callOpenAI(system, JSON.stringify(missing.map((t, i) => ({ i, t }))));
        } catch {
          try {
            raw = await callAnthropic(system, JSON.stringify(missing.map((t, i) => ({ i, t }))));
          } catch {
            return Response.json({ translations: native, engine: "native" });
          }
        }

        const out: Record<string, string> = { ...native };
        try {
          const cleaned = raw.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
          const start = cleaned.indexOf("[");
          const end = cleaned.lastIndexOf("]");
          const json = start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned;
          const parsed = JSON.parse(json) as Array<{ i: number; t: string }>;
          for (const item of parsed) {
            const src = missing[item.i];
            if (src && typeof item.t === "string" && item.t.trim()) out[src] = item.t;
          }
        } catch {
          /* mantém original */
        }

        return Response.json({ translations: out });
      },
    },
  },
});
