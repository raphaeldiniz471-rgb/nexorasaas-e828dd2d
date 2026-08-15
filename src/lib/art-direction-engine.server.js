/**
 * Decide a estratégia global de Direção de Arte do projeto.
 */
export function decideArtDirection(intent, direction, arch, composition, motion) {
    const soph = intent.sophistication === "high" ? 1.2 : 1.0;
    const niche = (intent.niche || "").toLowerCase();
    // Decisão de Personalidade Base
    let personality = direction.brand_identity.personality || "professional";
    const strategy = {
        personality,
        visualLanguage: {
            photography: niche.includes("saas") ? "interface-led" : "lifestyle",
            graphic: arch.designLanguage === "minimal" ? "vector-clean" : "textured",
            composition: soph > 1.1 ? "dynamic" : "structured",
            lighting: soph > 1.1 ? "dramatic" : "natural"
        },
        treatment: {
            contrast: soph > 1.1 ? 70 : 50,
            saturation: arch.designLanguage === "commerce" ? 80 : 40,
            temperature: "neutral",
            sharpness: "crisp"
        },
        density: {
            maxAssetsPerPage: 8,
            preferredAssetFrequency: soph > 1.1 ? 0.4 : 0.7
        },
        fallback: {
            type: "abstract",
            intensity: 0.5
        }
    };
    // Adaptação por Nicho (Padrão V32)
    if (niche.includes("restaurante") || niche.includes("gastronomia")) {
        strategy.visualLanguage.photography = "gastronomic";
        strategy.treatment.temperature = "warm";
        strategy.treatment.saturation = 85;
    }
    else if (niche.includes("saas") || niche.includes("tecnologia")) {
        strategy.visualLanguage.photography = "product-interface";
        strategy.fallback.type = "ui-mockup";
    }
    else if (niche.includes("clinica") || niche.includes("saude")) {
        strategy.visualLanguage.lighting = "soft";
        strategy.treatment.saturation = 30;
        strategy.personality = "trustworthy";
    }
    else if (niche.includes("barbearia") || niche.includes("barber")) {
        // V37 Premium Hospitality
        strategy.visualLanguage.lighting = "dramatic";
        strategy.visualLanguage.photography = "editorial-portrait";
        strategy.treatment.temperature = "cold";
        strategy.treatment.contrast = 95;
        strategy.treatment.saturation = 20; // Black & White sophisticated feel
        strategy.personality = "premium-rebel";
    }
    return strategy;
}
/**
 * Define o papel e a configuração de um asset para um bloco específico.
 */
export function applyArtDirectionToBlock(block, strategy, sectionComp, index) {
    const role = mapKindToRole(block.kind);
    const hierarchy = index === 0 ? "primary" : (sectionComp.hierarchy === "primary" ? "secondary" : "supporting");
    const config = {
        role,
        hierarchy,
        relevanceScore: 100, // Inicial
        layout: {
            aspectRatio: hierarchy === "primary" ? "16/9" : "4/3",
            objectFit: "cover",
            objectPosition: "center",
            responsiveCrops: {
                mobile: { ratio: "1/1", position: "center" },
                desktop: { ratio: hierarchy === "primary" ? "21/9" : "16/9", position: "center" }
            }
        },
        fallback: {
            type: strategy.visualLanguage.graphic === "vector-clean" ? "abstract" : "geometric",
            intensity: 0.5
        }
    };
    // Inteligência de Crop & Aspect Ratio
    if (sectionComp.pattern === "bento") {
        config.layout.aspectRatio = "1/1";
    }
    else if (sectionComp.pattern === "cinematic") {
        config.layout.aspectRatio = "21/9";
        config.layout.objectFit = "cover";
    }
    return config;
}
function mapKindToRole(kind) {
    const k = kind.toLowerCase();
    if (k === "hero")
        return "hero";
    if (k === "features" || k === "benefits")
        return "product";
    if (k === "testimonials" || k === "reviews")
        return "social-proof";
    if (k === "cta")
        return "cta";
    if (k === "process" || k === "how-it-works")
        return "process";
    return "editorial";
}
