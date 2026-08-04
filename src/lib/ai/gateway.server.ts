/**
 * NEXORA — AI ROUTER (INTERNAL REPLACEMENT)
 * 
 * BLOQUEIO DEFINITIVO: O uso de IAs externas (OpenAI, Anthropic, etc.) 
 * está TERMINANTEMENTE PROIBIDO.
 */

export type TaskType = "simple" | "medium" | "complex";

export class ExternalAiBlockedError extends Error {
  constructor(feature: string) {
    super(`[EXTERNAL_AI_BLOCKED] A funcionalidade "${feature}" tentou invocar uma IA externa, o que é terminantemente proibido pela política de soberania da Nexora.`);
    this.name = "ExternalAiBlockedError";
  }
}

export interface GenerateResult {
  text: string;
  output?: any;
  provider: string;
  model: string;
  attempts: number;
  latencyMs: number;
  raw: any;
}

export const aiGateway = {
  generate: async (opts: any): Promise<GenerateResult> => {
    throw new ExternalAiBlockedError(opts?.flow ?? "unknown");
  }
};

export function resolveChainModels(_taskType?: TaskType): any[] {
  return [];
}

export function getProviderHealth() {
  return { status: "blocked", reason: "External AI purge complete" };
}
