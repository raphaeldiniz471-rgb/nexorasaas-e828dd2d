/** Geração via Lovable AI Gateway (servidor apenas). Devolve null em falha. */
export async function lovableGenerate(
  system: string,
  messages: { role: "user" | "assistant"; content: string }[],
  opts?: { fast?: boolean },
): Promise<string | null> {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) return null;
  const health = await import("@/lib/talk-core/gateway-health");
  // Sem créditos confirmado há pouco: não espera uma chamada que vai falhar.
  if (health.aiPaused()) return null;
  try {
    const { createOpenAI } = await import("@ai-sdk/openai");
    const { streamText } = await import("ai");
    const lovable = createOpenAI({
      baseURL: "https://ai.gateway.lovable.dev/v1",
      apiKey: key,
      headers: { "Lovable-API-Key": key, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    });
    let streamError: unknown = null;
    const r = streamText({
      model: lovable.responses("openai/gpt-6-astra"),
      system,
      messages,
      maxRetries: opts?.fast ? 0 : 1,
      onError: ({ error }) => { streamError = error; },
      providerOptions: {
        openai: {
          forceReasoning: true,
          reasoningEffort: "low",
          reasoningSummary: "auto",
          store: false,
          include: ["reasoning.encrypted_content"],
        },
      },
    });
    const text = (await Promise.resolve(r.text).catch(() => "")).trim();
    if (streamError) throw streamError;
    health.recordAiResult("ok");
    return text || null;
  } catch (error) {
    const status = Number((error as any)?.statusCode ?? (error as any)?.cause?.statusCode ?? 0);
    health.recordAiResult(status || 500);
    console.error("[assistant] lovable ai falhou:", status || "", (error as Error)?.message);
    return null;
  }
}
