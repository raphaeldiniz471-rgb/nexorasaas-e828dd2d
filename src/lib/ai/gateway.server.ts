/**
 * NEXORA — AI ROUTER (INTERNAL REPLACEMENT)
 * 
 * BLOQUEIO DEFINITIVO: O uso de IAs externas (OpenAI, Anthropic, etc.) 
 * está TERMINANTEMENTE PROIBIDO.
 * 
 * Este arquivo substitui o gateway externo por uma falha de sistema segura
 * até que as implementações de IA interna sejam concluídas.
 */

export class ExternalAiBlockedError extends Error {
  constructor(feature: string) {
    super(`[EXTERNAL_AI_BLOCKED] A funcionalidade "${feature}" tentou invocar uma IA externa, o que é terminantemente proibido pela política de soberania da Nexora.`);
    this.name = "ExternalAiBlockedError";
  }
}

export const aiGateway = {
  generate: async (opts: { flow: string }) => {
    throw new ExternalAiBlockedError(opts.flow);
  }
};

export function resolveChainModels() {
  return [];
}

export function getProviderHealth() {
  return { status: "blocked", reason: "External AI purge complete" };
}
