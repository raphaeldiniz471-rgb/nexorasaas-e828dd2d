/** Diretor de arte por visão: recebe o print do SaaS e devolve CSS cirúrgico. Falha/timeout → null. */
import { createOpenAI } from "@ai-sdk/openai";
import { generateText, Output } from "ai";
import { z } from "zod";
import { isValidShot } from "./critique";

export async function requestVisualCritique(shot: string, brand: string, niche: string, timeoutMs = 12_000): Promise<string | null> {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key || !isValidShot(shot)) return null;
  try {
    const openai = createOpenAI({ baseURL: "https://ai.gateway.lovable.dev/v1", apiKey: key, headers: { "Lovable-API-Key": key, "X-Lovable-AIG-SDK": "vercel-ai-sdk" } });
    const r = await generateText({
      model: openai.chat("google/gemini-3-flash-preview"), maxRetries: 0, abortSignal: AbortSignal.timeout(timeoutMs),
      system: `Você é diretor de arte de SaaS de alto padrão (nível Linear/Stripe). Olhe o print e aponte só defeitos reais: botões pesados ou todos iguais (crie hierarquia primário/ghost), texto colado, contraste fraco, cartões sem camadas, números sem destaque, desalinhamento, cores fora da marca. Responda CSS curto (máx. 4000 caracteres) que corrige esses defeitos usando os seletores visíveis (.x-*, .nx-*, button, h1, h2, table). Não mude o layout geral nem esconda navegação. Sem comentários, @import ou url externa. Se estiver ótimo, css vazio.`,
      messages: [{ role: "user", content: [{ type: "text", text: `SaaS: ${brand} — nicho: ${niche}` }, { type: "image", image: shot }] }],
      output: Output.object({ schema: z.object({ css: z.string() }) }),
    });
    return r.output.css || null;
  } catch (e) {
    console.warn("[critique] revisão visual pulada", (e as Error).message);
    return null;
  }
}
