/**
 * NEXORA — CORE BRAIN (SOBERANIA INTERNA)
 * 
 * Substituição do nexoraCore para bloquear chamadas externas.
 */

import { ExternalAiBlockedError } from "./ai/gateway.server";

export const nexoraCore = {
  plan: async (input: { flow?: string }) => {
    throw new ExternalAiBlockedError(input.flow ?? "core.plan");
  }
};
