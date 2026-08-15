export function captureDesignIntent(md, brief) {
    // Traduz o Master Document e o Creative Brief para um modelo de intenção puro
    return {
        layout: {
            composition: brief.visualStrategy?.composition || "bento",
            density: brief.visualStrategy?.density || "balanced",
            hierarchy: brief.contentStrategy?.hierarchy || [],
        },
        tokens: {
            colors: brief.visualStrategy?.tokens?.colors || {},
            typography: brief.visualStrategy?.tokens?.typography || {},
            spacing: brief.visualStrategy?.tokens?.spacing || {},
            radius: brief.visualStrategy?.tokens?.radius || "0.5rem",
            shadows: brief.visualStrategy?.tokens?.shadows || [],
        },
        motion: {
            personality: brief.visualStrategy?.motion?.personality || "subtle",
            intensity: brief.visualStrategy?.motion?.intensity || 5,
        },
        responsive: {
            breakpoints: [320, 360, 390, 414, 768, 1024, 1280, 1440, 1920],
            behavior: "fluid",
        },
        interaction: {
            states: ["hover", "focus", "active", "disabled"],
            feedbackType: "tactile",
        },
        contentPriority: brief.contentStrategy?.priorityMap || {},
    };
}
