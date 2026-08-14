// ─── Matriz oficial de verbos ───────────────────────────────────────────
export const EXPERIENCE_VERBS = [
    "create",
    "update",
    "delete",
    "read",
    "approve",
    "reject",
    "publish",
    "export",
    "import",
    "manage",
    "finance",
    "admin",
    "configure",
    "custom",
];
/** Verbos adicionais concedidos pela autoridade do perfil (nunca inventa CRUD). */
const AUTHORITY_VERBS = {
    governance: ["manage", "finance", "admin", "configure", "export", "import", "publish", "reject"],
    management: ["manage", "finance", "export", "reject"],
    specialist: ["publish", "export"],
    operations: ["export"],
    self_service: [],
};
/** Verbos derivados diretamente dos CRUD declarados. */
const CRUD_DERIVED = {
    approve: ["approve", "reject"],
    delete: ["delete"],
};
/**
 * Capacidades reais do perfil em um módulo. Um perfil só recebe verbos de
 * autoridade quando possui, no módulo, alguma permissão de escrita —
 * autoridade não cria acesso onde a permissão não existe.
 */
export function deriveCapabilities(perms, authority) {
    const caps = new Set();
    for (const p of perms) {
        caps.add(p);
        for (const extra of CRUD_DERIVED[p] ?? [])
            caps.add(extra);
    }
    if (!caps.size)
        return caps;
    const writes = perms.some((p) => p === "create" || p === "update" || p === "delete" || p === "approve");
    if (writes)
        for (const v of AUTHORITY_VERBS[authority])
            caps.add(v);
    else if (authority === "governance" || authority === "management")
        caps.add("export");
    return caps;
}
export const hasAll = (caps, required) => required.every((v) => caps.has(v));
export const hasAny = (caps, required) => required.some((v) => caps.has(v));
export const QUICK_ACTION_CATEGORY_VERBS = {
    criar: ["create"],
    editar: ["update"],
    consultar: ["read"],
    aprovar: ["approve"],
    financeiro: ["finance"],
    exportar: ["export"],
    comunicacao: ["manage"],
    configuracao: ["configure"],
};
/** Quick actions canônicas de um módulo, uma por categoria autorizada. */
export function quickActionsForModule(moduleName, caps) {
    const candidates = [
        { label: `Novo registro em ${moduleName}`, category: "criar", requiredVerbs: ["create"] },
        { label: `Editar ${moduleName}`, category: "editar", requiredVerbs: ["update"] },
        { label: `Aprovar pendências de ${moduleName}`, category: "aprovar", requiredVerbs: ["approve"] },
        { label: `Consultar ${moduleName}`, category: "consultar", requiredVerbs: ["read"] },
        { label: `Conciliar valores de ${moduleName}`, category: "financeiro", requiredVerbs: ["finance"] },
        { label: `Exportar dados de ${moduleName}`, category: "exportar", requiredVerbs: ["export"] },
        { label: `Notificar envolvidos em ${moduleName}`, category: "comunicacao", requiredVerbs: ["manage"] },
        { label: `Configurar ${moduleName}`, category: "configuracao", requiredVerbs: ["configure"] },
    ];
    return candidates.filter((c) => hasAll(caps, c.requiredVerbs));
}
/** Classifica uma quick action herdada (business rules) e valida os verbos. */
export function classifyQuickAction(label) {
    const t = normalize(label);
    const pick = (category) => ({
        label,
        category,
        requiredVerbs: QUICK_ACTION_CATEGORY_VERBS[category],
    });
    if (/(nov[ao]|criar|cadastr|adicion|registrar|abrir|agendar|emitir)/.test(t))
        return pick("criar");
    if (/(aprov|autoriz|validar|homolog|liberar)/.test(t))
        return pick("aprovar");
    if (/(cobran|pagamento|financ|fatur|receb|reembols|conciliar)/.test(t))
        return pick("financeiro");
    if (/(exportar|baixar|download|relatorio|imprimir)/.test(t))
        return pick("exportar");
    if (/(notific|mensagem|enviar|comunic|whatsapp|email|lembrete)/.test(t))
        return pick("comunicacao");
    if (/(configur|ajustar|parametr|integrar|permiss)/.test(t))
        return pick("configuracao");
    if (/(editar|atualizar|alterar|reagendar|corrigir|encerrar|cancelar)/.test(t))
        return pick("editar");
    return pick("consultar");
}
const KPI_TIER_VERBS = {
    financeiro: ["finance"],
    gestao: ["manage"],
    operacao: ["create"],
    pessoal: ["read"],
};
/** Verbos explícitos declarados pelo Feature Engine na fonte do KPI (#v=...#x=...). */
function parseVerbTag(text) {
    const m = /#v=([a-z,]*)#x=([a-z,]*)/.exec(text);
    if (!m)
        return null;
    const split = (v) => v.split(",").filter(Boolean);
    return { required: split(m[1]), denied: split(m[2]) };
}
export function classifyKpi(text) {
    const t = normalize(text);
    const tag = parseVerbTag(text);
    let tier = "pessoal";
    if (/(receita|lucro|faturamento|caixa|ticket|mrr|arr|margem|inadimplen|custo|despesa|pagamento|cobranca)/.test(t))
        tier = "financeiro";
    else if (/(conversao|produtividade|taxa|meta|sla|churn|ocupacao|desempenho|ranking|volume total|media)/.test(t))
        tier = "gestao";
    else if (/(agendamento|check|atendimento|fila|pendente|hoje|confirmac|tarefa|ordem|solicitac)/.test(t))
        tier = "operacao";
    return { tier, requiredVerbs: tag?.required.length ? tag.required : KPI_TIER_VERBS[tier] };
}
export function kpiAllowed(text, caps) {
    const { requiredVerbs } = classifyKpi(text);
    const tag = parseVerbTag(text);
    if (tag?.denied.some((v) => caps.has(v)))
        return false;
    return hasAll(caps, requiredVerbs);
}
export const WIDGET_VERBS = {
    kpi: ["read"],
    trend: ["manage"],
    funnel: ["finance"],
    list: ["read"],
    approvals: ["approve"],
    finance: ["finance"],
};
export function widgetAllowed(kind, caps) {
    return hasAll(caps, WIDGET_VERBS[kind] ?? ["read"]);
}
// ─── Home interna por autoridade ────────────────────────────────────────
export const ROLE_HOME_BY_AUTHORITY = {
    governance: { slug: "gestao", title: "Gestão", intent: "Decidir com base em resultado, risco e conformidade." },
    management: { slug: "coordenacao", title: "Coordenação", intent: "Coordenar equipe, metas e execução do dia." },
    specialist: { slug: "operacao", title: "Operação", intent: "Executar o trabalho técnico e registrar entregas." },
    operations: { slug: "atendimento", title: "Atendimento", intent: "Receber, organizar e encaminhar demandas." },
    self_service: { slug: "minha-area", title: "Minha Área", intent: "Acompanhar meus dados, histórico e próximos passos." },
};
/** Rótulo de navegação orientado ao verbo dominante do perfil no módulo. */
export function navIntentLabel(moduleName, caps) {
    if (caps.has("configure"))
        return `Configurar ${moduleName}`;
    if (caps.has("finance"))
        return `Financeiro — ${moduleName}`;
    if (caps.has("approve"))
        return `Aprovações — ${moduleName}`;
    if (caps.has("manage"))
        return `Gerir ${moduleName}`;
    if (caps.has("create") || caps.has("update"))
        return `Registrar ${moduleName}`;
    return `Consultar ${moduleName}`;
}
export function dominantVerb(caps) {
    for (const v of ["admin", "configure", "finance", "approve", "manage", "create", "update", "read"]) {
        if (caps.has(v))
            return v;
    }
    return "read";
}
function normalize(s) {
    return (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}
