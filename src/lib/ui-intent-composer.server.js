/**
 * UI INTENT COMPOSER — decide a INTERFACE a partir do Documento Mestre e dos
 * manifests do pipeline, nunca de templates, pools de frases ou RNG.
 */
import { detectLinkIntent } from "./link-intent-contract";
const str = (v) => (typeof v === "string" ? v.trim() : "");
export const capUp = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
export const stripDot = (t) => t.replace(/[.!?]+\s*$/, "");
export function joinPt(items, max = 3) {
    const l = items.slice(0, max).map((x) => x.toLowerCase().trim()).filter(Boolean);
    if (!l.length)
        return "";
    if (l.length === 1)
        return l[0];
    return `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}`;
}
export function buildProjectIntent(spec) {
    const s = spec;
    const md = s?.masterDocument;
    if (!md?.identity)
        return null;
    const id = md.identity;
    const intent = {
        sourcePrompt: str(md.meta?.sourcePrompt),
        name: str(id.name),
        slogan: str(id.slogan) === "IA_GERA" ? "" : str(id.slogan),
        goal: str(id.goal),
        problem: str(id.problem),
        audience: str(id.audience),
        description: str(id.description),
        business: str(id.business),
        niche: str(id.niche) || str(id.type),
        modules: (md.features?.modules ?? []).filter(Boolean),
        automations: (md.rules?.automations ?? []).filter(Boolean),
        ai: (md.rules?.ai ?? []).filter(Boolean),
        integrations: (md.integrations ?? []).map((i) => str(i.service)).filter(Boolean),
        roles: (md.users?.profiles ?? []).map((p) => (typeof p === "string" ? p : p.name)).filter(Boolean),
        dashboards: (md.dashboards ?? []).map((d) => (typeof d === "string" ? d : d.name)).filter(Boolean),
        landingEnabled: md.landing?.enabled ?? true,
        landingElements: (md.landing?.elements ?? []).filter(Boolean),
        styles: (md.branding?.styles ?? []).filter(Boolean),
        palette: str(md.branding?.palette),
        typography: str(md.branding?.typography),
        entities: (s?.entities ?? []).map((e) => e.name).filter(Boolean),
        kpis: [],
        linkIntent: detectLinkIntent(str(md.meta?.sourcePrompt), s?.projectIntent || "website"),
        projectType: md.identity.projectType || "saas",
        siteArchitecture: md.identity.siteArchitecture || "single_page",
        positioning: str(id.positioning),
        sophistication: str(id.sophistication),
        mainOffer: str(id.mainOffer),
        differentiators: id.differentiators || [],
        valueProposition: str(id.valueProposition),
        customerPains: id.customerPains || [],
        customerDesires: id.customerDesires || [],
        objections: id.objections || [],
        awarenessStage: str(id.awarenessStage),
        personality: md.branding?.personality || [],
        tone: str(md.branding?.tone),
    };
    return intent;
}
export function heroCopy(i) {
    const ev = [];
    let headline = i.mainOffer ? capUp(stripDot(i.mainOffer)) : (i.name || "NEXORA");
    let sub = i.description ? capUp(stripDot(i.description)) : "";
    return { headline, sub, evidence: ev };
}
export function ctaCopy(i) {
    return { primary: "Começar agora", secondary: "Saber mais", title: "Pronto para começar?" };
}
export function faqFromIntent(i) {
    return ["Como funciona?"];
}
export function landingPlan(i) {
    // WEBSITE HOME PROTECTION (Regra 4)
    if (i.projectType === "website" && i.siteArchitecture === "multi_page" && (i.currentPage === "home" || !i.currentPage)) {
        return websiteHomePlan(i);
    }
    const blocks = [];
    if (i.valueProposition) {
        blocks.push({
            kind: "benefits",
            title: i.valueProposition,
            why: "proposta de valor concentrada",
            evidence: [{ field: "identity.valueProposition", value: i.valueProposition }]
        });
    }
    if (i.modules.length) {
        blocks.push({
            kind: "features",
            title: "Recursos",
            why: "oferta concentrada",
            evidence: i.modules.map(m => ({ field: "features.modules", value: m })),
            items: i.modules.map(m => `Recurso ${m}`)
        });
    }
    blocks.push({
        kind: "cta",
        title: "Comece agora",
        why: "conversão concentrada",
        evidence: [{ field: "identity.goal", value: i.goal }]
    });
    return blocks;
}
export function websiteHomePlan(i) {
    const blocks = [];
    // Decisão de NARRATIVA para Home de Website (V37 - Regra 4)
    // HOME ≠ LANDING PAGE (compositionMode = WEBSITE_EXPLORATION via page-composition-engine)
    blocks.push({
        kind: "hero",
        title: i.mainOffer || i.name,
        why: "promessa central do website",
        evidence: [{ field: "identity.mainOffer", value: i.mainOffer || "" }]
    });
    if (i.valueProposition) {
        blocks.push({
            kind: "benefits",
            title: i.valueProposition,
            why: "proposta de valor institucional",
            evidence: [{ field: "identity.valueProposition", value: i.valueProposition }]
        });
    }
    // Bloco de Descoberta (Serviços/Páginas)
    blocks.push({
        kind: "features",
        title: "Explore nossos serviços",
        why: "direcionamento para páginas internas",
        evidence: [{ field: "identity.projectType", value: "website" }],
        items: i.modules.length ? i.modules : ["Serviços", "Sobre nós", "Diferenciais", "Contato"]
    });
    if (i.differentiators?.length) {
        blocks.push({
            kind: "cards",
            title: "Por que a " + (i.name || "nossa marca") + "?",
            why: "autoridade e diferenciais",
            evidence: i.differentiators.map(d => ({ field: "identity.differentiators", value: d })),
            items: i.differentiators
        });
    }
    blocks.push({
        kind: "cta",
        title: "Conheça mais",
        why: "conversão de exploração",
        evidence: [{ field: "identity.goal", value: i.goal }]
    });
    return blocks;
}
export function orderLandingBlocks(i, blocks) {
    return blocks;
}
// Compatibilidade
export function authProps(i, slug, title) {
    return { title: title || "Acesso", subtitle: "Entre na sua conta" };
}
export function crudLayoutFor(entity, intent) {
    return { layout: "table", why: "padrão tabular" };
}
export function crudBlocks(layout, title, entity, intent) {
    return [
        { kind: "page-header", title, why: "cabeçalho da página", evidence: [], props: {} },
        { kind: "table", title: "Registros", why: "tabela de dados", evidence: [], props: {} }
    ];
}
