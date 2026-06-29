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

export function normalizePipelineCategory(c: string | null | undefined): PipelineCategory | null {
  const value = (c ?? "").toLowerCase().trim();
  if (!value) return null;
  if (["app", "aplicativo", "mobile", "software", "plataforma"].includes(value)) return "saas";
  if (["loja", "loja-online", "loja_virtual", "commerce"].includes(value)) return "ecommerce";
  if (["crm", "erp", "sistema", "sistema-interno", "gestao", "gestão"].includes(value)) return "internal";
  if (isSystemCategory(value) || isWebCategory(value)) return value;
  return null;
}

export function inferPipelineCategory(prompt: string): PipelineCategory | null {
  const text = prompt.toLowerCase();
  if (/\b(e-?commerce|loja\s+(online|virtual)|cat[áa]logo|carrinho|checkout|pedido|produto)\b/i.test(text)) return "ecommerce";
  if (/\b(marketplace|multi\s*vendedor|vendedores|compradores|intermediar|an[úu]ncios?)\b/i.test(text)) return "marketplace";
  // SaaS costuma citar dashboard/relatórios como módulos internos; a intenção de produto/plataforma tem prioridade.
  if (/\b(saas|software|plataforma|aplicativo|app\b|login|assinaturas?|planos?|usu[áa]rios?|multi\s*tenant|recorr[êe]ncia|billing|faturamento)\b/i.test(text)) return "saas";
  if (/\b(crm|erp|sistema\s+interno|gest[ãa]o|opera[çc][ãa]o|clientes|funil|estoque|agenda)\b/i.test(text)) return "internal";
  if (/\b(dashboard|painel|m[ée]tricas|relat[óo]rios?|bi|analytics|indicadores?)\b/i.test(text)) return "dashboard";
  if (/\b(landing|p[áa]gina\s+de\s+vendas|site\s+institucional|portf[óo]lio|one\s*page)\b/i.test(text)) return "web";
  return null;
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
