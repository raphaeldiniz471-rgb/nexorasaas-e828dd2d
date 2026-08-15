/**
 * Nexora — Project Completeness Auditor.
 *
 * Última barreira de qualidade antes da materialização/preview de um SaaS.
 */
import { classifyEntities } from "./entity-semantics";
const asArr = (v) => (Array.isArray(v) ? v : []);
const s = (v) => (v == null ? "" : String(v));
const lc = (v) => s(v).toLowerCase().trim();
const asArrRecursive = (v) => {
    if (!v)
        return [];
    if (Array.isArray(v))
        return v.flatMap(x => [x, ...asArrRecursive(x.children)]);
    return [];
};
const KNOWN_SECTION_KINDS = new Set([
    "kpi-grid", "kpis", "kpi", "stats", "metrics",
    "chart-line", "chart-area", "chart-bar", "chart-column", "chart-hist", "chart-donut", "chart-pie",
    "activity-feed", "notifications", "logs", "audit",
    "kanban", "crm-pipeline",
    "calendar", "agenda", "timeline",
    "gallery", "media", "files",
    "form", "detail", "profile", "cards", "tabs", "wizard", "stepper",
    "map", "heatmap",
    "chat", "comments",
    "hero", "banner", "benefits", "features", "how-it-works", "testimonials", "faq", "cta", "cta-final", "plans", "footer",
    "product-grid", "category-grid", "store-home", "marketplace-home", "sellers", "customer-area", "reviews", "search", "filters",
    "settings-form", "settings", "api", "integrations",
    "page-header", "pagination", "auth-split",
    "table", "advanced-table", "list",
    "orders", "products", "customers", "employees", "inventory", "contracts", "finance", "billing", "pricing", "subscriptions",
    "funnels", "automation", "reports", "analytics", "marketplace", "cart", "checkout", "dashboard",
]);
const TABLE_KIND_RE = /^(table|advanced-table|list|orders|products|customers|employees|inventory|contracts|finance|billing|pricing|subscriptions|funnels|automation|reports|analytics|marketplace|cart|checkout|dashboard)$/;
const PLACEHOLDER_RE = /\b(lorem ipsum|todo|to[-\s]?do|fixme|placeholder|xxx+|coming soon|em breve|stub|mock|fake|dummy|sample text|exemplo aqui)\b/i;
export const COMPLETENESS_CODES = {
    INVALID_SECTION_KIND: "INVALID_SECTION_KIND",
    UNSUPPORTED_SECTION: "UNSUPPORTED_SECTION",
    EMPTY_PAGE: "EMPTY_PAGE",
    EMPTY_TAB: "EMPTY_TAB",
    TABLE_WITHOUT_ENTITY: "TABLE_WITHOUT_ENTITY",
    ENTITY_WITHOUT_CRUD: "ENTITY_WITHOUT_CRUD",
    ENTITY_WITHOUT_SEED: "ENTITY_WITHOUT_SEED",
    ENTITY_WITHOUT_FIELDS: "ENTITY_WITHOUT_FIELDS",
    BROKEN_ROUTE: "BROKEN_ROUTE",
    BROKEN_MENU: "BROKEN_MENU",
    BUTTON_WITHOUT_ACTION: "BUTTON_WITHOUT_ACTION",
    CHART_WITHOUT_DATA: "CHART_WITHOUT_DATA",
    DASHBOARD_EMPTY_WIDGET: "DASHBOARD_EMPTY_WIDGET",
    PLACEHOLDER_CONTENT: "PLACEHOLDER_CONTENT",
    TODO_STUB_MOCK: "TODO_STUB_MOCK",
    BLUEPRINT_MANIFEST_MISMATCH: "BLUEPRINT_MANIFEST_MISMATCH",
    MISSING_EMPTY_STATE: "MISSING_EMPTY_STATE",
    MISSING_PERMISSIONS: "MISSING_PERMISSIONS",
    ORPHAN_RELATION: "ORPHAN_RELATION",
    DATABASE_INCONSISTENT: "DATABASE_INCONSISTENT",
    MISSING_AUTH_PAGE: "MISSING_AUTH_PAGE",
    CRUD_MISSING_SEARCH: "CRUD_MISSING_SEARCH",
    CRUD_MISSING_PAGINATION: "CRUD_MISSING_PAGINATION",
    CRUD_MISSING_FILTERS: "CRUD_MISSING_FILTERS",
    CRUD_MISSING_DELETE_CONFIRM: "CRUD_MISSING_DELETE_CONFIRM",
    DUPLICATE_SECTION: "DUPLICATE_SECTION",
    MISSING_DASHBOARD: "MISSING_DASHBOARD",
    SYNTHETIC_SEED_DETECTED: "SYNTHETIC_SEED_DETECTED",
    MISSING_ENTITIES: "MISSING_ENTITIES",
    MISSING_API_LAYER: "MISSING_API_LAYER",
};
const BLOCKING = new Set([
    COMPLETENESS_CODES.INVALID_SECTION_KIND,
    COMPLETENESS_CODES.UNSUPPORTED_SECTION,
    COMPLETENESS_CODES.EMPTY_PAGE,
    COMPLETENESS_CODES.TABLE_WITHOUT_ENTITY,
    COMPLETENESS_CODES.ENTITY_WITHOUT_CRUD,
    COMPLETENESS_CODES.ENTITY_WITHOUT_FIELDS,
    COMPLETENESS_CODES.BROKEN_ROUTE,
    COMPLETENESS_CODES.CHART_WITHOUT_DATA,
    COMPLETENESS_CODES.DASHBOARD_EMPTY_WIDGET,
    COMPLETENESS_CODES.TODO_STUB_MOCK,
    COMPLETENESS_CODES.BLUEPRINT_MANIFEST_MISMATCH,
    COMPLETENESS_CODES.ORPHAN_RELATION,
    COMPLETENESS_CODES.DATABASE_INCONSISTENT,
    COMPLETENESS_CODES.MISSING_AUTH_PAGE,
    COMPLETENESS_CODES.MISSING_DASHBOARD,
    COMPLETENESS_CODES.SYNTHETIC_SEED_DETECTED,
    COMPLETENESS_CODES.MISSING_ENTITIES,
]);
const REPAIR_SUGGESTION = {
    [COMPLETENESS_CODES.INVALID_SECTION_KIND]: "Substituir por kind válido em KNOWN_SECTION_KINDS ou registrar novo componente no SectionRenderer.",
    [COMPLETENESS_CODES.UNSUPPORTED_SECTION]: "Registrar o kind em system-render-engine.tsx.",
    [COMPLETENESS_CODES.EMPTY_PAGE]: "Adicionar seções mínimas.",
    [COMPLETENESS_CODES.ENTITY_WITHOUT_CRUD]: "Gerar página CRUD via ui-composer.",
    [COMPLETENESS_CODES.MISSING_ENTITIES]: "Definir ao menos uma entidade em spec.entities.",
    [COMPLETENESS_CODES.DATABASE_INCONSISTENT]: "Garantir que toda entidade referenciada exista em spec.entities.",
    [COMPLETENESS_CODES.MISSING_AUTH_PAGE]: "Adicionar página de auth (login/signup/recovery).",
};
function findingOf(code, extra) {
    return {
        code,
        message: extra.message ?? code,
        severity: (extra.severity ?? (BLOCKING.has(code) ? "critical" : "medium")),
        suggestion: extra.suggestion ?? REPAIR_SUGGESTION[code],
        autofix: extra.autofix ?? false,
        file: extra.file,
        component: extra.component,
        entity: extra.entity,
        page: extra.page,
        cause: extra.cause,
    };
}
export function auditProjectCompleteness(spec, options = {}) {
    const findings = [];
    const specObj = (spec ?? {});
    const intent = lc(options.intent ?? specObj.projectIntent ?? specObj.intent ?? specObj.systemType ?? "");
    const isApplication = intent === "application";
    const isWebsite = intent === "website" || specObj.masterDocument?.identity?.projectType === "website";
    console.log(`[CompletenessAuditor] Audit init: intent=${intent} (isApplication=${isApplication}) entities=${specObj.entities?.length || 0}`);
    const entities = asArr(specObj.entities);
    const entityNames = new Set(entities.map((e) => lc(e.name)));
    const classifications = new Map(classifyEntities(entities).map((c) => [c.name, c]));
    const blueprintPages = asArr(specObj.blueprint?.pages);
    const specPages = asArr(specObj.pages);
    const pages = blueprintPages.length ? blueprintPages : specPages;
    // 0) Estrutura obrigatória
    if (!entities.length) {
        findings.push(findingOf(COMPLETENESS_CODES.MISSING_ENTITIES, { message: "Nenhuma entidade definida" }));
    }
    // 2) Entidades
    for (const ent of entities) {
        const name = lc(ent.name);
        if (!name)
            continue;
        const klass = classifications.get(name);
        const needsCrud = !isWebsite && (klass ? klass.requiresCrudScreen : true);
        if (needsCrud) {
            const hasCrudPage = pages.some((p) => {
                const slug = lc(p.slug);
                const entityKey = lc(p.entity);
                const title = lc(p.title);
                // Verifica se a página pertence à entidade
                if (slug === name || slug.includes(name) || entityKey === name || title.includes(name)) {
                    const allSections = asArrRecursive(p.sections);
                    return allSections.some((sec) => {
                        const k = lc(sec.kind);
                        return TABLE_KIND_RE.test(k) || k === "form" || k === "cards" || k === "kanban" || k === "settings-form";
                    });
                }
                return false;
            });
            if (!hasCrudPage) {
                findings.push(findingOf(COMPLETENESS_CODES.ENTITY_WITHOUT_CRUD, { entity: name, message: `Entidade "${name}" sem página CRUD` }));
            }
        }
    }
    // API Layer Validation (Applications only)
    if (isApplication) {
        const backend = (specObj.applicationBackend ?? specObj.backend ?? {});
        const fns = asArr(backend.serverFunctions ?? backend.functions);
        const db = (specObj.applicationDatabase ?? specObj.applicationDb ?? specObj.database ?? {});
        const dbTables = asArr(db.tables);
        if (entities.length > 0 && !dbTables.length) {
            findings.push(findingOf(COMPLETENESS_CODES.DATABASE_INCONSISTENT, {
                message: `Entidades definidas mas nenhuma tabela materializada no Database Policy (Tables: ${dbTables.length})`,
                severity: "critical",
            }));
        }
        if (entities.length > 0 && !fns.length) {
            findings.push(findingOf(COMPLETENESS_CODES.MISSING_API_LAYER, {
                message: "Aplicação funcional sem camada de API/Server Functions",
                severity: "critical",
            }));
        }
    }
    // 3) Páginas
    const siteMapPages = asArr(specObj.masterDocument?.identity?.siteMap?.pages);
    if (isWebsite && siteMapPages.length > 0) {
        const materializedSlugs = new Set(pages.map(p => lc(p.slug)));
        for (const smp of siteMapPages) {
            if (!materializedSlugs.has(lc(smp.slug))) {
                findings.push(findingOf(COMPLETENESS_CODES.EMPTY_PAGE, {
                    page: smp.slug,
                    message: `Página do siteMap "${smp.slug}" não foi materializada.`,
                    severity: "critical"
                }));
            }
        }
    }
    for (const page of pages) {
        const slug = lc(page.slug);
        const sections = asArrRecursive(page.sections);
        if (sections.length === 0) {
            findings.push(findingOf(COMPLETENESS_CODES.EMPTY_PAGE, { page: slug, severity: "critical" }));
        }
        for (const sec of sections) {
            const kind = lc(sec.kind);
            if (!kind)
                continue;
            if (!KNOWN_SECTION_KINDS.has(kind)) {
                const severity = isApplication ? "medium" : "critical";
                findings.push(findingOf(COMPLETENESS_CODES.INVALID_SECTION_KIND, {
                    page: slug, component: kind, severity, message: `Kind inválido "${kind}" na página "${slug}"`,
                }));
            }
        }
    }
    const critical = findings.filter((f) => BLOCKING.has(f.code) && f.severity === "critical");
    const status = critical.length ? "BLOCK_DELIVERY" : "APPROVED";
    const errorCode = critical[0]?.code ?? null;
    return {
        status,
        errorCode,
        criticalErrors: critical.map((f) => f.message),
        findings,
        score: Math.max(0, 100 - findings.length * 5),
        checkedAt: new Date().toISOString(),
    };
}
export function formatCompletenessReport(r) {
    return `[Completeness] ${r.status} score=${r.score} findings=${r.findings.length}`;
}
