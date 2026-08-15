export async function compileCreativeBrief(md) {
    const isPremium = md.identity.positioning === "premium" || md.identity.positioning === "luxury";
    const styles = md.branding?.styles || [];
    // NEXORA V35 — Inteligência de Composição Baseada em DNA
    const composition = styles.includes("Bento") ? "bento"
        : styles.includes("Editorial") ? "editorial"
            : isPremium ? "asymmetric"
                : "grid";
    const density = md.identity.sophistication === "high" ? "spacious"
        : md.identity.sophistication === "low" ? "compact"
            : "balanced";
    // Mapeamento de Intenção Real (V35)
    const intentMap = {
        hero: isPremium ? "Cinematic Emotional Impact" : "High Conversion Direct Action",
        composition: `${composition.toUpperCase()} Rhythm`,
        motion: md.branding?.personality?.includes("Tech") ? "Kinetic Energy" : "Subtle Fluidity",
        art: `Contextual ${md.identity.niche} assets`
    };
    return {
        objective: md.identity?.goal || "Desenvolvimento de Solução Digital",
        audience: md.identity?.audience || "Público Geral",
        positioning: md.identity?.positioning || "standard",
        valueProposition: md.identity?.valueProposition || md.identity?.description || "",
        tone: md.branding?.tone || "Professional",
        visualDirection: styles.join(", ") || "Modern",
        constraints: md.rules?.prohibitedElements || [],
        intentMap,
        projectType: md.identity.projectType,
        siteArchitecture: md.identity.siteArchitecture,
        siteMap: md.identity.siteMap,
        visualStrategy: {
            composition,
            density,
            tokens: {
                colors: md.branding?.palette ? { primary: md.branding.palette } : { primary: "#3B82F6" },
                typography: {
                    heading: md.branding?.typography || "Inter",
                    body: "Inter",
                    scale: isPremium ? "fluid" : "standard"
                },
                spacing: { base: density === "spacious" ? "1.5rem" : "1rem" },
                radius: isPremium ? "1rem" : "0.5rem"
            },
            motion: {
                personality: intentMap.motion,
                intensity: isPremium ? 7 : 5
            }
        },
        contentStrategy: {
            hierarchy: md.features?.modules?.map((m, i) => ({
                id: m,
                importance: md.identity.mainOffer === m ? 10 : (8 - i),
                role: "feature"
            })) || [],
            priorityMap: {}
        }
    };
}
