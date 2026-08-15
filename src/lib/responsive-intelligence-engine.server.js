/**
 * Decide a estratégia global de Responsividade do projeto.
 */
export function decideResponsiveStrategy(intent, direction, arch, composition) {
    const isHighEnd = intent.sophistication === "high" || direction.brand_identity.sophistication_level === "high";
    return {
        typography: {
            fluid: true,
            scales: {
                mobile: { fontSize: "0.875rem", lineHeight: "1.5", letterSpacing: "-0.01em", maxWidth: "100%" },
                tablet: { fontSize: "1rem", lineHeight: "1.5", letterSpacing: "-0.01em", maxWidth: "90%" },
                laptop: { fontSize: "1rem", lineHeight: "1.6", letterSpacing: "0", maxWidth: "1200px" },
                desktop: { fontSize: "1.125rem", lineHeight: "1.6", letterSpacing: "0", maxWidth: "1440px" },
                wide: { fontSize: "1.25rem", lineHeight: "1.6", letterSpacing: "0.01em", maxWidth: "1800px" },
            }
        },
        layout: {
            grid: { mobile: 1, tablet: 2, laptop: 12, desktop: 12, wide: 12 },
            gap: { mobile: "1rem", tablet: "1.5rem", laptop: "2rem", desktop: "2.5rem", wide: "3rem" },
            padding: { mobile: "1.5rem", tablet: "3rem", laptop: "6rem", desktop: "8rem", wide: "12rem" },
        },
        navigation: {
            type: { mobile: "hamburger", tablet: "hamburger", laptop: "sticky", desktop: "sticky", wide: "fixed" },
            breakpoint: "1024px"
        },
        motion: {
            intensity: { mobile: 0.3, tablet: 0.6, laptop: 1.0, desktop: 1.0, wide: 1.0 },
            enabled: { mobile: isHighEnd, tablet: true, laptop: true, desktop: true, wide: true }
        }
    };
}
/**
 * Define a configuração responsiva de um bloco específico.
 */
export function applyResponsiveToBlock(block, strategy, sectionComp, index) {
    const isFirst = index === 0;
    // Mapeamento de prioridade
    let priority = "P1";
    if (isFirst || block.kind === "hero" || block.kind === "cta")
        priority = "P0";
    else if (block.kind === "features" || block.kind === "benefits")
        priority = "P1";
    else if (block.kind === "testimonials")
        priority = "P2";
    else
        priority = "P3";
    const config = {
        priority,
        visibility: {
            mobile: priority !== "P3",
            tablet: true,
            laptop: true,
            desktop: true,
            wide: true
        },
        adaptation: {
            pattern: {
                mobile: "stacked",
                tablet: sectionComp.pattern === "grid" ? "grid-2" : "stacked",
                laptop: sectionComp.pattern,
                desktop: sectionComp.pattern,
                wide: sectionComp.pattern
            },
            alignment: {
                mobile: "center",
                tablet: sectionComp.alignment === "justify" ? "left" : sectionComp.alignment,
                laptop: sectionComp.alignment === "justify" ? "left" : sectionComp.alignment,
                desktop: sectionComp.alignment === "justify" ? "left" : sectionComp.alignment,
                wide: sectionComp.alignment === "justify" ? "left" : sectionComp.alignment
            }
        }
    };
    // Lógica específica para Hero
    if (block.kind === "hero") {
        config.adaptation.pattern.mobile = "centered-content";
        config.adaptation.alignment.mobile = "center";
    }
    return config;
}
