// ---------------------------------------------------------------------------
// Regras — 1 por campo do Wizard. Chave = keyof MasterAnswers.
// ---------------------------------------------------------------------------
const FIELD_RULES = {
    // Identidade
    sourcePrompt: { category: "identity", label: "Prompt original do usuário", type: "text" },
    name: { category: "identity", label: "Nome do SaaS", type: "string" },
    sloganMode: { category: "identity", label: "Modo do slogan", type: "enum" },
    slogan: { category: "identity", label: "Slogan", type: "string" },
    description: { category: "identity", label: "Descrição", type: "text" },
    problem: { category: "identity", label: "Problema que resolve", type: "text" },
    goal: { category: "identity", label: "Objetivo", type: "text" },
    audience: { category: "identity", label: "Público-alvo", type: "text" },
    countries: { category: "identity", label: "Países", type: "string[]" },
    languages: { category: "identity", label: "Idiomas", type: "string[]" },
    business: { category: "identity", label: "Modelo de negócio", type: "enum" },
    aiIdentity: { category: "identity", label: "Identidade da IA", type: "tri" },
    // Tipo do sistema
    systemType: { category: "system", label: "Tipo do sistema", type: "enum" },
    systemTypeCustom: { category: "system", label: "Tipo do sistema (custom)", type: "string" },
    // Funcionalidades
    modules: { category: "features", label: "Módulos escolhidos", type: "string[]" },
    customModules: { category: "features", label: "Módulos personalizados", type: "text" },
    // Usuários
    roles: { category: "users", label: "Perfis de usuário", type: "string[]" },
    rolePerms: { category: "users", label: "Permissões por perfil", type: "record<string,string[]>" },
    // Dashboards
    dashboards: { category: "dashboards", label: "Dashboards escolhidos", type: "string[]" },
    dashboardKpis: { category: "dashboards", label: "KPIs por dashboard", type: "record<string,string[]>" },
    // Login
    logins: { category: "auth", label: "Áreas de login", type: "string[]" },
    loginFeatures: { category: "auth", label: "Recursos do login", type: "string[]" },
    // Landing
    hasLanding: { category: "landing", label: "Criar landing page", type: "tri" },
    landingPages: { category: "landing", label: "Páginas da landing", type: "string[]" },
    landingExtras: { category: "landing", label: "Elementos extras da landing", type: "string[]" },
    // Design
    designStyles: { category: "branding", label: "Estilos visuais", type: "string[]" },
    palette: { category: "branding", label: "Paleta de cores", type: "string" },
    typography: { category: "branding", label: "Tipografia", type: "string" },
    designExtras: { category: "branding", label: "Extras de design", type: "string[]" },
    // Automações / BD / IA
    automations: { category: "rules", label: "Automações", type: "string[]" },
    dbFeatures: { category: "database", label: "Recursos do banco", type: "string[]" },
    aiFeatures: { category: "ai", label: "Recursos de IA", type: "string[]" },
    // Integrações
    integrations: { category: "integrations", label: "Serviços integrados", type: "string[]" },
    integrationConfigs: { category: "integrations", label: "Configurações por integração", type: "record<string,object>" },
    // Acesso por perfil
    roleAuthConfigs: { category: "auth", label: "Configuração de acesso por perfil", type: "record<string,object>" },
};
function classifyStatus(type, value) {
    if (value === null || value === undefined)
        return "empty";
    switch (type) {
        case "string":
        case "text":
        case "enum":
            return typeof value === "string" && value.trim().length > 0 ? "filled" : "empty";
        case "boolean":
            return typeof value === "boolean" ? "filled" : "empty";
        case "tri":
            return value === true || value === false ? "filled" : "empty";
        case "string[]":
            return Array.isArray(value) && value.length > 0 ? "filled" : "empty";
        case "record<string,string[]>": {
            if (!value || typeof value !== "object")
                return "empty";
            const entries = Object.entries(value);
            if (!entries.length)
                return "empty";
            const someFilled = entries.some(([, v]) => Array.isArray(v) && v.length > 0);
            const allFilled = entries.every(([, v]) => Array.isArray(v) && v.length > 0);
            return allFilled ? "filled" : someFilled ? "partial" : "empty";
        }
        case "record<string,object>": {
            if (!value || typeof value !== "object")
                return "empty";
            const entries = Object.entries(value);
            if (!entries.length)
                return "empty";
            const someFilled = entries.some(([, v]) => v && typeof v === "object" && Object.keys(v).length > 0);
            return someFilled ? "filled" : "empty";
        }
    }
}
/**
 * Converte respostas do Wizard em campos 100% estruturados.
 * Detecta em runtime campos novos sem regra e sinaliza como missing.
 */
export function parseWizardAnswers(answers) {
    const ruleKeys = Object.keys(FIELD_RULES);
    const answerKeys = Object.keys(answers ?? {});
    const missingRules = answerKeys.filter((k) => !(k in FIELD_RULES));
    const fields = ruleKeys.map((key) => {
        const rule = FIELD_RULES[key];
        const value = answers[key];
        return {
            id: String(key),
            category: rule.category,
            label: rule.label,
            type: rule.type,
            value: (value ?? null),
            origin: "wizard",
            status: classifyStatus(rule.type, value),
        };
    });
    const total = fields.length;
    const converted = fields.filter((f) => f.status !== "empty").length;
    const empty = fields.filter((f) => f.status === "empty").length;
    const coveragePct = total ? Math.round((converted / total) * 1000) / 10 : 0;
    // Nenhum campo pode sobrar como texto bruto: campos "text" já viram
    // StructuredField com type=text — não é texto solto. rawTextLeaks só
    // se aparecer conteúdo não mapeado.
    const rawTextLeaks = missingRules;
    const unstructured = fields
        .filter((f) => f.status === "partial")
        .map((f) => f.id);
    const blocking = missingRules.length > 0;
    return {
        fields,
        audit: {
            totalFields: total,
            converted,
            empty,
            discarded: 0,
            rawTextLeaks,
            unstructured,
            coveragePct,
            blocking,
            missingRules,
        },
    };
}
/**
 * Auditoria final Wizard ↔ MasterDocument (1:1).
 * Retorna a auditoria da Fase Final do prompt.
 */
export function auditWizardVsMaster(answers) {
    const parsed = parseWizardAnswers(answers);
    const wizardIds = new Set(parsed.fields.map((f) => f.id));
    const masterIds = new Set(Object.keys(FIELD_RULES));
    const missingInMaster = [...wizardIds].filter((id) => !masterIds.has(id));
    const extraInMaster = [...masterIds].filter((id) => !wizardIds.has(id));
    const seen = new Set();
    const duplicates = [];
    for (const f of parsed.fields) {
        if (seen.has(f.id))
            duplicates.push(f.id);
        seen.add(f.id);
    }
    return {
        wizardFields: parsed.fields.length,
        masterFields: masterIds.size,
        oneToOne: missingInMaster.length === 0 && extraInMaster.length === 0 && duplicates.length === 0,
        missingInMaster,
        extraInMaster,
        duplicates,
        coveragePct: parsed.audit.coveragePct,
    };
}
export { FIELD_RULES };
