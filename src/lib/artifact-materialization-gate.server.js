const ALLOWED_STATEMENT = /^(create table if not exists public\.|grant [a-z, ]+ on public\.|alter table public\.|create (unique )?index if not exists |create policy |create trigger )/i;
export function auditMaterializationPlan(input) {
    const { plan, manifest } = input;
    const tenantColumn = input.tenantColumn ?? manifest.tenantColumn ?? "tenant_id";
    const findings = [];
    if (!plan.migrationHash || plan.migrationHash.length < 8) {
        findings.push({ code: "MISSING_HASH", detail: "migração sem hash determinístico" });
    }
    if (!plan.statements.length) {
        findings.push({ code: "EMPTY_PLAN", detail: "nenhum statement gerado" });
    }
    for (const s of plan.statements) {
        if (!ALLOWED_STATEMENT.test(s.trim())) {
            findings.push({ code: "UNSAFE_STATEMENT", detail: s.slice(0, 90) });
        }
    }
    const known = new Set(Object.keys(plan.tableMap));
    for (const t of manifest.tables ?? []) {
        if (!plan.tableMap[t.name])
            continue;
        if (!t.columns.some((c) => c.name === tenantColumn)) {
            findings.push({ code: "MISSING_TENANT_COLUMN", table: t.name, detail: `sem ${tenantColumn}` });
        }
        if (!t.rlsEnabled)
            findings.push({ code: "RLS_DISABLED", table: t.name, detail: "RLS desabilitado" });
        if (!t.policies.length)
            findings.push({ code: "NO_POLICIES", table: t.name, detail: "sem policies" });
        if (!t.indexes.some((ix) => ix.columns.includes(tenantColumn))) {
            findings.push({ code: "MISSING_INDEX", table: t.name, detail: `índice de ${tenantColumn} ausente` });
        }
        for (const fk of t.foreignKeys) {
            const ref = String(fk.ref).split("(")[0].trim().replace(/^public\./, "");
            if (!known.has(ref)) {
                findings.push({ code: "INVALID_FK", table: t.name, detail: `FK ${fk.column} → ${ref} fora do plano` });
            }
        }
    }
    const expected = input.projectionSignature ?? manifest.projectionSignature ?? null;
    if (expected && manifest.projectionSignature && expected !== manifest.projectionSignature) {
        findings.push({
            code: "PROJECTION_DIVERGENCE",
            detail: `schema divergente da Projection (${manifest.projectionSignature} ≠ ${expected})`,
        });
    }
    const blocked = findings.length > 0;
    return {
        ok: !blocked,
        blocked,
        findings,
        answers: {
            hashPresente: !findings.some((f) => f.code === "MISSING_HASH"),
            tenantEmTodasTabelas: !findings.some((f) => f.code === "MISSING_TENANT_COLUMN"),
            rlsEmTodasTabelas: !findings.some((f) => f.code === "RLS_DISABLED" || f.code === "NO_POLICIES"),
            fksValidas: !findings.some((f) => f.code === "INVALID_FK"),
            indicesPresentes: !findings.some((f) => f.code === "MISSING_INDEX"),
            alinhadoComProjection: !findings.some((f) => f.code === "PROJECTION_DIVERGENCE"),
            statementsSeguros: !findings.some((f) => f.code === "UNSAFE_STATEMENT"),
        },
    };
}
/** Materialização só é liberada para `production_ready` quando o gate passa. */
export function assertMaterializationReady(result) {
    if (result.blocked) {
        throw new Error(`MATERIALIZATION_BLOCKED: ${result.findings.map((f) => `${f.code}${f.table ? `(${f.table})` : ""}`).join(", ")}`);
    }
}
