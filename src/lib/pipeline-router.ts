/**
 * NEXORA PIPELINE ROUTER — entrypoint único do criador.
 * Decide entre SYSTEM-FIRST (generateAndPersistSystem) e WEB/LANDING (chatBuilder).
 */
import { classifyProjectIntent, type ProjectIntent } from "./project-intent-classifier";

export const SYSTEM_CATEGORIES = ["ecommerce", "saas", "dashboard", "marketplace", "internal", "application"] as const;
export const WEB_CATEGORIES = ["website", "landing", "web"] as const;

export type PipelineCategory = ProjectIntent | "landing" | "web";

export function isSystemCategory(c: string | null | undefined): boolean {
  const cat = normalizePipelineCategory(c);
  return !!cat && (SYSTEM_CATEGORIES as readonly string[]).includes(cat as any);
}

export function isWebCategory(c: string | null | undefined): boolean {
  const cat = normalizePipelineCategory(c);
  return !!cat && (WEB_CATEGORIES as readonly string[]).includes(cat as any);
}

export function normalizePipelineCategory(c: string | null | undefined): PipelineCategory | null {
  const value = (c ?? "").toLowerCase().trim();
  if (!value) return null;
  
  if (["web", "landing", "website", "institucional", "site"].includes(value)) return "website";
  if (["app", "aplicativo", "application"].includes(value)) return "application";
  if (["saas", "software", "plataforma"].includes(value)) return "saas";
  if (["loja", "ecommerce"].includes(value)) return "ecommerce";
  if (["dashboard", "painel"].includes(value)) return "dashboard";
  if (["marketplace"].includes(value)) return "marketplace" as any;
  if (["internal", "interno"].includes(value)) return "internal" as any;
  
  return value as PipelineCategory;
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
  const normalized = normalizePipelineCategory(category) || intent;

  if (!normalized) throw new Error("CATEGORY_REQUIRED");

  // 11. REGRA DE PRIORIDADE: Classificação explícita decide o pipeline.
  if (isSystemCategory(normalized)) {
    return runSystem({ projectId, prompt, category: normalized });
  }
  
  return runWeb({ projectId, prompt });
}
