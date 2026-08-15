/**
 * Decide a estratégia de movimento de uma página baseada no DNA e composição.
 */
export function decideMotionStrategy(intent, direction, arch, composition) {
    const soph = intent.sophistication === "high" ? 1.2 : 1.0;
    const designStyle = direction.brand_identity.design_style;
    // Escolha de Personalidade
    let personality = "minimal";
    if (soph > 1.1)
        personality = "luxury";
    else if (designStyle === "editorial")
        personality = "editorial";
    else if (arch.designLanguage === "industrial" || arch.designLanguage === "workspace")
        personality = "tech";
    else if (arch.designLanguage === "commerce")
        personality = "commercial";
    // Reveal Defaults
    const revealMap = {
        minimal: { type: "fade", duration: 0.4, easing: "cubic-bezier(0.16, 1, 0.3, 1)", stagger: 0.05 },
        editorial: { type: "fade-up", duration: 0.8, easing: "cubic-bezier(0.25, 1, 0.5, 1)", stagger: 0.1 },
        tech: { type: "clip", duration: 0.3, easing: "ease-out", stagger: 0.03 },
        luxury: { type: "blur", duration: 1.2, easing: "cubic-bezier(0.22, 1, 0.36, 1)", stagger: 0.15 },
        commercial: { type: "fade-up", duration: 0.4, easing: "ease-in-out", stagger: 0.05 }
    };
    const strategy = {
        personality,
        reveal: revealMap[personality],
        interactions: {
            button: { hover: personality === "tech" ? "glow" : "lift", active: "scale-in" },
            card: { hover: personality === "luxury" ? "none" : "lift" },
            link: { hover: "underline" },
            image: { hover: personality === "luxury" ? "parallax" : "zoom" }
        },
        scroll: {
            parallax: personality === "luxury" || personality === "editorial",
            smooth: true,
            storytelling: soph > 1.1 && composition.global.rhythm === "narrative"
        },
        budget: {
            maxComplexity: personality === "minimal" ? 30 : 70,
            priorityElements: ["hero", "headline", "primary-cta", "feature-main"]
        }
    };
    return strategy;
}
/**
 * Aplica a estratégia de movimento a um bloco específico.
 */
export function applyMotionToBlock(block, strategy, composition, index) {
    const isPriority = strategy.budget.priorityElements.includes(block.kind);
    const intensity = isPriority ? 1.0 : (strategy.budget.maxComplexity / 100);
    return {
        reveal: strategy.reveal.type !== "none" ? {
            ...strategy.reveal,
            duration: strategy.reveal.duration * intensity,
            delay: (index * strategy.reveal.stagger) + (isPriority ? 0 : 0.2)
        } : null,
        hover: block.kind === "cta" ? strategy.interactions.button : (block.kind === "features" ? strategy.interactions.card : null),
        parallax: strategy.scroll.parallax && (block.kind === "hero" || block.kind === "cta")
    };
}
