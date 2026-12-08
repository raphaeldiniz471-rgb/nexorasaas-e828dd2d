import { buildCodePrompt, CODE_SYSTEM, extractScript, type CodeRequest } from "./route";

/** Uma chamada de IA por tentativa (cadeia do Assistente). null = IA indisponível; "" = não precisa de código. */
export async function writeScript(req: CodeRequest): Promise<string | null> {
  const messages = [{ role: "user" as const, content: buildCodePrompt(req) }];
  const { lovableGenerate } = await import("../lovable-ai.server");
  let raw = await lovableGenerate(CODE_SYSTEM, messages);
  if (!raw) {
    const { geminiGenerate } = await import("../gemini.server");
    raw = await geminiGenerate(CODE_SYSTEM, messages, { timeoutMs: 20_000 });
  }
  return raw === null ? null : extractScript(raw);
}
