export const norm = (s) => (s || "").toLowerCase().replace(/^\/+|\/+$/g, "") || "home";
function collectManifestPages(fe) {
    const set = new Set();
    for (const s of fe.screens ?? [])
        set.add(norm(s.route));
    for (const items of Object.values(fe.navigation?.sidebar ?? {})) {
        for (const it of items)
            set.add(norm(it.route));
    }
    return [...set];
}
function collectManifestNav(fe) {
    const set = new Set();
    for (const items of Object.values(fe.navigation?.sidebar ?? {})) {
        for (const it of items)
            set.add(norm(it.route));
    }
    return [...set];
}
export function auditFrontendSingleSource(spec) {
    const errors = [];
    const warnings = [];
    const base = {
        manifestScreens: 0,
        materializedPages: 0,
        manifestNav: 0,
        materializedNav: 0,
        missingPages: [],
        missingNav: [],
        pagesWithoutTrace: 0,
    };
    if (!spec.frontend) {
        return {
            ok: true,
            mode: spec.blueprint?.pages?.length ? "legacy" : "absent",
            errors,
            warnings: spec.blueprint?.pages?.length
                ? ["frontend_manifest_absent: modo LEGACY ativo (projeto antigo)"]
                : [],
            signature: null,
            coverage: base,
        };
    }
    const fe = spec.frontend;
    const pages = spec.blueprint?.pages ?? [];
    const nav = spec.navigation ?? [];
    const materializedPagesSet = new Set(pages.map((p) => norm(p.slug ?? "")));
    const roleExperiences = spec.roleExperiences || [];
    for (const re of roleExperiences) {
        for (const p of re.pages ?? [])
            materializedPagesSet.add(norm(p.route));
    }
    const materializedNavSet = new Set(nav.map((n) => norm(n.route ?? n.label ?? "")));
    const manifestPages = collectManifestPages(fe);
    const manifestNav = collectManifestNav(fe);
    // Marketing/Auth são materializados pelo composer (fora do manifest oficial).
    // Só cobramos coerência para rotas do PRODUCT (não landing/auth).
    const isProductRoute = (slug) => {
        const s = norm(slug);
        // Sub-rotas (detalhe/criação/edição/auditoria) são sempre PRODUCT.
        if (s.includes("/"))
            return true;
        return !["home", "", "planos", "pricing", "signup", "login", "cadastro",
            "entrar", "recuperar-senha", "reset"].includes(s);
    };
    const missingPages = manifestPages.filter((p) => isProductRoute(p) && !materializedPagesSet.has(p));
    const missingNav = manifestNav.filter((p) => isProductRoute(p) && !materializedNavSet.has(p));
    if (missingPages.length) {
        errors.push(`frontend_manifest_pages_missing: [${missingPages.slice(0, 6).join(", ")}]`);
    }
    if (missingNav.length) {
        warnings.push(`frontend_manifest_nav_missing: [${missingNav.slice(0, 6).join(", ")}]`);
    }
    // Trace opcional (soft): páginas sem meta.trace/origin viram warning.
    let pagesWithoutTrace = 0;
    for (const p of pages) {
        if (!p.meta)
            pagesWithoutTrace++;
        else if (!p.meta.trace && !p.meta.origin)
            pagesWithoutTrace++;
    }
    if (pagesWithoutTrace > 0 && spec.frontendSource === "manifest") {
        warnings.push(`frontend_pages_without_trace: ${pagesWithoutTrace}`);
    }
    if (spec.frontendSource === "legacy") {
        errors.push("frontend_source_legacy: manifest presente mas spec.frontendSource='legacy'");
    }
    return {
        ok: errors.length === 0,
        mode: "manifest",
        errors,
        warnings,
        signature: fe.signature ?? null,
        coverage: {
            manifestScreens: (fe.screens ?? []).length,
            materializedPages: pages.length,
            manifestNav: manifestNav.length,
            materializedNav: nav.length,
            missingPages,
            missingNav,
            pagesWithoutTrace,
        },
    };
}
export class FrontendSingleSourceViolation extends Error {
    code = "FRONTEND_SINGLE_SOURCE_VIOLATION";
    stage;
    report;
    constructor(stage, report) {
        super(`[${stage}] frontend single-source violation: ${report.errors.join(" | ")}`);
        this.stage = stage;
        this.report = report;
    }
}
/** Enforcement por-estágio (composer, quality, living regen). */
export function assertFrontendSingleSource(spec, stage) {
    const report = auditFrontendSingleSource(spec);
    if (!report.ok)
        throw new FrontendSingleSourceViolation(stage, report);
    return report;
}
