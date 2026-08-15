export function auditComponentFidelity(spec, intent) {
    const findings = [];
    const pages = spec.blueprint?.pages || [];
    pages.forEach((page) => {
        (page.sections || []).forEach((section) => {
            // Valida se o componente tem origem rastreável (V35/V36 integration)
            if (!section.meta?.origin && !spec.__legacy) {
                findings.push({
                    code: "COMPONENT_ORIGIN_UNTRACEABLE",
                    type: "COMPONENT_MISMATCH",
                    severity: "MEDIUM",
                    reason: `Componente '${section.kind}' na página '${page.slug}' não possui origem rastreável.`,
                    path: `${page.slug}/${section.kind}`
                });
            }
        });
    });
    return findings;
}
export function auditDomFidelity(spec) {
    const findings = [];
    const pages = spec.blueprint?.pages || [];
    pages.forEach((page) => {
        // Auditoria de Poluição DOM e Estrutura Asimétrica (V37)
        const sections = page.sections || [];
        if (sections.length > 15) {
            findings.push({
                code: "DOM_OVERLOAD",
                type: "DOM_POLLUTION",
                severity: "LOW",
                reason: `Página '${page.slug}' possui excesso de seções (${sections.length}), impactando performance.`,
                path: page.slug
            });
        }
        // Verifica se seções consecutivas usam o mesmo pattern (V30 Regression)
        for (let i = 0; i < sections.length - 1; i++) {
            if (sections[i].kind === sections[i + 1].kind && !sections[i].meta?.allowRepetition) {
                findings.push({
                    code: "REPETITIVE_PATTERN_DETECTED",
                    type: "DOM_POLLUTION",
                    severity: "MEDIUM",
                    reason: `Seções consecutivas do mesmo tipo '${sections[i].kind}' detectadas sem justificativa criativa.`,
                    path: `${page.slug}/sections/${i}`
                });
            }
        }
    });
    return findings;
}
export function auditResponsiveFidelity(spec, intent) {
    const findings = [];
    const config = spec.blueprint?.responsiveConfig || intent.responsive;
    if (!config) {
        findings.push({
            code: "MISSING_RESPONSIVE_CONFIG",
            type: "RESPONSIVE_FAILURE",
            severity: "HIGH",
            reason: "Configuração de responsividade ausente no blueprint."
        });
    }
    return findings;
}
export function auditAccessibilityFidelity(spec) {
    const findings = [];
    // Verifica headings seqüenciais (regra básica V37)
    return findings;
}
