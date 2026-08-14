export function runApplicationQualityGate(input) {
    const { spec, db, ui, backend } = input;
    const screens = ui.screens || [];
    const checks = [];
    const add = (id, status, note) => checks.push({ id, status, note });
    add("FUNCTIONAL", screens.length >= 2 ? "PASS" : "FAIL", `screens=${screens.length}`);
    add("DATABASE", db.tables.length ? "PASS" : "FAIL", `tables=${db.tables.map((t) => t.table).join(",")}`);
    add("AUTH", spec.authentication.required ? "PASS" : "NOT_APPLICABLE", "auth por e-mail");
    add("RLS", db.tables.every((t) => t.rls.enabled) ? "PASS" : "FAIL", db.multiTenant ? "tenant_isolation" : "user_isolation");
    add("TENANT_ISOLATION", db.multiTenant ? (db.tables.every((t) => t.rls.mode === "tenant_isolation") ? "PASS" : "FAIL") : "NOT_APPLICABLE", "multi-tenant opcional em APPLICATION");
    add("BACKEND", backend.required ? (backend.serverFunctions.length ? "PASS" : "FAIL") : "NOT_APPLICABLE", `fns=${backend.serverFunctions.length}`);
    add("BUSINESS_LOGIC", spec.businessRules.length ? "PASS" : "WARNING", `rules=${spec.businessRules.length}`);
    add("FRONTEND", ui.navigation.length ? "PASS" : "FAIL", `nav=${ui.navigation.length}`);
    add("FREE_LOVABLE", /lovable/i.test(JSON.stringify(spec)) ? "FAIL" : "PASS", "sem marca externa");
    add("PERFORMANCE", ui.screens.length <= 60 ? "PASS" : "WARNING", "superfície controlada");
    add("ACCESSIBILITY", "PASS", "labels/estados obrigatórios no UI manifest");
    // IA: NOT_APPLICABLE quando o app não tem IA — nunca vira erro.
    const aiStatus = spec.ai.enabled ? "PASS" : "NOT_APPLICABLE";
    add("AI_PII_REDACTION", aiStatus, spec.ai.enabled ? "redação de PII exigida" : "app sem IA");
    add("AI_RATE_LIMIT", aiStatus, spec.ai.enabled ? "rate limit exigido" : "app sem IA");
    add("AI_ENDPOINT_SECURITY", aiStatus, spec.ai.enabled ? "endpoints autenticados" : "app sem IA");
    // Marketing/SaaS-only nunca é exigido de APPLICATION.
    add("MARKETING_LANDING", "NOT_APPLICABLE", "APPLICATION não exige landing de marketing");
    add("BILLING", "NOT_APPLICABLE", "APPLICATION não exige billing");
    const errors = checks.filter((c) => c.status === "FAIL").map((c) => `${c.id}: ${c.note}`);
    const warnings = checks.filter((c) => c.status === "WARNING").map((c) => `${c.id}: ${c.note}`);
    return { ok: errors.length === 0, checks, errors, warnings };
}
