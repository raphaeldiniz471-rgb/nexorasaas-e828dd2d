/** IA lê o pedido de SaaS e projeta as entidades (tabelas/campos). Falha → null; o leitor nativo assume. */
import { createOpenAI } from "@ai-sdk/openai";
import { streamText, Output } from "ai";
import { z } from "zod";
import { normalizeAiEntities } from "./planner";
import type { Requirements } from "../structure";

const schema = z.object({
  entities: z.array(z.object({
    label: z.string(), singular: z.string(),
    fields: z.array(z.object({ label: z.string(), type: z.enum(["text", "email", "phone", "number", "money", "date", "datetime", "status", "longtext"]), required: z.boolean(), options: z.array(z.string()).nullable() })),
  })),
});

const SYSTEM = `Você é o arquiteto de dados de um SaaS. Leia o pedido INTEIRO e devolva as entidades (cadastros/tabelas) que o sistema precisa para funcionar de verdade.
- Use primeiro as entidades e campos escritos pelo usuário, com os nomes dele.
- Complete com as entidades essenciais que o fluxo pedido exige (ex.: CRM com pipeline → Leads, Negócios, Atividades), no máximo 8.
- 3 a 10 campos por entidade; o primeiro é o título. Dinheiro = money, quantidades = number, etapas/situação = status com opções (ex.: Lead, Em negociação, Fechado).
- Nunca crie id, user_id, created_at, usuários ou login (já existem). Nunca invente dados de exemplo, preços ou pessoas.`;

export async function planSaasWithAi(prompt: string): Promise<Requirements | null> {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) return null;
  try {
    const openai = createOpenAI({ baseURL: "https://ai.gateway.lovable.dev/v1", apiKey: key, headers: { "Lovable-API-Key": key, "X-Lovable-AIG-SDK": "vercel-ai-sdk" } });
    const result = streamText({
      model: openai.chat("google/gemini-3-flash-preview"),
      maxRetries: 0,
      abortSignal: AbortSignal.timeout(12_000),
      system: SYSTEM,
      prompt: prompt.slice(0, 8000),
      output: Output.object({ schema }),
    });
    return normalizeAiEntities((await result.output).entities, prompt);
  } catch (e) {
    console.warn("[saas-planner] IA indisponível", (e as Error).message);
    return null;
  }
}
