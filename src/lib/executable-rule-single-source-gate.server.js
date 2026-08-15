export function auditExecutableRuleSingleSource(spec) {
    const errors = [];
    const warnings = [];
    if (!spec.executableRules) {
        if (!spec.businessRules) {
            return { ok: true, mode: "absent", errors, warnings, signature: null };
        }
        return {
            ok: true,
            mode: "legacy",
            errors,
            warnings: ["executable_rules_absent: modo LEGACY ativo (projeto antigo)"],
            signature: null,
        };
    }
    const br = spec.businessRules;
    const source = spec.businessRulesSource ?? br?.__source;
    if (source !== "executable_rules") {
        errors.push(`single_source_violation: spec.businessRulesSource=${source ?? "unset"} — engines ainda consomem BusinessManifest bruto`);
    }
    if (!br?.__executionSignature || br.__executionSignature !== spec.executableRules.signature) {
        errors.push("projection_signature_mismatch: businessRules não é projeção de executableRules");
    }
    return {
        ok: errors.length === 0,
        mode: "executable_rules",
        errors,
        warnings,
        signature: spec.executableRules.signature,
    };
}
export class ExecutableSingleSourceViolation extends Error {
    code = "EXECUTABLE_SINGLE_SOURCE_VIOLATION";
    stage;
    report;
    constructor(stage, report) {
        super(`[${stage}] single-source violation: ${report.errors.join(" | ")}`);
        this.stage = stage;
        this.report = report;
    }
}
/**
 * Enforcement por-agente. Lança se `executableRules` existe mas a spec não
 * está usando a projeção como fonte oficial. LEGACY/ABSENT liberam.
 */
export function assertExecutableSingleSource(spec, stage) {
    const report = auditExecutableRuleSingleSource(spec);
    if (!report.ok)
        throw new ExecutableSingleSourceViolation(stage, report);
    return report;
}
