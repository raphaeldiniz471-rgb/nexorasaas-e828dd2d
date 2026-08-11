/**
 * NEXORA PIPELINE ROUTER — entrypoint único do criador.
 */
import { classifyProjectIntent, type ProjectIntent } from "./project-intent-classifier";

export const SYSTEM_CATEGORIES = ["ecommerce", "saas", "dashboard", "marketplace", "internal", "application"] as const;
export const WEB_CATEGORIES = ["website", "landing"] as const;

export type PipelineCategory = ProjectIntent | "landing";

export function isSystemCategory(c: string | null | undefined): boolean {
  return !!c && [...SYSTEM_CATEGORIES, "saas", "application", "ecommerce", "marketplace", "internal"].includes(c as any);
}

export function isWebCategory(c: string | null | undefined): boolean {
  return !!c && [...WEB_CATEGORIES, "web", "website"].includes(c as any);
}

export function inferPipelineCategory(prompt: string): PipelineCategory | null {
  return classifyProjectIntent(prompt);
}

export async function pipelineRouter(deps: {
  prompt: string;
  projectId: string;
  category?: string | null;
  runSystem: (input: any) => Promise<unknown>;
  runWeb: (input: any) => Promise<unknown>;
}) {
  const { prompt, projectId, category, runSystem, runWeb } = deps;
  const intent = classifyProjectIntent(prompt);
  const normalized = (category as PipelineCategory) || intent;

  if (!normalized) throw new Error("CATEGORY_REQUIRED");

  if (normalized === "application") {
    return runSystem({ projectId, prompt, category: "application" });
  }

  if (isSystemCategory(normalized)) {
    return runSystem({ projectId, prompt, category: normalized });
  }
  
  return runWeb({ projectId, prompt });
}
