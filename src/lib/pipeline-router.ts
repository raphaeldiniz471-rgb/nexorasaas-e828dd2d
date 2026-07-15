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

  // ─── REGRA 21 — CLASSIFICAÇÃO POR INTENÇÃO ANTES DE KEYWORDS ───
  // Ordem correta: Prompt → Classificador de intenção → Tipo do projeto → Pipeline.
  // 1º TIPO DE PRODUTO (prioridade máxima): SaaS, aplicativo, marketplace, sistema, plataforma.
  //    Se qualquer um aparecer, o projeto NUNCA é landing — landing vira sub-página do produto.
  // 2º OBJETIVO/CAMADA: "página de vendas de um SaaS" → tipo=SaaS, camada=landing pública do SaaS.
  const hasMarketplace = /\b(marketplace|multi\s*vendedor|vendedores\s+e\s+compradores)\b/i.test(text);
  const hasSaas = /\b(saas|s\.a\.a\.s|software|plataforma|aplicativo|app\s+para|micro\s*saas|web\s*app|multi\s*tenant|produto\s+digital)\b/i.test(text);
  const hasEcom = /\b(e-?commerce|loja\s+(online|virtual)|cat[áa]logo\s+de\s+produtos|carrinho|checkout\s+de\s+loja)\b/i.test(text);
  const hasInternal = /\b(crm|erp|sistema\s+interno|sistema\s+de\s+|gest[ãa]o\s+de|gerenciamento\s+de|controle\s+de)\b/i.test(text);
  const hasDashboard = /\b(dashboard|painel\s+admin|m[ée]tricas|bi|analytics|indicadores?)\b/i.test(text);

  if (hasMarketplace) return "marketplace";
  if (hasSaas) return "saas";           // "página de vendas do meu SaaS" cai aqui, não em web
  if (hasEcom) return "ecommerce";
  if (hasInternal) return "internal";
  if (hasDashboard) return "dashboard";

  // Só após descartar produto digital, considerar layout puro (landing/VSL/portfólio).
  if (/\b(p[áa]gina\s+de\s+vendas?|carta\s+de\s+vendas?|vsl|landing\s*page|landing|one\s*page|site\s+institucional|p[áa]gina\s+institucional|portf[óo]lio|hotsite|p[áa]gina\s+[úu]nica|ebook|e-?book|infoproduto)\b/i.test(text)) return "web";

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
