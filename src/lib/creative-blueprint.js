import { architectureTokens } from "./design-architecture-engine";
import { canonicalJsonStringify } from "./canonical-json";
export class CreativeBlueprintFrozenError extends Error {
    code = "CREATIVE_BLUEPRINT_FROZEN";
    constructor(brain, section) {
        super(`CREATIVE_BLUEPRINT_FROZEN: "${brain}" tentou escrever em "${section}" após a aprovação do Creative Brain.`);
        this.name = "CreativeBlueprintFrozenError";
    }
}
// ────────────────────────────────────────────────────────────────────────
// Construção / escrita
// ────────────────────────────────────────────────────────────────────────
export function emptyCreativeBlueprint(projectSeed) {
    return {
        version: "1.0",
        projectSeed,
        frozen: false,
        signature: "",
        identity: { brand: "", personality: [], positioning: "", emotionalTone: "", language: "pt-BR" },
        branding: { artDirection: "", style: "", references: [], feeling: "", maturity: "startup" },
        designSystem: {
            architectureId: "", architecture: null, tokens: null,
            colors: { palette: "", primary: "", surface: "", accent: "" },
            typography: { family: "", scale: "", headingWeight: "" },
            spacing: { rhythm: "", sectionGap: "", density: "" },
            radius: "", shadows: "", grid: "", motion: "",
            responsiveness: { breakpoints: ["sm", "md", "lg", "xl"], strategy: "mobile-first" },
        },
        landing: {
            narrative: [], hero: { headline: "", subheadline: "", variant: "" },
            cta: { primary: "", secondary: "", title: "" },
            storytelling: [], sectionOrder: [], blocks: [], socialProof: [], differentiators: [],
        },
        ux: { flow: [], informationArchitecture: [], hierarchy: [], onboarding: [], journey: [] },
        ui: { components: [], layouts: [], containers: [], patterns: [], cards: "", menus: "", dashboards: [] },
        microinteractions: { animations: [], hover: "", loading: "", feedback: [], transitions: "" },
        copy: { headlines: [], subheadlines: [], benefits: [], cta: [], faq: [], objections: [] },
        conversion: { triggers: [], trust: [], scarcity: [], socialProof: [] },
        niche: { slug: null, identity: "", expectations: [], language: [], patterns: [] },
        creativity: { innovationLevel: 0, diversityScore: 0, exclusiveElements: [] },
        contributions: [],
    };
}
/**
 * Única API de escrita do Creative Blueprint. Depois de `freezeCreativeBlueprint`
 * qualquer escrita lança `CreativeBlueprintFrozenError`.
 */
export function writeCreative(bp, brain, section, patch, notes) {
    if (bp.frozen)
        throw new CreativeBlueprintFrozenError(brain, section);
    bp[section] = { ...bp[section], ...patch };
    const existing = bp.contributions.find((c) => c.brain === brain);
    if (existing) {
        if (!existing.sections.includes(section))
            existing.sections.push(section);
        if (notes?.length)
            existing.notes = [...(existing.notes ?? []), ...notes];
    }
    else {
        bp.contributions.push({ brain, sections: [section], notes });
    }
    return bp;
}
/** Assina e congela — nenhum cérebro pode alterar o Blueprint depois disto. */
export function freezeCreativeBlueprint(bp) {
    const body = { ...bp, frozen: false, signature: "" };
    bp.signature = fingerprintHash(canonicalJsonStringify(body));
    bp.frozen = true;
    return bp;
}
export function fingerprintHash(s) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
}
/** Vetor comparável usado pela Memória Criativa e pela auditoria. */
export function creativeFingerprint(bp) {
    const d = bp.designSystem;
    return [
        `arch:${d.architectureId}`,
        `grid:${d.grid}`, `motion:${d.motion}`, `radius:${d.radius}`,
        `type:${d.typography.family}`, `scale:${d.typography.scale}`,
        `palette:${d.colors.palette}`, `primary:${d.colors.primary}`,
        `cards:${bp.ui.cards}`, `menus:${bp.ui.menus}`,
        `hero:${bp.landing.hero.variant}`,
        ...bp.landing.sectionOrder.map((k) => `section:${k}`),
        ...bp.ui.layouts.map((l) => `layout:${l}`),
        ...bp.ui.components.slice(0, 12).map((c) => `component:${c}`),
        ...bp.landing.narrative.map((n) => `narrative:${n}`),
        ...bp.branding.references.map((r) => `ref:${r}`),
        ...bp.identity.personality.map((p) => `personality:${p}`),
        ...bp.conversion.triggers.map((t) => `trigger:${t}`),
    ].filter((x) => !/:$/.test(x));
}
// ────────────────────────────────────────────────────────────────────────
// Autoridade em tempo de execução — UI Composer é apenas executor
// ────────────────────────────────────────────────────────────────────────
let ACTIVE = null;
/** Ativa o Blueprint da composição corrente (chamado pelo UI Composer). */
export function setActiveCreativeBlueprint(bp) {
    ACTIVE = bp && bp.frozen ? bp : null;
}
export function getActiveCreativeBlueprint() {
    return ACTIVE;
}
/** Arquitetura visual oficial do projeto — nunca decidida no Composer. */
export function activeCreativeArchitecture() {
    const arch = ACTIVE?.designSystem.architecture;
    if (!arch)
        return null;
    return { arch, tokens: architectureTokens(arch) };
}
/** Ordem oficial das seções da landing (decidida pelo Creative Brain). */
export function activeLandingOrder() {
    const order = ACTIVE?.landing.sectionOrder;
    return order?.length ? order : null;
}
/** Copy oficial do hero, quando o Creative Brain a definiu. */
export function activeHeroCopy() {
    const h = ACTIVE?.landing.hero;
    return h?.headline ? { headline: h.headline, subheadline: h.subheadline } : null;
}
export function getCreativeBlueprintFromSpec(spec) {
    const bp = spec?.creativeBlueprint;
    return bp && bp.version === "1.0" ? bp : null;
}
