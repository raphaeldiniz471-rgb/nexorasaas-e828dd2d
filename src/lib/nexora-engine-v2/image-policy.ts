import { hasSovereignTabs } from "./prompt-tabs";
// Política de imagens do Motor V2: geração por IA só para sistemas complexos.
// Sites institucionais e landing pages usam upload do usuário ou banco de mídia nativo.
import { detectAppKind, type AppKind } from "./apps";
import { isModularAppPrompt, isAppIntent } from "./app-modular";
import { isChameleonPrompt } from "./chameleon";

export type ImageSource = "ai_generation" | "user_upload_or_native_bank";

export const AI_IMAGE_KINDS: readonly AppKind[] = ["store", "saas", "marketplace", "media"];

export function imageSourceFor(prompt: string): { source: ImageSource; kind: AppKind | null } {
  const kind = detectAppKind(prompt);
  return { kind, source: kind && AI_IMAGE_KINDS.includes(kind) ? "ai_generation" : "user_upload_or_native_bank" };
}

export function canGenerateAiImages(prompt: string): boolean {
  return imageSourceFor(prompt).source === "ai_generation" || isModularAppPrompt(prompt) || hasSovereignTabs(prompt) || (isAppIntent(prompt) && isChameleonPrompt(prompt));
}
