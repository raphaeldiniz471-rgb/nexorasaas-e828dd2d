/**
 * NEXORA — CAMADA SEMÂNTICA DE KPIs (Feature Engine).
 *
 * KPIs NUNCA nascem apenas do nome do módulo. Cadeia obrigatória:
 *   Perfil → Autoridade → Responsabilidade → Objetivo → Permissões → Contexto de negócio
 *
 * Cada KPI declara: perfil recomendado, autoridade mínima, verbos necessários,
 * categoria, objetivo e prioridade. Widgets herdam essa mesma semântica.
 */
import { deriveCapabilities, } from "./role-capability-matrix.server";
import { classifyRole, } from "./role-module-authority.server";
/** Espelha os verbos exigidos por categoria (role-capability-matrix). */
const KPI_TIER_VERBS = {
    financeiro: ["finance"],
    gestao: ["manage"],
    operacao: ["create"],
    pessoal: ["read"],
};
/** Bandas de autoridade — cada perfil enxerga apenas a sua faixa semântica. */
const BAND = {
    governance: { required: ["finance"], denied: [] },
    management: { required: ["manage"], denied: ["finance"] },
    specialist: { required: ["update", "publish"], denied: ["manage", "finance", "create"] },
    operations: { required: ["create"], denied: ["manage", "finance", "publish"] },
    self_service: { required: ["read"], denied: ["create", "update", "manage", "finance"] },
};
/** Tag lida por classifyKpi/kpiAllowed para filtrar por verbos reais. */
export function kpiVerbTag(required, denied) {
    return `#v=${required.join(",")}#x=${denied.join(",")}`;
}
const norm = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const slugify = (s) => norm(s).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
export function detectModuleDomain(moduleName) {
    const t = norm(moduleName);
    if (/(agenda|consulta|sessao|reserva|horario|marcac|aula|atendimento)/.test(t))
        return "agenda";
    if (/(paciente|cliente|aluno|membro|usuario|lead|contato|equipe|colaborador|profissional)/.test(t))
        return "pessoas";
    if (/(financ|pagamento|cobranca|fatura|receita|mensalidade|contrato|assinatura)/.test(t))
        return "financeiro";
    if (/(estoque|produto|insumo|material|inventario)/.test(t))
        return "estoque";
    if (/(venda|pedido|orcamento|proposta|funil|pipeline|negocia)/.test(t))
        return "vendas";
    if (/(curso|aula|conteudo|documento|prontuario|relatorio|biblioteca)/.test(t))
        return "conteudo";
    if (/(chamado|ticket|suporte|solicitac|ocorrencia|mensagem)/.test(t))
        return "suporte";
    return "operacao";
}
/** Catálogo semântico: categoria × domínio → KPIs de negócio reais. */
const CATALOG = {
    financeiro: {
        agenda: ["Receita por agendamento", "Ticket médio por atendimento", "Perda de receita por cancelamento"],
        pessoas: ["Receita por cliente ativo", "Inadimplência da carteira", "Custo de aquisição por cadastro"],
        financeiro: ["Faturamento do período", "Margem operacional", "Inadimplência em aberto"],
        estoque: ["Custo de estoque parado", "Margem por produto", "Perda financeira por ruptura"],
        vendas: ["Receita fechada no período", "Ticket médio de venda", "Previsão de faturamento do funil"],
        conteudo: ["Receita por conteúdo publicado", "Custo de produção por material", "Retorno financeiro por campanha"],
        suporte: ["Custo médio por chamado", "Receita em risco por insatisfação", "Cobrança de serviços extras"],
        operacao: ["Receita gerada pela operação", "Custo operacional do período", "Margem por processo"],
    },
    gestao: {
        agenda: ["Taxa de ocupação da agenda", "Produtividade da equipe", "Taxa de comparecimento"],
        pessoas: ["Taxa de retenção", "Churn do período", "Ranking de desempenho da equipe"],
        financeiro: ["Meta financeira atingida", "Taxa de conversão de cobrança", "Desempenho por centro de custo"],
        estoque: ["Taxa de giro de estoque", "Acuracidade do inventário", "Desempenho por fornecedor"],
        vendas: ["Taxa de conversão do funil", "Meta comercial atingida", "Produtividade por vendedor"],
        conteudo: ["Taxa de engajamento", "Meta de publicação atingida", "Desempenho por material"],
        suporte: ["SLA de resolução", "Taxa de reabertura", "Produtividade do time de suporte"],
        operacao: ["Taxa de conclusão do processo", "Produtividade média", "Meta operacional atingida"],
    },
    operacao: {
        agenda: ["Agendamentos de hoje", "Confirmações pendentes", "Cancelamentos do dia"],
        pessoas: ["Cadastros pendentes de validação", "Atendimentos em fila", "Novos registros hoje"],
        financeiro: ["Pagamentos pendentes hoje", "Cobranças a confirmar", "Recebimentos do dia"],
        estoque: ["Itens a repor hoje", "Movimentações pendentes", "Conferências em aberto"],
        vendas: ["Propostas a enviar hoje", "Follow-ups pendentes", "Pedidos aguardando confirmação"],
        conteudo: ["Publicações agendadas hoje", "Revisões pendentes", "Materiais aguardando aprovação"],
        suporte: ["Chamados abertos hoje", "Solicitações pendentes", "Fila de atendimento"],
        operacao: ["Tarefas de hoje", "Pendências em aberto", "Ordens aguardando execução"],
    },
    pessoal: {
        agenda: ["Meu próximo compromisso", "Meu histórico de atendimentos", "Minha evolução"],
        pessoas: ["Meu cadastro", "Meu histórico", "Minha evolução"],
        financeiro: ["Minha próxima cobrança", "Meu histórico de pagamentos", "Meus comprovantes"],
        estoque: ["Meus itens retirados", "Meu histórico de solicitações", "Minhas devoluções"],
        vendas: ["Minha última proposta", "Meu histórico de pedidos", "Meu andamento"],
        conteudo: ["Meu próximo conteúdo", "Meu histórico de acessos", "Minha evolução de estudos"],
        suporte: ["Meu chamado em aberto", "Meu histórico de solicitações", "Meu último retorno"],
        operacao: ["Minha próxima etapa", "Meu histórico", "Minha evolução"],
    },
};
const TIER_PRIORITY = {
    financeiro: 1,
    gestao: 2,
    operacao: 3,
    pessoal: 4,
};
/** Categorias de KPI compatíveis com os verbos reais do perfil. */
function tiersForCaps(caps) {
    const out = [];
    for (const tier of ["financeiro", "gestao", "operacao", "pessoal"]) {
        if (KPI_TIER_VERBS[tier].every((v) => caps.has(v)))
            out.push(tier);
    }
    return out;
}
/** Catálogo exclusivo de perfis especialistas (executam o trabalho técnico). */
const SPECIALIST_CATALOG = {
    agenda: ["Atendimentos do meu dia", "Consultas concluídas", "Tempo médio por atendimento"],
    pessoas: ["Pessoas sob minha responsabilidade", "Registros técnicos concluídos", "Tempo médio por registro"],
    financeiro: ["Lançamentos que registrei", "Pendências técnicas de cobrança", "Tempo médio de fechamento"],
    estoque: ["Itens que utilizei", "Baixas registradas", "Tempo médio de reposição"],
    vendas: ["Negociações que conduzo", "Propostas concluídas", "Tempo médio de fechamento"],
    conteudo: ["Materiais que produzo", "Conteúdos concluídos", "Tempo médio de produção"],
    suporte: ["Chamados sob minha responsabilidade", "Chamados resolvidos por mim", "Tempo médio de resolução"],
    operacao: ["Execuções sob minha responsabilidade", "Etapas concluídas", "Tempo médio de execução"],
};
/** Categorias-alvo por autoridade — evita que perfis distintos herdem o mesmo conjunto. */
const TIERS_BY_AUTHORITY = {
    governance: ["financeiro", "gestao"],
    management: ["gestao", "operacao"],
    specialist: ["operacao"],
    operations: ["operacao"],
    self_service: ["pessoal"],
};
const AUTHORITY_BY_TIER = {
    financeiro: "governance",
    gestao: "management",
    operacao: "operations",
    pessoal: "self_service",
};
/**
 * KPIs semânticos do módulo, derivados de CADA perfil com acesso real.
 * `permissions` = mapa oficial (Role Module Authority) já filtrado do módulo.
 */
export function buildSemanticKpis(moduleName, permissions) {
    const domain = detectModuleDomain(moduleName);
    const out = [];
    const seen = new Set();
    for (const [role, perms] of Object.entries(permissions)) {
        if (!perms?.length)
            continue;
        const authority = classifyRole(role).authority;
        const caps = deriveCapabilities(perms, authority);
        const allowed = tiersForCaps(caps);
        if (!allowed.length)
            continue;
        const target = TIERS_BY_AUTHORITY[authority].filter((t) => allowed.includes(t));
        const chosen = target.length ? target : [allowed[0]];
        for (const tier of chosen) {
            const source = authority === "specialist" ? SPECIALIST_CATALOG[domain] : CATALOG[tier][domain];
            for (const label of source) {
                const id = `${slugify(moduleName)}.${slugify(label)}`;
                if (seen.has(`${role}|${id}`))
                    continue;
                seen.add(`${role}|${id}`);
                out.push({
                    id,
                    label: `${label} · ${moduleName}`,
                    category: tier,
                    objective: objectiveFor(tier, moduleName, role),
                    priority: TIER_PRIORITY[tier],
                    recommendedRole: role,
                    minAuthority: AUTHORITY_BY_TIER[tier],
                    requiredVerbs: BAND[authority].required,
                    deniedVerbs: BAND[authority].denied,
                    module: moduleName,
                });
            }
        }
    }
    return out;
}
function objectiveFor(tier, moduleName, role) {
    switch (tier) {
        case "financeiro":
            return `Dar a ${role} visibilidade do resultado financeiro gerado por ${moduleName}.`;
        case "gestao":
            return `Permitir a ${role} avaliar desempenho, metas e produtividade em ${moduleName}.`;
        case "operacao":
            return `Orientar a execução diária de ${role} em ${moduleName}.`;
        default:
            return `Mostrar a ${role} apenas os próprios dados e o próximo passo em ${moduleName}.`;
    }
}
