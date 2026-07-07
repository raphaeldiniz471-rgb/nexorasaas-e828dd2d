import { TASTE_SKILLS_CREATIVE_DIRECTIVE } from "@/lib/taste-skills";

/**
 * Nexora Creative Engine — núcleo de geração (server-only).
 * Usa apenas o AI Gateway interno (LOVABLE_API_KEY). Nenhum provedor externo.
 */

export type Voice = "alloy" | "echo" | "fable" | "onyx" | "nova" | "shimmer";

export type CreativeBody = {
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

export type CreativeResult = {
  engine: "Nexora Creative Engine";
  mode: "photo" | "video";
  images: Array<{ dataUrl: string; caption: string; narration: string }>;
  copy: Record<string, unknown>;
  duration: number;
  frames?: number;
  voice?: Voice;
  script?: string;
  audio?: { dataUrl: string; mime: string } | null;
};

export function framesFromDuration(duration: number): number {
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

function buildNarrationScript(b: CreativeBody): string {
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

function buildEnginePrompt(b: CreativeBody, refs: string[]): string {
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

async function generateViaInternal(
  key: string,
  prompt: string,
): Promise<string | null> {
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

async function engineGenerate(prompt: string): Promise<string | null> {
  const ik = process.env.LOVABLE_API_KEY;
  if (!ik) return null;
  for (let i = 0; i < 4; i++) {
    try {
      const r = await generateViaInternal(ik, prompt);
      if (r) return r;
    } catch { /* segue */ }
    if (i < 3) await new Promise((res) => setTimeout(res, 400 + i * 300));
  }
  return null;
}

/**
 * Gera o criativo completo (imagens + copy + narração + voz).
 * Puro — recebe o body e retorna o resultado ou lança erro.
 */
export async function generateCreative(
  body: CreativeBody,
  refUrls: string[],
): Promise<CreativeResult> {
  const aspect = body.aspect ?? "9:16";
  const mode = body.mode ?? (body.frames && body.frames > 1 ? "video" : "photo");
  const duration = Math.max(5, Math.min(60, Math.floor(body.duration ?? 10)));
  const frames =
    mode === "video"
      ? Math.max(2, Math.min(6, Math.floor(body.frames ?? framesFromDuration(duration))))
      : 1;

  const enginePrompt = buildEnginePrompt({ ...body, aspect }, refUrls);

  // Geração paralela das cenas — corta o tempo total drasticamente
  const tasks = Array.from({ length: frames }, (_, i) => {
    const perFrame =
      frames > 1
        ? `${enginePrompt}\nCena ${i + 1} de ${frames}: continuidade visual, mesma identidade, variação de ângulo/momento.`
        : enginePrompt;
    return engineGenerate(perFrame);
  });
  const settled = await Promise.all(tasks);
  const generated: string[] = [];
  for (const img of settled) {
    if (img) generated.push(img);
    else if (generated.length) generated.push(generated[generated.length - 1]);
  }

  if (!generated.length) {
    throw new Error("NEXORA_ENGINE_EMPTY");
  }

  const headline = (body.offer || body.product || body.prompt).slice(0, 80);
  const cta = body.cta || "Saiba mais agora";
  const copy = {
    title: (body.product || body.prompt).slice(0, 60),
    headline,
    subheadline: body.audience ? `Feito para ${body.audience}` : "Resultados reais, hoje.",
    description: body.prompt,
    caption: `${headline}\n\n${body.prompt}\n\n👉 ${cta}`,
    cta,
    hashtags: [body.niche, body.platform, body.objective, "nexora", "criativos"]
      .filter(Boolean)
      .map((s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "")),
  };

  if (mode === "photo") {
    return {
      engine: "Nexora Creative Engine",
      mode: "photo",
      images: [{ dataUrl: generated[0], caption: body.prompt, narration: "" }],
      copy,
      duration: 0,
    };
  }

  const script = buildNarrationScript(body);
  const narrations = splitNarration(script, generated.length);
  const images = generated.map((u, i) => ({
    dataUrl: u,
    caption: body.prompt,
    narration: narrations[i] ?? "",
  }));

  const voice: Voice = body.voice ?? "nova";
  const lovableKey = process.env.LOVABLE_API_KEY;
  const audio = lovableKey ? await synthesizeVoice(lovableKey, script, voice) : null;

  return {
    engine: "Nexora Creative Engine",
    mode: "video",
    images,
    copy,
    duration,
    frames: generated.length,
    voice,
    script,
    audio,
  };
}
