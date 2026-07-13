declare module "mespeak" {
  const meSpeak: {
    loadConfig(config: unknown): void;
    loadVoice(voice: unknown): void;
    speak(text: string, options?: Record<string, unknown>): string | false;
  };
  export default meSpeak;
}

declare module "mespeak/src/mespeak_config.json" {
  const value: unknown;
  export default value;
}

declare module "mespeak/voices/pt.json" {
  const value: unknown;
  export default value;
}