/**
 * Porta de entrada universal: a IA lê o pedido inteiro, diz o tipo real do app
 * e lista as linhas que são instrução de tela (não dado). Falha → null; nada muda.
 */
import { createOpenAI } from "@ai-sdk/openai";
import { streamText, Output } from "ai";
import { z } from "zod";

const schema = z.object({
  kind: z.enum(["booking", "delivery", "store", "media", "routine", "saas", "other"]),
  instructionLines: z.array(z.string()),
  booking: z.object({
    appName: z.string(), tagline: z.string().nullable(),
    services: z.array(z.object({ name: z.string(), price: z.number().nullable(), minutes: z.number().nullable(), category: z.string().nullable() })),
    staff: z.array(z.object({ name: z.string(), role: z.string().nullable() })),
    openHour: z.number().nullable(), closeHour: z.number().nullable(),
  }).nullable(),
});

export async function requestPromptRead(prompt: string): Promise<unknown | null> {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) return null;
  try {
    const openai = createOpenAI({ baseURL: "https://ai.gateway.lovable.dev/v1", apiKey: key, headers: { "Lovable-API-Key": key, "X-Lovable-AIG-SDK": "vercel-ai-sdk" } });
    const result = streamText({
      model: openai.responses("openai/gpt-6-astra"),
      maxRetries: 0,
      abortSignal: AbortSignal.timeout(8_000), // leitura rápida; atrasou → leitor nativo
      system: "Você lê pedidos de aplicativos. Leia o texto INTEIRO. 1) kind = o negócio real: booking (agendar horário/serviço: barbearia, salão, clínica, oficina com horário), delivery (pedido de comida/entrega local), store (loja/produtos), media (músicas/vídeos/cursos), routine (rotina/hábitos/treino/progresso pessoal), saas (sistema de gestão interno pedido explicitamente), other. Palavras como 'qualidade de SaaS' ou 'painel administrativo' NÃO definem o tipo. 2) instructionLines = copie LITERALMENTE cada linha que só descreve a tela, campos ou requisitos (ex.: 'Nome', 'Descrição', 'Preço', 'Foto', 'Botão para agendar', 'Design responsivo'). Nunca inclua linhas com nomes reais de produtos, serviços, pessoas, preços ou horários. 3) booking = só quando kind='booking' (senão null): extraia SOMENTE dados reais escritos pelo dono: nome do negócio, slogan, serviços (nome exato, preço em reais, minutos, categoria), profissionais com nome próprio e horário de funcionamento. Tópicos de tela/campos nunca são serviço ou profissional. Nunca invente; use null/lista vazia.",
      prompt: prompt.slice(0, 12000),
      output: Output.object({ schema }),
      providerOptions: { openai: { reasoningEffort: "minimal", store: false } }, // extração direta, sem raciocínio longo
    });
    return await result.output;
  } catch (e) {
    console.warn("[prompt-read] IA indisponível, leitor nativo", (e as Error).message);
    return null;
  }
}
