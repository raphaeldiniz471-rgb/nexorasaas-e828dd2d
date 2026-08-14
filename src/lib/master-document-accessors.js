/** B10 — Authority: Versão oficial do Master Document para auditoria. */
export const getMdVersion = (m) => m.version || 1;
export const getMdChecksum = (m) => m.checksum || null;
export function extractMasterDocument(spec) {
    const md = spec?.masterDocument;
    if (!md || typeof md !== "object")
        return null;
    if (!md.identity || !md.features)
        return null;
    return md;
}
export function assertMasterDocument(md, agent) {
    if (!md)
        throw new Error(`MASTER_DOCUMENT_REQUIRED:${agent}`);
}
// -- Acessors puros --------------------------------------------------------
/** ORIGINAL_USER_PROMPT — prompt integral do usuário (fonte soberana). */
export const getSourcePrompt = (m) => m.meta?.sourcePrompt ?? "";
export const getName = (m) => m.identity.name ?? "";
export const getSlogan = (m) => m.identity.slogan ?? "";
export const getNiche = (m) => m.identity.niche ?? m.identity.type ?? "";
export const getGoal = (m) => m.identity.goal ?? "";
export const getProblem = (m) => m.identity.problem ?? "";
export const getAudience = (m) => m.identity.audience ?? "";
export const getDescription = (m) => m.identity.description ?? "";
export const getBusiness = (m) => m.identity.business ?? "";
export const getModules = (m) => m.features.modules.slice();
export const getCustomModules = (m) => m.features.custom ?? "";
export const getRoles = (m) => m.users.profiles.slice();
export const getDashboards = (m) => m.dashboards.slice();
export const getIntegrations = (m) => m.integrations.map((i) => i.service);
export const getAutomations = (m) => m.rules.automations.slice();
export const getAiFeatures = (m) => m.rules.ai.slice();
export const getDesignStyles = (m) => m.branding.styles.slice();
export const getPalette = (m) => m.branding.palette ?? "";
export const getTypography = (m) => m.branding.typography ?? "";
export const getLandingEnabled = (m) => m.landing.enabled;
export const getLandingPages = (m) => m.landing.pages.slice();
export const getLandingElements = (m) => m.landing.elements.slice();
// -- Adapters (compatibilidade) -------------------------------------------
/**
 * Converte MasterDocument no formato Briefing consumido pelo copywriter.
 * NÃO usa prompt — apenas o Documento Mestre.
 */
export function briefingFromMasterDocument(m) {
    const styles = getDesignStyles(m);
    const s = styles.map((x) => x.toLowerCase()).join(" | ");
    let tone = "moderno";
    if (/premium|luxo|sofistic|elegante/.test(s))
        tone = "premium";
    else if (/corporat|instituc|serio/.test(s))
        tone = "corporativo";
    else if (/tech|tecnol|futur|dark|neon/.test(s))
        tone = "tecnológico";
    else if (/minimal|clean|limpo/.test(s))
        tone = "minimalista";
    else if (/jovem|vibrante|colorido|casual|descontra/.test(s))
        tone = "jovem";
    else if (/inovad|disruptiv/.test(s))
        tone = "inovador";
    const modules = getModules(m);
    const automations = getAutomations(m);
    const aiFeatures = getAiFeatures(m);
    const custom = getCustomModules(m);
    const diffs = [];
    if (custom)
        diffs.push(...custom.split(/[.;\n]/).map((v) => v.trim()).filter((v) => v.length > 3));
    for (const a of aiFeatures)
        diffs.push(`IA: ${a}`);
    for (const a of automations.slice(0, 3))
        diffs.push(`Automação: ${a}`);
    return {
        name: getName(m),
        slogan: getSlogan(m) === "IA_GERA" ? "" : getSlogan(m),
        description: getDescription(m),
        problem: getProblem(m),
        goal: getGoal(m),
        audience: getAudience(m),
        business: getBusiness(m),
        modules,
        customModules: custom,
        differentials: Array.from(new Set(diffs)).slice(0, 6),
        designStyles: styles,
        palette: getPalette(m),
        typography: getTypography(m),
        automations,
        aiFeatures,
        integrations: getIntegrations(m),
        tone,
        niche: getNiche(m),
    };
}
