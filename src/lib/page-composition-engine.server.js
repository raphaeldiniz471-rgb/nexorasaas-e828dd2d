export function composePageStructure(intent, direction, arch, blocks) {
    const soph = intent.sophistication === "high" || direction.brand_identity.sophistication_level === "high" ? 1.2 : 1;
    const isEditorial = direction.brand_identity.design_style === "editorial" || arch.designLanguage === "editorial";
    // NEXORA V37 — Composition Mode Decision
    let mode = "LANDING_CONVERSION";
    if (intent.projectType === "website" && intent.siteArchitecture === "multi_page") {
        mode = "WEBSITE_EXPLORATION";
    }
    else if (intent.projectType === "saas") {
        mode = "SAAS_PRODUCT";
    }
    const composition = {
        sections: {},
        global: {
            grid: isEditorial ? "editorial" : (soph > 1 ? "asymmetric" : "12-column"),
            rhythm: mode === "WEBSITE_EXPLORATION" ? "fluid" : "narrative",
            whitespace: mode === "WEBSITE_EXPLORATION" ? 1.4 : (soph > 1 ? 1.2 : 1.0),
            mode
        }
    };
    blocks.forEach((block, idx) => {
        composition.sections[block.kind + idx] = decideSectionComposition(block, intent, direction, arch, idx, blocks.length, mode);
    });
    return composition;
}
function decideSectionComposition(block, intent, direction, arch, index, total, mode) {
    const isFirst = index === 0;
    const isDense = mode === "LANDING_CONVERSION" ? index % 2 === 0 : false;
    let pattern = "minimal";
    let width = mode === "WEBSITE_EXPLORATION" ? "wide" : "contained";
    if (block.kind === "hero") {
        pattern = mode === "WEBSITE_EXPLORATION" ? "split" : "immersive";
    }
    else if (block.kind === "features") {
        pattern = mode === "WEBSITE_EXPLORATION" ? "grid" : "alternating";
    }
    return {
        pattern,
        width,
        alignment: isFirst ? "center" : "left",
        density: mode === "WEBSITE_EXPLORATION" ? "airy" : (isDense ? "dense" : "balanced"),
        hierarchy: isFirst ? "primary" : "secondary",
        spacing: {
            paddingY: mode === "WEBSITE_EXPLORATION" ? "10rem" : "6rem",
            gap: "4rem",
        }
    };
}
