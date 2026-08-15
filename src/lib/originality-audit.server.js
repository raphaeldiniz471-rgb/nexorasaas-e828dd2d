function jaccard(a, b) {
    if (!a.length && !b.length)
        return 0;
    const A = new Set(a.map((x) => x.toLowerCase().trim()));
    const B = new Set(b.map((x) => x.toLowerCase().trim()));
    let inter = 0;
    for (const x of A)
        if (B.has(x))
            inter++;
    const uni = new Set([...A, ...B]).size;
    return uni === 0 ? 0 : inter / uni;
}
function compact(a) {
    return {
        modules: a.modules,
        roles: a.roles,
        entities: a.entities.map((e) => e.name),
        dashboardLayouts: a.dashboards.map((d) => `${d.role}:${d.layout}`),
        landingSections: a.landing.sections.map((s) => s.kind),
        branding: [a.branding.palette ?? "", a.branding.typography ?? "", ...a.branding.styles].filter(Boolean),
    };
}
function compareCompact(a, b) {
    return {
        modules: jaccard(a.modules, b.modules),
        entities: jaccard(a.entities, b.entities),
        dashboards: jaccard(a.dashboardLayouts, b.dashboardLayouts),
        landing: jaccard(a.landingSections, b.landingSections),
        branding: jaccard(a.branding, b.branding),
    };
}
export async function runOriginalityAudit(input) {
    const base = {
        ran: false,
        niche: input.niche,
        comparedWith: 0,
        maxSimilarity: 0,
        avgSimilarity: 0,
        rebuildTargets: [],
        perDimension: {},
    };
    if (!input.admin || !input.niche) {
        return { ...base, reason: !input.admin ? "no_admin" : "no_niche" };
    }
    try {
        const q = await input.admin
            .from("system_specs")
            .select("id, spec")
            .eq("niche", input.niche)
            .neq("id", input.projectId)
            .limit(12);
        const rows = (q.data ?? []) || [];
        if (!rows.length)
            return { ...base, ran: true, reason: "no_peers" };
        const me = compact(input.architecture);
        const sims = [];
        for (const r of rows) {
            const arch = r.spec?.architecture;
            if (!arch || !arch.modules)
                continue;
            sims.push(compareCompact(me, compact(arch)));
        }
        if (!sims.length)
            return { ...base, ran: true, reason: "no_arch_peers" };
        const per = { modules: 0, entities: 0, dashboards: 0, landing: 0, branding: 0 };
        let maxOverall = 0;
        let sumOverall = 0;
        for (const s of sims) {
            per.modules = Math.max(per.modules, s.modules);
            per.entities = Math.max(per.entities, s.entities);
            per.dashboards = Math.max(per.dashboards, s.dashboards);
            per.landing = Math.max(per.landing, s.landing);
            per.branding = Math.max(per.branding, s.branding);
            const overall = (s.modules + s.entities + s.dashboards + s.landing + s.branding) / 5;
            if (overall > maxOverall)
                maxOverall = overall;
            sumOverall += overall;
        }
        const rebuild = [];
        if (per.landing > 0.7)
            rebuild.push("landing");
        if (per.dashboards > 0.7)
            rebuild.push("dashboard");
        if (per.modules > 0.85)
            rebuild.push("menu");
        if (per.entities > 0.85)
            rebuild.push("entities");
        if (per.branding > 0.75)
            rebuild.push("branding");
        return {
            ran: true,
            niche: input.niche,
            comparedWith: sims.length,
            maxSimilarity: Number(maxOverall.toFixed(3)),
            avgSimilarity: Number((sumOverall / sims.length).toFixed(3)),
            rebuildTargets: rebuild,
            perDimension: per,
        };
    }
    catch (e) {
        return { ...base, reason: `error:${e.message}` };
    }
}
