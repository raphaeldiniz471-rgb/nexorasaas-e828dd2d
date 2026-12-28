/** Gemini direto (chave GEMINI_API_KEY do projeto). Tenta modelos em cadeia; devolve null em falha. */
const MODELS = ["gemini-flash-lite-latest", "gemini-flash-latest", "gemini-3.8-flash"];

export async function geminiGenerate(
  system: string,
  messages: { role: "user" | "assistant"; content: string }[],
  opts?: { timeoutMs?: number },
): Promise<string | null> {
  const key = process.env["GEMINI_API_KEY"];
  if (!key) return null;
  const contents = messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));
  const deadline = Date.now() + (opts?.timeoutMs ?? 20000);
  for (const model of MODELS) {
    const left = deadline - Date.now();
    if (left < 500) break;
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(left),
        body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents }),
      });
      if (!r.ok) { console.error("[gemini]", model, r.status); continue; }
      const j: any = await r.json();
      const text = (j?.candidates?.[0]?.content?.parts ?? []).map((p: any) => p?.text ?? "").join("").trim();
      if (text) return text;
    } catch (e) {
      console.error("[gemini]", model, (e as Error)?.message);
    }
  }
  return null;
}
