/** IA arquiteta de produto: expande qualquer pedido de SaaS (simples ou detalhado) em escopo executivo do nicho. Falha → "" (segue com o pedido original). */
import { createOpenAI } from "@ai-sdk/openai";
import { streamText } from "ai";
import { cleanBrief } from "./enrich";

const SYSTEM = `Você é arquiteto de produto sênior de SaaS empresariais (padrão Linear, Stripe, HubSpot). Leia o pedido INTEIRO e escreva um escopo executivo curto, em tópicos, em português:
1) NICHO e público exato (quem usa no dia a dia, quem decide).
2) MÓDULOS com o vocabulário real do nicho (ex.: clínica → Agenda, Prontuários, Convênios, Salas), no máximo 8, agrupados por área (Operação, Financeiro, Gestão…).
3) FLUXOS: as 3–5 jornadas principais, com etapas/status reais de cada uma.
4) INDICADORES que o dono acompanha: 1 métrica mestra + 3–5 secundárias, com fórmula (ex.: taxa de faltas = faltas ÷ consultas).
5) CAMPOS essenciais por módulo (tipo: texto, dinheiro, data, status…).
6) DIREÇÃO VISUAL: densidade, hierarquia e tom adequados ao nicho; cor só se o pedido citar ou o nicho pedir.
Regras: mantenha tudo que o dono escreveu (nomes, abas, planos, preços, cores) sem trocar; só complemente o que faltar. Nunca invente números, clientes, depoimentos, preços ou planos. Sem introdução, sem markdown pesado, até 350 palavras.`;

export async function enrichSaasPrompt(prompt: string): Promise<string> {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) return "";
  try {
    const openai = createOpenAI({ baseURL: "https://ai.gateway.lovable.dev/v1", apiKey: key, headers: { "Lovable-API-Key": key, "X-Lovable-AIG-SDK": "vercel-ai-sdk" } });
    const result = streamText({ model: openai.chat("google/gemini-3-flash-preview"), maxRetries: 0, abortSignal: AbortSignal.timeout(15_000), system: SYSTEM, prompt: prompt.slice(0, 6000) });
    return cleanBrief(await result.text);
  } catch (e) {
    console.warn("[saas-enrich] IA indisponível", (e as Error).message);
    return "";
  }
}
