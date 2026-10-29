/**
 * Gerador da Casca Livre via Lovable AI Gateway: devolve só CSS. Falha → null (visual nativo).
 * Ligado apenas com NEXORA_SHELL_V1="1".
 */
import { createOpenAI } from "@ai-sdk/openai";
import { streamText } from "ai";
import { SHELL_SELECTORS } from "./shell";

export function isShellActive(): boolean {
  return process.env["NEXORA_SHELL_V1"] === "1";
}

export async function requestShellCss(prompt: string, brand: string): Promise<string | null> {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) return null;
  try {
    const openai = createOpenAI({ baseURL: "https://ai.gateway.lovable.dev/v1", apiKey: key, headers: { "Lovable-API-Key": key, "X-Lovable-AIG-SDK": "vercel-ai-sdk" } });
    const result = streamText({
      model: openai.responses("openai/gpt-6-astra"),
      maxRetries: 0,
      system: `Você é diretor de arte de apps mobile premium. Responda SOMENTE CSS puro (sem comentários, sem markdown, sem @import, sem url externas, sem fontes externas) que dê identidade visual única ao app descrito. Use apenas estes seletores e descendentes deles: ${SHELL_SELECTORS.join(", ")}. Variáveis em :root: --bg --fg --card --bd --mu --ac (pode redefini-las). Explore gradientes, sombras, raios, tipografia, bordas, espaçamento e microanimações. Nunca esconda ou mova .m-nav; áreas de toque com no mínimo 44px; contraste legível. Máximo 6000 caracteres.`,
      prompt: `App: ${brand}\nPedido do dono:\n${prompt.slice(0, 4000)}`,
      providerOptions: { openai: { forceReasoning: true, reasoningEffort: "low", store: false, include: ["reasoning.encrypted_content"] } },
    });
    return await result.text;
  } catch (e) {
    console.warn("[shell] IA indisponível, visual nativo", (e as Error).message);
    return null;
  }
}
