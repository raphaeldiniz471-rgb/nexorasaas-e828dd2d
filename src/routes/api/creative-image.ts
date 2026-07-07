import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { TASTE_SKILLS_CREATIVE_DIRECTIVE } from "@/lib/taste-skills";

/**
 * Nexora Creative Engine — endpoint interno.
 * Toda a geração é apresentada ao usuário como sendo da Nexora.
 * As chaves e nomes de provedores permanecem ocultos: mensagens de erro
 * mencionam apenas "Nexora Creative Engine".
 */

type Voice = "alloy" | "echo" | "fable" | "onyx" | "nova" | "shimmer";
type Body = {
  prompt: string;
  aspect?: "1:1" | "9:16" | "16:9" | "4:5";
  frames?: number;
  duration?: number;
  mode?: "photo" | "video";
  niche?: string;
  platform?: string;
  objective?: string;
  audience?: string;
  product?: string;
  offer?: string;
  cta?: string;
  style?: string;
  quality?: "HD" | "FullHD" | "2K" | "4K" | "8K";
  voice?: Voice;
  brandName?: string;
  brandColors?: string;
};

function framesFromDuration(duration: number): number {
  if (duration <= 5) return 2;
  if (duration <= 10) return 3;
  if (duration <= 15) return 4;
  if (duration <= 20) return 5;
  return 6;
}

function splitNarration(text: string, frames: number): string[] {
  const sentences = text.split(/(?<=[.!?])\s+/).filter((s) => s.trim());
  if (sentences.length >= frames) {
    const per = Math.ceil(sentences.length / frames);
    return Array.from({ length: frames }, (_, i) =>
      sentences.slice(i * per, (i + 1) * per).join(" ").trim() || text,
    );
  }
  const words = text.trim().split(/\s+/);
  const per = Math.max(3, Math.ceil(words.length / frames));
  return Array.from({ length: frames }, (_, i) =>
    words.slice(i * per, (i + 1) * per).join(" ") || text,
  );
}

function cleanForSpeech(text: string): string {
  return text
    .replace(/\((\d+)\s*s?\)/gi, "")
    .replace(/\[[^\]]*\d[^\]]*\]/g, "")
    .replace(/\b\d+\s*(s|seg|segundos?|min|minutos?)\b/gi, "")
    .replace(/\b(cena|frame|take|parte|passo|etapa)\s*\d+\b[:\-–]?/gi, "")
    .replace(/\b\d{1,2}[:.]\d{2}\b/g, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([,.!?])/g, "$1")
    .trim();
}

async function polishScriptWithAI(raw: string, durationSec: number): Promise<string> {
  try {
    const { aiGateway } = await import("@/lib/ai/gateway.server");
    const r = await aiGateway.generate({
      taskType: "simple",
      cacheable: true,
      request: {
        prompt: `Reescreva o roteiro abaixo como uma narração publicitária em português brasileiro, profissional, natural e persuasiva, com aproximadamente ${durationSec} segundos de fala (cerca de ${Math.round(durationSec * 2.6)} palavras). NUNCA mencione números de segundos, tempos, marcações de cena ou instruções técnicas. Corte palavras fracas. Retorne APENAS o texto falado, sem aspas, sem títulos, sem marcadores.\n\nRoteiro bruto:\n${raw}`,
      },
    });
    const out = cleanForSpeech((r.text || "").trim());
    return out.length > 10 ? out : raw;
  } catch {
    return raw;
  }
}

function buildNarrationScript(b: Body): string {
  const parts: string[] = [];
  if (b.audience) parts.push(`${b.audience}, presta atenção.`);
  parts.push(b.prompt.trim().replace(/\s+/g, " "));
  if (b.offer) parts.push(`${b.offer}.`);
  if (b.cta) parts.push(`${b.cta}.`);
  return cleanForSpeech(parts.join(" "));
}

async function synthesizeVoice(
  apiKey: string,
  text: string,
  voice: Voice,
): Promise<{ dataUrl: string; mime: string } | null> {
  try {
    const res = await fetch("https://ai.gateway.lovable.dev/v1/audio/speech", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "openai/gpt-4o-mini-tts",
        input: text.slice(0, 3500),
        voice,
        response_format: "mp3",
      }),
    });
    if (!res.ok) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    let bin = "";
    for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
    const b64 = btoa(bin);
    return { dataUrl: `data:audio/mpeg;base64,${b64}`, mime: "audio/mpeg" };
  } catch {
    return null;
  }
}

function buildEnginePrompt(b: Body, refs: string[]): string {
  const q = b.quality ?? "4K";
  const parts: string[] = [];
  parts.push(
    `Criativo publicitário ${q} ultrarrealista, iluminação cinematográfica de estúdio, composição de nível agência premium, foco perfeito, pele fotográfica, detalhes finos, cores calibradas, alto contraste, ambiente coerente e crível, foto de campanha de marca premium. Sensação de anúncio de TV/Netflix, não IA.`,
  );
  parts.push(`Descrição principal: ${b.prompt}`);
  if (b.product) parts.push(`Produto/serviço: ${b.product}`);
  if (b.offer) parts.push(`Oferta: ${b.offer}`);
  if (b.niche) parts.push(`Nicho: ${b.niche}`);
  if (b.platform) parts.push(`Plataforma: ${b.platform}`);
  if (b.objective) parts.push(`Objetivo: ${b.objective}`);
  if (b.audience) parts.push(`Público-alvo: ${b.audience}`);
  if (b.style) parts.push(`Estilo visual: ${b.style}`);
  parts.push(`Formato: ${b.aspect ?? "1:1"} (respeitar rigorosamente a proporção).`);
  if (refs.length) {
    parts.push(
      `Referências de padrão de qualidade Nexora (usar apenas como guia de fidelidade fotográfica e realismo, não copiar): ${refs
        .slice(0, 4)
        .join(" | ")}`,
    );
  }
  parts.push(
    "REGRA CRÍTICA — ZERO TEXTO: NÃO renderize NENHUM texto, letra, número, palavra, frase, legenda, título, subtítulo, logo, marca d'água, placa, cartaz, outdoor, tela de computador/celular com texto legível, papel escrito, livro aberto, camiseta com escrita, ou QUALQUER forma de escrita/tipografia dentro da imagem. Se aparecer uma tela, monitor, notebook ou celular, ela deve estar apagada, borrada, ou mostrando apenas formas abstratas coloridas — NUNCA letras. Nada de rabiscos que pareçam texto (gibberish). Composição puramente visual. Sem deformações anatômicas — mãos, olhos e dentes perfeitos.",
  );
  parts.push(TASTE_SKILLS_CREATIVE_DIRECTIVE);
  return parts.join("\n");
}

async function generateViaGemini(
  key: string,
  prompt: string,
): Promise<string | null> {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { responseModalities: ["IMAGE", "TEXT"] },
        }),
      },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> } }>;
    };
    const parts = json.candidates?.[0]?.content?.parts ?? [];
    for (const p of parts) {
      const data = p.inlineData?.data;
      if (data) {
        const mime = p.inlineData?.mimeType ?? "image/png";
        return `data:${mime};base64,${data}`;
      }
    }
    return null;
  } catch {
    return null;
  }
}

async function generateViaOpenAI(
  key: string,
  prompt: string,
  aspect: string,
): Promise<string | null> {
  try {
    const size =
      aspect === "9:16" ? "1024x1536"
      : aspect === "16:9" ? "1536x1024"
      : aspect === "4:5" ? "1024x1280"
      : "1024x1024";
    const res = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: "gpt-image-1",
        prompt,
        size,
        quality: "high",
        n: 1,
      }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: Array<{ b64_json?: string }> };
    const b64 = json.data?.[0]?.b64_json;
    return b64 ? `data:image/png;base64,${b64}` : null;
  } catch {
    return null;
  }
}

async function generateViaInternal(
  key: string,
  prompt: string,
): Promise<string | null> {
  // Fallback interno da Nexora Creative Engine (nome do provedor nunca exposto na UI).
  try {
    const res = await fetch("https://ai.gateway.lovable.dev/v1/images/generations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: "openai/gpt-image-1",
        prompt,
        quality: "high",
      }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: Array<{ b64_json?: string }> };
    const b64 = json.data?.[0]?.b64_json;
    return b64 ? `data:image/png;base64,${b64}` : null;
  } catch {
    return null;
  }
}

async function engineGenerate(prompt: string, aspect: string): Promise<string | null> {
  const gk = process.env.GEMINI_API_KEY;
  const ok = process.env.OPENAI_API_KEY;
  const ik = process.env.LOVABLE_API_KEY;
  if (gk) {
    const r = await generateViaGemini(gk, prompt);
    if (r) return r;
  }
  if (ok) {
    const r = await generateViaOpenAI(ok, prompt, aspect);
    if (r) return r;
  }
  if (ik) {
    const r = await generateViaInternal(ik, prompt);
    if (r) return r;
  }
  return null;
}

export const Route = createFileRoute("/api/creative-image")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = request.headers.get("authorization") ?? "";
        if (!auth.startsWith("Bearer "))
          return new Response("Sessão Nexora expirada", { status: 401 });
        const token = auth.slice(7);

        const SUPABASE_URL = process.env.SUPABASE_URL!;
        const SUPABASE_PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY!;
        const authClient = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
          global: { headers: { Authorization: `Bearer ${token}` } },
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data: identity, error } = await authClient.auth.getUser(token);
        if (error || !identity.user)
          return new Response("Sessão Nexora expirada", { status: 401 });
        const userId = identity.user.id;

        let body: Body;
        try {
          body = (await request.json()) as Body;
        } catch {
          return new Response("Requisição inválida para a Nexora Creative Engine", { status: 400 });
        }
        if (!body?.prompt || body.prompt.trim().length < 3) {
          return new Response("Descreva o criativo com pelo menos 3 caracteres.", { status: 400 });
        }
        const aspect = body.aspect ?? "9:16";
        const mode = body.mode ?? (body.frames && body.frames > 1 ? "video" : "photo");
        const duration = Math.max(5, Math.min(60, Math.floor(body.duration ?? 10)));
        const frames =
          mode === "video"
            ? Math.max(2, Math.min(6, Math.floor(body.frames ?? framesFromDuration(duration))))
            : 1;

        // Créditos
        const { data: roles } = await authClient
          .from("user_roles")
          .select("role")
          .eq("user_id", userId);
        const roleSet = new Set((roles ?? []).map((r) => r.role as string));
        const unlimited =
          roleSet.has("admin") ||
          roleSet.has("owner") ||
          String(identity.user.email ?? "").toLowerCase() === "raphaeldiniz471@gmail.com";
        const cost = frames * 2;
        if (!unlimited) {
          const { error: creditErr } = await authClient.rpc("nexora_consume_credits", {
            _user_id: userId,
            _amount: cost,
            _kind: mode === "video" ? "creative_video_generate" : "creative_image_generate",
            _description:
              mode === "video"
                ? `Nexora Creative Engine · vídeo (${frames} cenas, ${duration}s) ${aspect}`
                : `Nexora Creative Engine · imagem ${aspect}`,
            _project_id: undefined as unknown as string,
          });
          if (creditErr) return new Response("NEXORA_NO_CREDITS", { status: 402 });
        }

        // Referências internas de qualidade (invisíveis para o usuário)
        const { data: refsRow } = await authClient
          .from("nexora_creative_references")
          .select("url")
          .limit(8);
        const refUrls = (refsRow ?? []).map((r) => r.url as string).filter(Boolean);

        const enginePrompt = buildEnginePrompt(body, refUrls);

        // Geração
        const generated: string[] = [];
        for (let i = 0; i < frames; i++) {
          const perFrame =
            frames > 1
              ? `${enginePrompt}\nCena ${i + 1} de ${frames}: continuidade visual, mesma identidade, variação de ângulo/momento.`
              : enginePrompt;
          const img = await engineGenerate(perFrame, aspect);
          if (!img) {
            // fallback duro: repete última imagem, ou aborta se nenhuma
            if (generated.length) generated.push(generated[generated.length - 1]);
            else break;
          } else {
            generated.push(img);
          }
        }

        if (!generated.length) {
          // Reembolsa créditos silenciosamente e retorna erro branded
          if (!unlimited) {
            await authClient.rpc("nexora_consume_credits", {
              _user_id: userId,
              _amount: -cost,
              _kind: "creative_refund",
              _description: "Reembolso Nexora Creative Engine",
              _project_id: undefined as unknown as string,
            });
          }
          return new Response(
            "A Nexora Creative Engine está temporariamente sobrecarregada. Tente novamente em instantes.",
            { status: 503 },
          );
        }

        // Copy de marketing embutida (leve, sem chamar outra API)
        const headline = (body.offer || body.product || body.prompt).slice(0, 80);
        const cta = body.cta || "Saiba mais agora";
        const copy = {
          title: (body.product || body.prompt).slice(0, 60),
          headline,
          subheadline: body.audience ? `Feito para ${body.audience}` : "Resultados reais, hoje.",
          description: body.prompt,
          caption: `${headline}\n\n${body.prompt}\n\n👉 ${cta}`,
          cta,
          hashtags: [
            body.niche,
            body.platform,
            body.objective,
            "nexora",
            "criativos",
          ]
            .filter(Boolean)
            .map((s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "")),
        };

        if (mode === "photo") {
          return Response.json({
            engine: "Nexora Creative Engine",
            mode: "photo",
            images: [{ dataUrl: generated[0], caption: body.prompt, narration: "" }],
            copy,
            duration: 0,
          });
        }

        const rawScript = buildNarrationScript(body);
        const script = await polishScriptWithAI(rawScript, duration);
        const narrations = splitNarration(script, generated.length);
        const images = generated.map((u, i) => ({
          dataUrl: u,
          caption: body.prompt,
          narration: narrations[i] ?? "",
        }));

        // TTS Nexora — voz baked no vídeo
        const voice: Voice = body.voice ?? "nova";
        const lovableKey = process.env.LOVABLE_API_KEY;
        const audio = lovableKey
          ? await synthesizeVoice(lovableKey, script, voice)
          : null;

        return Response.json({
          engine: "Nexora Creative Engine",
          mode: "video",
          images,
          copy,
          duration,
          frames: generated.length,
          voice,
          script,
          audio,
        });
      },
    },
  },
});
