/** Geração via Lovable AI Gateway (servidor apenas). Devolve null em falha. */
export async function lovableGenerate(
  system: string,
  messages: { role: "user" | "assistant"; content: string }[],
  opts?: { fast?: boolean },
): Promise<string | null> {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) return null;
  try {
    const { createOpenAI } = await import("@ai-sdk/openai");
    const { streamText, generateText } = await import("ai");
    const lovable = createOpenAI({
      baseURL: "https://ai.gateway.lovable.dev/v1",
      apiKey: key,
      headers: { "Lovable-API-Key": key, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    });
    if (opts?.fast) {
      // Nexora Talk: mesmo modelo, raciocínio oculto desligado — primeiro token em centenas de ms.
      const r = streamText({
        model: lovable.responses("openai/gpt-6-astra"),
        system,
        messages,
        maxRetries: 0,
        providerOptions: { openai: { store: false } },
      });
      return (await r.text).trim() || null;
    }
    const result = streamText({
      model: lovable.responses("openai/gpt-6-astra"),
      system,
      messages,
      maxRetries: 1,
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
    const text = (await result.text).trim();
    return text || null;
  } catch (error) {
    console.error("[assistant] lovable ai falhou:", (error as Error)?.message);
    return null;
  }
}
