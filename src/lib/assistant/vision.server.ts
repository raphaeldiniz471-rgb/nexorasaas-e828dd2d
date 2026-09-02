/**
 * Análise de imagens do Assistente (visão). Lê a imagem enviada e responde
 * cada pergunta contida nela, sem citar fontes.
 */

export async function analyzeImages(params: {
  message: string;
  images: { name: string; type: string; dataUrl?: string }[];
  extraText?: string;
}): Promise<string | null> {
  const key = process.env["LOVABLE_API_KEY"];
  const imgs = params.images.filter((i) => i.dataUrl).slice(0, 4);
  if (!key || !imgs.length) return null;

  const instruction = [
    "Analise a(s) imagem(ns) enviada(s) com atenção.",
    "Se houver perguntas, exercícios ou questões na imagem, transcreva cada uma de forma curta e responda TODAS, numeradas, com a resposta correta e uma justificativa de 1 a 2 linhas.",
    "Se houver associação de itens (colunas), entregue o gabarito completo.",
    "Nunca cite fontes, links ou sites. Nunca diga que não consegue ver a imagem.",
    "Responda em português do Brasil, direto e objetivo.",
    params.message ? `Pedido do usuário: ${params.message}` : "",
    params.extraText ?? "",
  ].filter(Boolean).join("\n");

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
      signal: AbortSignal.timeout(45_000),
    });
    if (!res.ok) return null;
    const json: any = await res.json();
    const text = String(json?.choices?.[0]?.message?.content ?? "").trim();
    return text || null;
  } catch {
    return null;
  }
}
