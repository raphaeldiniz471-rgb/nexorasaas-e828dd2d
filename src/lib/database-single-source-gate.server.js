export function auditDatabaseSingleSource(spec) {
    const errors = [];
    const warnings = [];
    const untraced = [];
    if (!spec.database) {
        return { ok: true, mode: "absent", errors, warnings, signature: null, untracedTables: [] };
    }
    if (!spec.executableRules) {
        warnings.push("executable_rules_absent: modo LEGACY (projeto antigo)");
        return { ok: true, mode: "legacy", errors, warnings, signature: null, untracedTables: [] };
    }
    const src = spec.databaseSource ?? spec.database.builtFrom;
    if (src !== "executable_rules" || spec.database.builtFrom !== "executable_rules") {
        errors.push(`DATABASE_USING_RAW_RULES: database.builtFrom=${spec.database.builtFrom} databaseSource=${spec.databaseSource ?? "unset"}`);
    }
    if (spec.executableRules &&
        spec.database.executionSignature &&
        spec.database.executionSignature !== spec.executableRules.signature) {
        errors.push("DATABASE_PROJECTION_SIGNATURE_MISMATCH: assinatura não bate com executableRules");
    }
    if (spec.businessRules?.__executionSignature && spec.database.executionSignature &&
        spec.businessRules.__executionSignature !== spec.database.executionSignature) {
        errors.push("DATABASE_PROJECTION_DESYNC: database e businessRules divergem em executionSignature");
    }
    const domainOrigins = new Set((spec.database.tables ?? [])
        .filter((t) => !spec.database.integrationTables.includes(t.name)
        && !spec.database.historyTables.includes(t.name)
        && !/_link$/.test(t.name))
        .map((t) => t.name));
    for (const t of spec.database.tables ?? []) {
        if (!domainOrigins.has(t.name))
            continue;
        if (!t.trace || t.trace.origin !== "executable_rules" || !t.trace.executionId) {
            untraced.push(t.name);
        }
    }
    if (untraced.length) {
        errors.push(`DATABASE_TRACE_MISSING: ${untraced.slice(0, 5).join(", ")}${untraced.length > 5 ? "…" : ""}`);
    }
    return {
        ok: errors.length === 0,
        mode: "executable_rules",
        errors,
        warnings,
        signature: spec.executableRules.signature,
        untracedTables: untraced,
    };
}
export class DatabaseSingleSourceViolation extends Error {
    code = "DATABASE_SINGLE_SOURCE_VIOLATION";
    stage;
    report;
    constructor(stage, report) {
        super(`[${stage}] database single-source violation: ${report.errors.join(" | ")}`);
        this.stage = stage;
        this.report = report;
    }
}
export function assertDatabaseSingleSource(spec, stage) {
    const report = auditDatabaseSingleSource(spec);
    if (!report.ok)
        throw new DatabaseSingleSourceViolation(stage, report);
    return report;
}
