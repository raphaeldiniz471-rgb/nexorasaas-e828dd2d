export function auditPageComposition(sections) {
    const errors = [];
    const findings = [];
    let score = 100;
    if (sections.length < 3) {
        errors.push("COMPOSITION_TOO_SHORT");
        score -= 40;
    }
    // 1. Detectar padrões repetitivos (Ex: Hero -> Cards -> Cards -> Cards)
    let consecutiveSameKind = 0;
    let lastKind = "";
    for (const s of sections) {
        if (s.kind === lastKind && s.kind !== "spacer") {
            consecutiveSameKind++;
        }
        else {
            consecutiveSameKind = 0;
        }
        if (consecutiveSameKind >= 2) {
            errors.push(`REPETITIVE_PATTERN_DETECTED:${s.kind}`);
            score -= 20;
        }
        lastKind = s.kind;
    }
    // 2. Verificar Hierarquia (Deve ter um Primary Focus)
    const hasPrimary = sections.some(s => s.props?.composition?.hierarchy === "primary");
    if (!hasPrimary) {
        errors.push("MISSING_VISUAL_HIERARCHY");
        score -= 15;
    }
    // 3. Verificar Ritmo (Alternância de Densidade/Espaçamento)
    const densities = sections.map(s => s.props?.composition?.density).filter(Boolean);
    const allSameDensity = densities.length > 2 && new Set(densities).size === 1;
    if (allSameDensity) {
        findings.push("MONOTONOUS_RHYTHM_DETECTED");
        score -= 10;
    }
    // 4. Whitespace Intelligence check
    const hasWhitespaceIntent = sections.some(s => s.props?.composition?.spacing);
    if (!hasWhitespaceIntent) {
        findings.push("ARBITRARY_WHITESPACE_DETECTED");
        score -= 10;
    }
    return {
        ok: score >= 70 && errors.length === 0,
        score: Math.max(0, score),
        errors,
        findings
    };
}
