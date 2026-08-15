export function auditComponentQuality(strategy, componentData) {
    const reasons = [];
    let score = 10;
    // 1. Originalidade & Adequação
    if (strategy.composition === "interactive-cards" && !componentData.interactive) {
        score -= 1.5;
        reasons.push("Composição interactive-cards sem elementos interativos.");
    }
    // 2. Consistência da Marca
    if (strategy.variation === "dark" && componentData.bg === "light") {
        score -= 2;
        reasons.push("Variação dark aplicada em fundo claro.");
    }
    // 3. Harmonia visual (Simulação de heurística)
    if (componentData.items && componentData.items.length < 3 && strategy.composition === "bento-grid") {
        score -= 2;
        reasons.push("Bento Grid com poucos itens prejudica o ritmo visual.");
    }
    return {
        score,
        pass: score >= 9,
        reasons
    };
}
