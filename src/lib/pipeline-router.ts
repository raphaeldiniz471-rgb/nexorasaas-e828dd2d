/**
 * NEXORA PIPELINE ROUTER — entrypoint único do criador.
 * Decide entre SYSTEM-FIRST (generateAndPersistSystem) e WEB/LANDING (chatBuilder).
 * Nenhuma geração acontece sem categoria.
 */
export const SYSTEM_CATEGORIES = ["ecommerce", "saas", "dashboard", "marketplace", "internal"] as const;
export const WEB_CATEGORIES = ["web", "landing"] as const;
export type PipelineCategory =
  | (typeof SYSTEM_CATEGORIES)[number]
  | (typeof WEB_CATEGORIES)[number];

export function isSystemCategory(c: string | null | undefined): c is (typeof SYSTEM_CATEGORIES)[number] {
  return !!c && (SYSTEM_CATEGORIES as readonly string[]).includes(c);
}
export function isWebCategory(c: string | null | undefined): c is (typeof WEB_CATEGORIES)[number] {
  return !!c && (WEB_CATEGORIES as readonly string[]).includes(c);
}

export type PipelineDeps = {
  prompt: string;
  projectId: string;
  category: PipelineCategory | string | null | undefined;
  runSystem: (input: { projectId: string; prompt: string; category: (typeof SYSTEM_CATEGORIES)[number] | "web" }) => Promise<unknown>;
  runWeb: (input: { projectId: string; prompt: string }) => Promise<unknown>;
};

export async function pipelineRouter(deps: PipelineDeps) {
  const { prompt, projectId, category, runSystem, runWeb } = deps;
  if (!category) throw new Error("CATEGORY_REQUIRED");
  if (isSystemCategory(category)) {
    return runSystem({ projectId, prompt, category });
  }
  if (isWebCategory(category)) {
    return runWeb({ projectId, prompt });
  }
  throw new Error("INVALID_CATEGORY");
}
