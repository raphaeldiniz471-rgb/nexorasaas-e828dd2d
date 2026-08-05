const CROSS_NICHE_MAX = 0.75;
const SAME_NICHE_MAX = 0.85;
const norm = (s) => s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
function jaccard(a, b) {
    if (!a.length && !b.length)
        return 0;
    const A = new Set(a.map(norm).filter(Boolean));
    const B = new Set(b.map(norm).filter(Boolean));
    let inter = 0;
    for (const x of A)
        if (B.has(x))
            inter++;
    const uni = new Set([...A, ...B]).size;
    return uni === 0 ? 0 : inter / uni;
}
export function buildDashboardFingerprint(input) {
    const fe = input.frontend;
    const dashboards = fe?.dashboards ?? [];
    const kpis = [];
    const widgets = [];
    const actions = [];
    for (const d of dashboards) {
        for (const w of d.widgets) {
            const label = w.label ?? w.source;
            widgets.push(`${w.kind}:${label}`);
            if (w.kind === "kpi" || w.kind === "metric" || /kpi|indicator/i.test(w.kind)) {
                kpis.push(label);
            }
        }
        for (const a of d.quickActions)
            actions.push(a);
        for (const i of d.indicators)
            kpis.push(i.label);
    }
    const menus = [];
    const nav = fe?.navigation;
    if (nav) {
        for (const items of Object.values(nav.sidebar ?? {})) {
            for (const it of items)
                menus.push(it.label ?? it.route ?? "");
        }
    }
    const pages = (fe?.screens ?? []).map((s) => s.title || s.route || "");
    const flows = [];
    for (const f of fe?.flows ?? [])
        flows.push(f.name);
    for (const m of input.business?.manifests ?? []) {
        for (const t of m.transitions)
            flows.push(`${t.from}->${t.to}`);
    }
    return {
        niche: input.niche,
        kpis: dedup(kpis),
        widgets: dedup(widgets),
        menus: dedup(menus),
        pages: dedup(pages),
        actions: dedup(actions),
        flows: dedup(flows),
    };
}
function dedup(xs) {
    const seen = new Set();
    const out = [];
    for (const x of xs) {
        const n = norm(x);
        if (!n || seen.has(n))
            continue;
        seen.add(n);
        out.push(x);
    }
    return out;
}
function compare(a, b) {
    return {
        kpis: jaccard(a.kpis, b.kpis),
        widgets: jaccard(a.widgets, b.widgets),
        menus: jaccard(a.menus, b.menus),
        pages: jaccard(a.pages, b.pages),
        actions: jaccard(a.actions, b.actions),
        flows: jaccard(a.flows, b.flows),
    };
}
function sameNiche(a, b) {
    if (!a || !b)
        return false;
    return norm(a) === norm(b);
}
export function runDashboardOriginalityAudit(input) {
    const fingerprint = buildDashboardFingerprint({
        niche: input.niche,
        frontend: input.frontend,
        business: input.business,
    });
    const peers = (input.peers ?? []).filter((p) => p.projectId !== input.projectId);
    const base = {
        ran: false,
        niche: input.niche,
        comparedWith: 0,
        maxSimilarity: 0,
        avgSimilarity: 0,
        findings: [],
        ok: true,
        fingerprint,
    };
    if (!peers.length)
        return { ...base, ran: true, reason: "no_peers" };
    const findings = [];
    let maxOverall = 0;
    let sumOverall = 0;
    for (const p of peers) {
        const dims = compare(fingerprint, p.fingerprint);
        const overall = (dims.kpis + dims.widgets + dims.menus + dims.pages + dims.actions + dims.flows) / 6;
        if (overall > maxOverall)
            maxOverall = overall;
        sumOverall += overall;
        const cross = !sameNiche(input.niche, p.niche);
        const limit = cross ? CROSS_NICHE_MAX : SAME_NICHE_MAX;
        if (overall > limit) {
            findings.push({
                id: cross ? "DASHBOARD_CROSS_NICHE_CLONE" : "DASHBOARD_SAME_NICHE_CLONE",
                severity: "critical",
                message: cross
                    ? "Dashboard structure too similar to another SaaS context."
                    : "Dashboard structure repeats an existing project of the same niche.",
                peerProjectId: p.projectId,
                peerNiche: p.niche,
                similarity: Number(overall.toFixed(3)),
                perDimension: {
                    kpis: Number(dims.kpis.toFixed(3)),
                    widgets: Number(dims.widgets.toFixed(3)),
                    menus: Number(dims.menus.toFixed(3)),
                    pages: Number(dims.pages.toFixed(3)),
                    actions: Number(dims.actions.toFixed(3)),
                    flows: Number(dims.flows.toFixed(3)),
                },
            });
        }
    }
    return {
        ran: true,
        niche: input.niche,
        comparedWith: peers.length,
        maxSimilarity: Number(maxOverall.toFixed(3)),
        avgSimilarity: Number((sumOverall / peers.length).toFixed(3)),
        findings,
        ok: findings.length === 0,
        fingerprint,
    };
}
