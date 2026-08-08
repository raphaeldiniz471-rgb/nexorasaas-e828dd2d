/**
 * NEXORA PIPELINE ROUTER — entrypoint único do criador.
 * Decide entre SYSTEM-FIRST (generateAndPersistSystem) e WEB/LANDING (chatBuilder).
 * Nenhuma geração acontece sem categoria.
 */
import { classifyProjectIntent } from "./project-intent-classifier";
export const SYSTEM_CATEGORIES = ["ecommerce", "saas", "dashboard", "marketplace", "internal"];
export const WEB_CATEGORIES = ["web", "landing"];
export function isSystemCategory(c) {
    return !!c && SYSTEM_CATEGORIES.includes(c);
}
export function isWebCategory(c) {
    return !!c && WEB_CATEGORIES.includes(c);
}
export function normalizePipelineCategory(c) {
    const value = (c ?? "").toLowerCase().trim();
    if (!value)
        return null;
    // Categorias de página/site sempre permanecem como "web" — nunca viram SaaS/ecommerce.
    if (["web", "landing", "sales", "vendas", "pagina-de-vendas", "página-de-vendas", "site", "institucional", "portfolio", "portfólio", "one-page", "onepage", "hotsite", "vsl"].includes(value))
        return "web";
    if (["app", "aplicativo", "mobile", "software", "plataforma"].includes(value))
        return "saas";
    if (["loja", "loja-online", "loja_virtual", "commerce"].includes(value))
        return "ecommerce";
    if (["crm", "erp", "sistema", "sistema-interno", "gestao", "gestão"].includes(value))
        return "internal";
    if (isSystemCategory(value) || isWebCategory(value))
        return value;
    return null;
}
export function inferPipelineCategory(prompt) {
    // R21/R30 — classificador ÚNICO (project-intent-classifier).
    // App é executado no pipeline system-first, portanto mapeia para "saas".
    const intent = classifyProjectIntent(prompt);
    if (!intent)
        return null;
    if (intent === "app")
        return "saas";
    return intent;
}
/**
 * classifyProjectKind — pré-classificador determinístico.
 * Detecta SaaS/sistema/plataforma/aplicativo no prompt e força kind="saas",
 * mesmo quando o prompt também menciona "landing page", "site" ou "página de vendas".
 * Executa ANTES de normalizePipelineCategory para impedir que categoria explícita
 * "web"/"landing" desvie um SaaS legítimo para o fluxo de site.
 */
const SAAS_KIND_RX = /\b(saas|s\.a\.a\.s|micro\s*saas|sistema(\s+saas)?|plataforma|aplicativo|aplica[çc][ãa]o|web\s*app|software\s+(saas|como\s+servi[çc]o|de\s+gest[ãa]o)|multi[-\s]*tenant)\b/i;
export function classifyProjectKind(prompt) {
    if (!prompt)
        return null;
    return SAAS_KIND_RX.test(prompt) ? "saas" : null;
}
export async function pipelineRouter(deps) {
    const { prompt, projectId, category, runSystem, runWeb } = deps;
    const kind = classifyProjectKind(prompt);
    const intent = classifyProjectIntent(prompt);
    const normalized = kind === "saas"
        ? "saas"
        : (normalizePipelineCategory(category) ?? inferPipelineCategory(prompt));
    // [niche-trace] entrada do router
    console.log(`[niche-trace] pipeline-router :: prompt="${(prompt || "").slice(0, 80)}" kind=${kind ?? "-"} intent=${intent ?? "-"} category=${category ?? "-"} normalized=${normalized ?? "-"}`);
    if (!normalized)
        throw new Error("CATEGORY_REQUIRED");
    if (isSystemCategory(normalized)) {
        return runSystem({ projectId, prompt, category: normalized });
    }
    if (isWebCategory(normalized)) {
        return runWeb({ projectId, prompt });
    }
    throw new Error("INVALID_CATEGORY");
}
