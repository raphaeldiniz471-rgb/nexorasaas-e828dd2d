/**
 * Leitura semântica do pedido de agendamento via Lovable AI Gateway.
 * Separa instrução ("Nome", "Botão para agendar") de dado real (serviços, profissionais, horário).
 * Qualquer falha → null; o leitor nativo assume. Nunca lança.
 */
import { createOpenAI } from "@ai-sdk/openai";
import { streamText, Output } from "ai";
import { z } from "zod";

const schema = z.object({
  appName: z.string(),
  tagline: z.string().nullable(),
  services: z.array(z.object({ name: z.string(), price: z.number().nullable(), minutes: z.number().nullable(), category: z.string().nullable() })),
  staff: z.array(z.object({ name: z.string(), role: z.string().nullable() })),
  openHour: z.number().nullable(),
  closeHour: z.number().nullable(),
});

export async function requestBookingRead(prompt: string): Promise<unknown | null> {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) return null;
  try {
    const openai = createOpenAI({ baseURL: "https://ai.gateway.lovable.dev/v1", apiKey: key, headers: { "Lovable-API-Key": key, "X-Lovable-AIG-SDK": "vercel-ai-sdk" } });
    const result = streamText({
      model: openai.responses("openai/gpt-6-astra"),
      maxRetries: 0,
      system: "Você lê pedidos de aplicativos de agendamento (barbearia, salão, clínica, estúdio). Leia o texto INTEIRO e extraia SOMENTE dados reais escritos pelo dono: nome do negócio, slogan, serviços vendidos (nome exato como escrito, preço em reais, duração em minutos, categoria), profissionais com nome próprio e horário de funcionamento. Tópicos que descrevem a tela ou campos (ex.: 'Nome', 'Descrição', 'Preço', 'Duração estimada', 'Foto', 'Especialidade', 'Biografia', 'Botão para agendar', 'painel administrativo') são INSTRUÇÕES, nunca serviço ou profissional. Se não houver serviços reais, devolva lista vazia. Nunca invente nomes, preços ou horários; use null quando não estiver escrito.",
      prompt: prompt.slice(0, 12000),
      output: Output.object({ schema }),
      providerOptions: { openai: { forceReasoning: true, reasoningEffort: "low", store: false, include: ["reasoning.encrypted_content"] } },
    });
    return await result.output;
  } catch (e) {
    console.warn("[booking] IA indisponível, leitor nativo", (e as Error).message);
    return null;
  }
}
