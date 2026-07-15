/**
 * NEXORA PIPELINE ROUTER — entrypoint único do criador.
 * Decide entre SYSTEM-FIRST (generateAndPersistSystem) e WEB/LANDING (chatBuilder).
 * Nenhuma geração acontece sem categoria.
 */
import { classifyProjectIntent } from "./project-intent-classifier";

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

export function normalizePipelineCategory(c: string | null | undefined): PipelineCategory | null {
  const value = (c ?? "").toLowerCase().trim();
  if (!value) return null;
  // Categorias de página/site sempre permanecem como "web" — nunca viram SaaS/ecommerce.
  if (["web", "landing", "sales", "vendas", "pagina-de-vendas", "página-de-vendas", "site", "institucional", "portfolio", "portfólio", "one-page", "onepage", "hotsite", "vsl"].includes(value)) return "web";
  if (["app", "aplicativo", "mobile", "software", "plataforma"].includes(value)) return "saas";
  if (["loja", "loja-online", "loja_virtual", "commerce"].includes(value)) return "ecommerce";
  if (["crm", "erp", "sistema", "sistema-interno", "gestao", "gestão"].includes(value)) return "internal";
  if (isSystemCategory(value) || isWebCategory(value)) return value as PipelineCategory;
  return null;
}

export function inferPipelineCategory(prompt: string): PipelineCategory | null {
  // R21/R30 — classificador ÚNICO. Delegamos ao ProjectIntentClassifier
  // e mapeamos a intenção para a categoria do pipeline (que executa
  // apps como SaaS system-first).
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { classifyProjectIntent } = require("./project-intent-classifier") as typeof import("./project-intent-classifier");
  const intent = classifyProjectIntent(prompt);
  if (!intent) return null;
  if (intent === "app") return "saas";        // app roda no pipeline system-first
  return intent;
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
  const normalized = normalizePipelineCategory(category) ?? inferPipelineCategory(prompt);
  if (!normalized) throw new Error("CATEGORY_REQUIRED");
  if (isSystemCategory(normalized)) {
    return runSystem({ projectId, prompt, category: normalized });
  }
  if (isWebCategory(normalized)) {
    return runWeb({ projectId, prompt });
  }
  throw new Error("INVALID_CATEGORY");
}
