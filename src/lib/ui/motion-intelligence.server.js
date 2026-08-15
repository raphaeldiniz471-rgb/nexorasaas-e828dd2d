export function runMotionIntelligence(direction, hero, component) {
    const personality = direction.brand_identity.personality.toLowerCase();
    const sophistication = direction.brand_identity.sophistication_level.toLowerCase();
    const prompt = (direction.source_prompt || "").toLowerCase();
    // 1. Definir Preset Base
    let preset = "saas";
    // SOBERANIA DO PROMPT: Nuances de animação e velocidade
    const isLuxuryPrompt = prompt.includes("sofisticado") || prompt.includes("luxury") || prompt.includes("premium");
    const isEditorialPrompt = prompt.includes("editorial") || prompt.includes("suave") || prompt.includes("negative space");
    if (isLuxuryPrompt || sophistication === "high" || personality.includes("luxury") || personality.includes("premium")) {
        preset = "luxury";
    }
    else if (isEditorialPrompt || direction.typography_system.editorial_feel) {
        preset = "editorial";
    }
    else if (direction.conversion_strategy.includes("action") || prompt.includes("ação") || prompt.includes("rápido")) {
        preset = "conversion";
    }
    // 2. Mapear estratégias por preset
    const presets = {
        luxury: {
            preset: "luxury",
            intensity: "low",
            speed: "slow",
            entrance_animations: {
                type: "fade-reveal",
                hierarchy: ["title", "visual", "subtitle", "cta"]
            },
            scroll_experience: {
                parallax_intensity: 0.05,
                progressive_reveal: true,
                depth_movement: true
            },
            hover_system: {
                button_elevation: false,
                card_displacement: true,
                image_zoom: 1.05
            },
            depth_engine: {
                animated_blur: true,
                dynamic_gradients: false,
                floating_elements: true,
                glass_effects: true
            },
            performance: {
                prioritize_transform: true,
                mobile_optimized: true
            }
        },
        saas: {
            preset: "saas",
            intensity: "medium",
            speed: "normal",
            entrance_animations: {
                type: "blur-reveal",
                hierarchy: ["title", "subtitle", "cta", "visual"]
            },
            scroll_experience: {
                parallax_intensity: 0.1,
                progressive_reveal: true,
                depth_movement: true
            },
            hover_system: {
                button_elevation: true,
                card_displacement: true,
                image_zoom: 1.1
            },
            depth_engine: {
                animated_blur: true,
                dynamic_gradients: true,
                floating_elements: true,
                glass_effects: true
            },
            performance: {
                prioritize_transform: true,
                mobile_optimized: true
            }
        },
        editorial: {
            preset: "editorial",
            intensity: "low",
            speed: "normal",
            entrance_animations: {
                type: "smooth-slide",
                hierarchy: ["title", "subtitle", "visual", "cta"]
            },
            scroll_experience: {
                parallax_intensity: 0,
                progressive_reveal: true,
                depth_movement: false
            },
            hover_system: {
                button_elevation: false,
                card_displacement: false,
                image_zoom: 1.02
            },
            depth_engine: {
                animated_blur: false,
                dynamic_gradients: false,
                floating_elements: false,
                glass_effects: false
            },
            performance: {
                prioritize_transform: true,
                mobile_optimized: true
            }
        },
        conversion: {
            preset: "conversion",
            intensity: "high",
            speed: "fast",
            entrance_animations: {
                type: "scale-reveal",
                hierarchy: ["cta", "title", "subtitle", "visual"]
            },
            scroll_experience: {
                parallax_intensity: 0.15,
                progressive_reveal: true,
                depth_movement: true
            },
            hover_system: {
                button_elevation: true,
                card_displacement: true,
                image_zoom: 1.15
            },
            depth_engine: {
                animated_blur: true,
                dynamic_gradients: true,
                floating_elements: true,
                glass_effects: true
            },
            performance: {
                prioritize_transform: true,
                mobile_optimized: true
            }
        }
    };
    return presets[preset];
}
