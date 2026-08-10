/**
 * Nexora — Classificador Único de Intenção de Projeto.
 *
 * ÚNICA fonte de verdade para determinar o tipo de projeto a partir do prompt.
 * Nenhum outro módulo pode criar sua própria regex de classificação —
 * `pipeline-router.inferPipelineCategory` e
 * `project-blueprint-resolver.detectCategory` são wrappers finos deste arquivo.
 *
 * Fluxo canônico:
 *   Prompt → classifyProjectIntent() → resolveBlueprint() → Gerador.
 */

export type ProjectIntent =
  | "saas"
  | "app"
  | "marketplace"
  | "internal"
  | "ecommerce"
  | "web";

/**
 * Regras ordenadas por prioridade (primeiro match vence).
 * Marketplace > Ecommerce > App > Internal > SaaS > Web.
 *
 * A ordem é intencional:
 * - Marketplace vence "plataforma" (SaaS) quando há semântica de vendedores/compradores.
 * - App vence SaaS quando o produto é declarado como "aplicativo".
 * - Internal vence SaaS quando o software é para uso interno da empresa.
 * - Web só ganha se nada indicar produto digital operacional.
 */
const RULES: { intent: ProjectIntent; regex: RegExp }[] = [
  {
    intent: "marketplace",
    regex:
      /\b(marketplace|multi[-\s]*vendedor(es)?|multi[-\s]*seller|vendedores?[^.]{0,60}(vendem|vender|vendendo|compradores?)|compradores?[^.]{0,60}vendedores?|vender\s+e\s+comprar|v[áa]rios\s+vendedores)\b/i,
  },
  {
    intent: "ecommerce",
    regex:
      /\b(e-?commerce|loja\s+(online|virtual)|cat[áa]logo\s+de\s+produtos?|carrinho\s+de\s+compras?|checkout\s+de\s+loja)\b/i,
  },
  {
    intent: "app",
    regex:
      /\b(aplicativo|app\s+(para|de|do|mobile|nativo|m[óo]vel|web|ios|android)|mobile\s+app|aplica[çc][ãa]o\s+m[óo]vel)\b/i,
  },
  {
    intent: "internal",
    regex:
      /\b(crm|erp|sistema\s+interno|sistema\s+empresarial|software\s+(interno|para\s+(empresa|gest[ãa]o))|controlar\s+(funcion|colaborador)|controle\s+de\s+(funcion|colaborador)|gest[ãa]o\s+de\s+(funcion|colaborador)|gerenciamento\s+interno|intranet)\b/i,
  },
  {
    intent: "saas",
    regex:
      /\b(saas|s\.a\.a\.s|software|plataforma|micro\s*saas|web\s*app|multi[-\s]*tenant|produto\s+digital|dashboard|painel\s+admin(istrativo)?|m[ée]tricas|analytics|indicadores?)\b/i,
  },
  {
    intent: "web",
    regex:
      /\b(site|website|web\s?site|landing\s*page|landing|one\s*page|onepage|hotsite|portf[óo]lio|blog|p[áa]gina\s+de\s+vendas?|carta\s+de\s+vendas?|vsl|e-?book|infoproduto|p[áa]gina\s+(institucional|empresarial|[úu]nica)|site\s+(institucional|empresarial|da\s+empresa)|apresenta[çc][ãa]o\s+da\s+empresa|presen[çc]a\s+online)\b/i,
  },
];

/** Classifica a intenção do projeto a partir do prompt bruto. */
export function classifyProjectIntent(prompt: string): ProjectIntent | null {
  const text = (prompt || "").toLowerCase();
  if (!text.trim()) return null;
  for (const { intent, regex } of RULES) {
    if (regex.test(text)) return intent;
  }
  return null;
}

/**
 * Intenções que NÃO exigem entrevista (Documento Mestre é preenchido
 * automaticamente a partir do prompt): sites, landings, blogs, portfólios,
 * páginas de vendas e e-commerce simples.
 */
const NO_INTERVIEW_INTENTS: ProjectIntent[] = ["web", "ecommerce"];

/** Sinais de complexidade que forçam entrevista mesmo em e-commerce. */
const COMPLEXITY_RX =
  /\b(multi[-\s]*tenant|assinaturas?|planos?\s+(mensa|de\s+assinatura)|permiss[õo]es|perfis\s+de\s+usu[áa]rio|painel\s+administrativo|erp|crm|integra[çc][ãa]o\s+fiscal|estoque\s+multi|marketplace)\b/i;

/** Decide se o projeto exige o Discovery Wizard (sistemas complexos). */
export function requiresDiscoveryInterview(prompt: string): boolean {
  // UNIFICAÇÃO: Todos os projetos agora passam pelo mesmo pipeline técnico.
  // requiresDiscoveryInterview apenas decide se mostra o Wizard visual (UI) 
  // ou se preenche o Master Document automaticamente (background).
  
  // REGRA GLOBAL Nexora P5: Projetos SaaS SEMPRE exigem entrevista.
  const intent = classifyProjectIntent(prompt);
  if (intent === "saas") return true;
  
  if (!intent) return true;
  if (!NO_INTERVIEW_INTENTS.includes(intent)) return true;
  if (intent === "ecommerce" && COMPLEXITY_RX.test(prompt || "")) return true;
  return false;
}

/** Verdadeiro quando o projeto é um site tradicional (fluxo direto por prompt). */
export function isSiteIntent(prompt: string): boolean {
  return !requiresDiscoveryInterview(prompt);
}
