export function runApplicationBuild(input) {
    const errors = [];
    const repairs = [];
    const seen = new Set();
    const routes = [];
    const screens = input.ui.screens || [];
    for (const s of screens) {
        if (!s)
            continue;
        const rawRoute = s.route || s.slug || s.path || "";
        let route = rawRoute.startsWith("/") ? rawRoute : `/${rawRoute}`;
        if (seen.has(route)) {
            repairs.push(`rota duplicada normalizada: ${route}`);
            continue;
        }
        seen.add(route);
        routes.push(route);
    }
    if (!routes.includes("/")) {
        errors.push("ROUTE_VALIDATION: rota raiz ausente");
    }
    const tables = input.db.tables || [];
    for (const t of tables) {
        if (!t.columns.some((c) => c.name === "id"))
            errors.push(`DB_VALIDATION: ${t.table} sem id`);
        if (!t.rls.enabled)
            errors.push(`DB_VALIDATION: ${t.table} sem RLS`);
    }
    const forbidden = input.db.forbidden || [];
    for (const f of forbidden) {
        if (tables.some((t) => t.table === f))
            errors.push(`DB_VALIDATION: tabela SaaS proibida em APPLICATION: ${f}`);
    }
    return { ok: errors.length === 0, errors, repairs, routes };
}
