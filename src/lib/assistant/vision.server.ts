/**
 * Análise de imagens do Assistente (visão). Lê a imagem enviada e responde
 * cada pergunta contida nela, sem citar fontes.
 * Canal principal: chave direta do Google (GEMINI_API_KEY); reserva: gateway da Lovable.
 */

const DIRECT_MODELS = ["gemini-flash-latest", "gemini-flash-lite-latest"];

type VisionImage = { name: string; type: string; dataUrl?: string };

function inlinePart(dataUrl: string) {
  const m = /^data:([^;,]+);base64,(.+)$/s.exec(dataUrl);
  return m ? { inline_data: { mime_type: m[1] ?? "image/jpeg", data: m[2] ?? "" } } : null;
}

async function directGemini(instruction: string, imgs: VisionImage[], deadline: number): Promise<string | null> {
  const key = process.env["GEMINI_API_KEY"];
  if (!key) return null;
  const parts = imgs.map((i) => inlinePart(i.dataUrl ?? "")).filter((p) => p !== null);
  if (!parts.length) return null;
  for (const model of DIRECT_MODELS) {
    const left = deadline - Date.now();
    if (left < 1000) break;
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: instruction }, ...parts] }] }),
        signal: AbortSignal.timeout(left),
      });
      if (!res.ok) { console.error("[vision] gemini", model, res.status); continue; }
      const json: any = await res.json();
      const text = (json?.candidates?.[0]?.content?.parts ?? []).map((p: any) => p?.text ?? "").join("").trim();
      if (text) return text;
    } catch (e) {
      console.error("[vision] gemini", model, (e as Error)?.message);
    }
  }
  return null;
}

async function gatewayVision(instruction: string, imgs: VisionImage[], deadline: number): Promise<string | null> {
  const key = process.env["LOVABLE_API_KEY"];
  const left = deadline - Date.now();
  if (!key || left < 1000) return null;
  try {
    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", "Lovable-API-Key": key },
      body: JSON.stringify({
        model: "google/gemini-3.7-flash",
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: instruction },
              ...imgs.map((i) => ({ type: "image_url", image_url: { url: i.dataUrl } })),
            ],
          },
        ],
      }),
      signal: AbortSignal.timeout(left),
    });
    if (!res.ok) { console.error("[vision] gateway", res.status); return null; }
    const json: any = await res.json();
    const text = String(json?.choices?.[0]?.message?.content ?? "").trim();
    return text || null;
  } catch {
    return null;
  }
}

export async function analyzeImages(params: {
  message: string;
  images: VisionImage[];
  extraText?: string;
}): Promise<string | null> {
  const imgs = params.images.filter((i) => i.dataUrl).slice(0, 4);
  if (!imgs.length) return null;

  const instruction = [
    "Analise a(s) imagem(ns) enviada(s) com atenção.",
    "Se houver perguntas, exercícios ou questões na imagem, transcreva cada uma de forma curta e responda TODAS, numeradas, com a resposta correta e uma justificativa de 1 a 2 linhas.",
    "Se houver associação de itens (colunas), entregue o gabarito completo.",
    "Nunca cite fontes, links ou sites. Nunca diga que não consegue ver a imagem.",
    "Responda em português do Brasil, direto e objetivo.",
    params.message ? `Pedido do usuário: ${params.message}` : "",
    params.extraText ?? "",
  ].filter(Boolean).join("\n");

  const deadline = Date.now() + 45_000;
  return (await directGemini(instruction, imgs, deadline)) ?? (await gatewayVision(instruction, imgs, deadline));
}
