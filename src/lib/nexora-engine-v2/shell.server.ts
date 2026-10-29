/**
 * Gerador da Casca Livre via Lovable AI Gateway.
 * Fase 2: devolve CSS + HTML livre da tela inicial (com encaixes nativos). Falha → null (visual nativo).
 * Ligado apenas com NEXORA_SHELL_V1="1".
 */
import { createOpenAI } from "@ai-sdk/openai";
import { streamText, Output } from "ai";
import { z } from "zod";
import { SHELL_SELECTORS, SHELL_SLOTS, type ShellOutput } from "./shell";

export function isShellActive(): boolean {
  return process.env["NEXORA_SHELL_V1"] === "1";
}

const schema = z.object({ css: z.string(), layout: z.string() });

export async function requestShellCss(prompt: string, brand: string): Promise<ShellOutput | null> {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) return null;
  try {
    const openai = createOpenAI({ baseURL: "https://ai.gateway.lovable.dev/v1", apiKey: key, headers: { "Lovable-API-Key": key, "X-Lovable-AIG-SDK": "vercel-ai-sdk" } });
    const result = streamText({
      model: openai.responses("openai/gpt-6-astra"),
      maxRetries: 0,
      system: `Você é diretor de arte de apps mobile premium. Crie uma identidade visual e uma DISPOSIÇÃO DE TELA únicas para o app descrito. Responda dois campos:
1) "layout": HTML da tela inicial (sem <html>/<body>). Use só div, section, header, aside, article, h2, h3, p, span, strong, em, small, ul, li, figure, hr, br, com atributos class/aria-*/role. Posicione livremente estes encaixes nativos (cada um no máximo uma vez, sempre vazio): ${SHELL_SLOTS.map((s) => `<nx-slot name="${s}"></nx-slot>`).join(" ")}. O encaixe "list" é obrigatório. top=saudação, hero=capa, days=dias, prog=progresso, list=tarefas do dia, timer=cronômetro. Crie grids, colunas, faixas, cartões assimétricos, rótulos e títulos de seção próprios com classes iniciadas em "x-". Texto só derivado do pedido: nunca invente números, depoimentos, preços ou dados. Proibido script, eventos, links, imagens, formulários.
2) "css": CSS puro (sem comentários, @import, url externa ou fontes externas) usando seus seletores ".x-*" e estes do núcleo: ${SHELL_SELECTORS.join(", ")}. Variáveis em :root: --bg --fg --card --bd --mu --ac. Gradientes, sombras, raios, tipografia, microanimações. Nunca esconda ou mova .m-nav; toque ≥44px; contraste legível; largura máxima 520px mobile. Máx. 6000 caracteres.`,
      prompt: `App: ${brand}\nPedido do dono:\n${prompt.slice(0, 4000)}`,
      output: Output.object({ schema }),
      providerOptions: { openai: { forceReasoning: true, reasoningEffort: "low", store: false, include: ["reasoning.encrypted_content"] } },
    });
    return await result.output;
  } catch (e) {
    console.warn("[shell] IA indisponível, visual nativo", (e as Error).message);
    return null;
  }
}
