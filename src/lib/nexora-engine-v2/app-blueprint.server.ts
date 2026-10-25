/**
 * Arquiteto de aplicativos via Lovable AI Gateway (cobra dos créditos do workspace).
 * Qualquer falha devolve null → o leitor nativo assume. Nunca lança.
 */
import { createOpenAI } from "@ai-sdk/openai";
import { streamText, Output } from "ai";
import { z } from "zod";

const schema = z.object({
  appName: z.string(),
  tagline: z.string().nullable(),
  addons: z.array(z.object({ name: z.string(), price: z.number() })),
  deliveryFee: z.number().nullable(),
  freeDeliveryOver: z.number().nullable(),
  trackingSteps: z.array(z.string()),
  hasAdmin: z.boolean(),
});

export async function requestAppBlueprint(prompt: string): Promise<unknown | null> {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) return null;
  try {
    const openai = createOpenAI({ baseURL: "https://ai.gateway.lovable.dev/v1", apiKey: key, headers: { "Lovable-API-Key": key, "X-Lovable-AIG-SDK": "vercel-ai-sdk" } });
    const result = streamText({
      model: openai.responses("openai/gpt-6-astra"),
      maxRetries: 0,
      system: "Você é arquiteto de aplicativos de delivery. Leia o pedido e extraia SOMENTE o que está escrito: nome do app, slogan, adicionais pagos (nome e preço), taxa de entrega, valor para frete grátis, etapas de rastreio e se há painel de cozinha/admin. Use null quando não houver. Nunca invente valores.",
      prompt: prompt.slice(0, 8000),
      experimental_output: Output.object({ schema }),
      providerOptions: { openai: { forceReasoning: true, reasoningEffort: "low", store: false, include: ["reasoning.encrypted_content"] } },
    });
    return await result.experimental_output;
  } catch (e) {
    console.warn("[app-blueprint] IA indisponível, usando leitor nativo", (e as Error).message);
    return null;
  }
}
