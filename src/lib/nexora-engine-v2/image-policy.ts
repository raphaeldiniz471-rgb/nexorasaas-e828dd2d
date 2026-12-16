import { isSiteIntent } from "./site/free";
import { readShowcase } from "./site/showcase";
import { hasSovereignTabs } from "./prompt-tabs";
// Site cover generation reuses the existing image executor; uploaded photographs always win.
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
  return isSiteIntent(prompt) || imageSourceFor(prompt).source === "ai_generation" || isModularAppPrompt(prompt) || hasSovereignTabs(prompt) || (isAppIntent(prompt) && isChameleonPrompt(prompt));
}

/** No unsolicited replacement of uploads, explicitly cited missing photos, or literal property photography. */
export function shouldGenerateSiteCover(prompt: string, attachments: number): boolean {
  return isSiteIntent(prompt) && attachments === 0 && !readShowcase(prompt) && !/\bsem\s+(?:fotos?|imagens?|fotografias?)|\bn[aã]o\s+(?:gere|gerar|use|usar)\s+(?:fotos?|imagens?)|\b(?:foto|imagem)\s+\d{1,2}\b/i.test(prompt);
}
