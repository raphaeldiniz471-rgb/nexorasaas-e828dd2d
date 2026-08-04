/**
 * NEXORA — CORE BRAIN (SOBERANIA INTERNA)
 */

import { ExternalAiBlockedError } from "./ai/gateway.server";

export const nexoraCore = {
  plan: async (input: any): Promise<{ output: any }> => {
    throw new ExternalAiBlockedError(input?.flow ?? "core.plan");
  }
};
