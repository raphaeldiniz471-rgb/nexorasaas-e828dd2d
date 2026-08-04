export class ExternalAiBlockedError extends Error {
  constructor(feature: string) {
    super("[EXTERNAL_AI_BLOCKED] " + feature);
    this.name = "ExternalAiBlockedError";
  }
}
export const aiGateway = {
  generate: async () => { throw new ExternalAiBlockedError("generate"); }
};
