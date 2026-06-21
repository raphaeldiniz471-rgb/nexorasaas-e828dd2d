/**
 * NEXORA — BLOQUEIO DURO.
 *
 * Lovable AI Gateway está PROIBIDO em produção. Toda IA da Nexora deve passar
 * pelo gateway próprio em `@/lib/ai/gateway.server` usando OPENAI_API_KEY,
 * GEMINI_API_KEY e ANTHROPIC_API_KEY.
 *
 * Este módulo permanece apenas para falhar com erro claro caso algum código
 * legado ainda importe `createLovableAiGatewayProvider`.
 */
const NEXORA_LOVABLE_BLOCKED =
  "[NEXORA_LOVABLE_BLOCKED] Lovable AI Gateway está proibido. " +
  "Use aiGateway.generate() de '@/lib/ai/gateway.server' (OpenAI/Gemini/Claude).";

export const createLovableAiGatewayProvider = (_lovableApiKey?: string): ((model: string) => never) => {
  throw new Error(NEXORA_LOVABLE_BLOCKED);
};

export function assertNoLovableKey(): void {
  // sentinela: nenhum código deve depender de LOVABLE_API_KEY
  if (process.env.LOVABLE_API_KEY) {
    // não lança aqui (a chave pode existir como artefato), mas registra
    console.warn("[NEXORA] LOVABLE_API_KEY presente no ambiente, mas seu uso está bloqueado.");
  }
}
