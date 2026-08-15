/**
 * Decide a composição de uma página baseada no DNA do negócio e na direção criativa.
 */
export function composePageStructure(intent, direction, arch, blocks) {
    const soph = intent.sophistication === "high" || direction.brand_identity.sophistication_level === "high" ? 1.2 : 1;
    const isEditorial = direction.brand_identity.design_style === "editorial" || arch.designLanguage === "editorial";
    const composition = {
        sections: {},
        global: {
            grid: isEditorial ? "editorial" : (soph > 1 ? "asymmetric" : "12-column"),
            rhythm: "narrative",
            whitespace: soph > 1 ? 1.2 : 1.0,
        }
    };
    blocks.forEach((block, idx) => {
        composition.sections[block.kind + idx] = decideSectionComposition(block, intent, direction, arch, idx, blocks.length);
    });
    return composition;
}
function decideSectionComposition(block, intent, direction, arch, index, total) {
    const isFirst = index === 0;
    const isLast = index === total - 1;
    const soph = intent.sophistication === "high" ? 1.2 : 1;
    // RITMO VISUAL: Alternar densidade baseada no índice (par/ímpar)
    const isDense = index % 2 === 0;
    let pattern = "minimal";
    let width = "contained";
    if (block.kind === "hero") {
        pattern = arch.hero === "immersive" ? "immersive" : (arch.hero === "editorial" ? "editorial" : "split");
        width = pattern === "immersive" ? "full" : "contained";
    }
    else if (block.kind === "features" || block.kind === "benefits") {
        pattern = arch.grid === "bento" ? "bento" : (isDense ? "alternating" : "feature-spotlight");
        width = arch.grid === "asymmetric" ? "wide" : "contained";
    }
    else if (block.kind === "cta") {
        pattern = soph > 1.1 ? "cinematic" : "centered";
        width = pattern === "cinematic" ? "full" : "contained";
    }
    return {
        pattern,
        width,
        alignment: isFirst ? "center" : (index % 3 === 0 ? "left" : "center"),
        density: isDense ? "dense" : "airy",
        hierarchy: isFirst ? "primary" : (isLast ? "primary" : "secondary"),
        spacing: {
            paddingY: isFirst ? "0" : (arch.rhythm === "airy" ? "12rem" : "6rem"),
            gap: arch.rhythm === "compact" ? "2rem" : "4rem",
        }
    };
}
