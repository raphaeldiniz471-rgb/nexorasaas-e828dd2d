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
  // Categorias de página/site sempre permanecem como "web" — nunca viram SaaS/ecommerce.
  if (["web", "landing", "sales", "vendas", "pagina-de-vendas", "página-de-vendas", "site", "institucional", "portfolio", "portfólio", "one-page", "onepage", "hotsite", "vsl"].includes(value)) return "web";
  if (["app", "aplicativo", "mobile", "software", "plataforma"].includes(value)) return "saas";
  if (["loja", "loja-online", "loja_virtual", "commerce"].includes(value)) return "ecommerce";
  if (["crm", "erp", "sistema", "sistema-interno", "gestao", "gestão"].includes(value)) return "internal";
  if (isSystemCategory(value) || isWebCategory(value)) return value as PipelineCategory;
  return null;
}

export function inferPipelineCategory(prompt: string): PipelineCategory | null {
  const text = prompt.toLowerCase();
  // PRIORIDADE MÁXIMA: página de vendas / landing / VSL / one-page / institucional / portfólio.
  // Se o usuário pediu explicitamente uma página de vendas, NUNCA promover para SaaS/ecommerce/marketplace.
  if (/\b(p[áa]gina\s+de\s+vendas?|p[áa]gina\s+de\s+venda|carta\s+de\s+vendas?|vsl|landing\s*page|landing|one\s*page|site\s+institucional|p[áa]gina\s+institucional|portf[óo]lio|hotsite|p[áa]gina\s+[úu]nica|receitas?\s+de\s+pets?|ebook|e-?book|infoproduto)\b/i.test(text)) return "web";
  if (/\b(marketplace|multi\s*vendedor|vendedores|compradores|intermediar|an[úu]ncios?)\b/i.test(text)) return "marketplace";
  if (/\b(e-?commerce|loja\s+(online|virtual)|cat[áa]logo|carrinho|checkout)\b/i.test(text)) return "ecommerce";
  if (/\b(saas|software|plataforma|aplicativo|app\b|multi\s*tenant)\b/i.test(text)) return "saas";
  if (/\b(crm|erp|sistema\s+interno|gest[ãa]o\s+de|opera[çc][ãa]o|funil|estoque|agenda)\b/i.test(text)) return "internal";
  if (/\b(dashboard|painel\s+admin|m[ée]tricas|bi|analytics|indicadores?)\b/i.test(text)) return "dashboard";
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
