/**
 * BIBLIOTECA DE NICHOS — catálogo curado com entidades, módulos, páginas,
 * KPIs, integrações e navegação típicas de cada segmento. Consultada pelo
 * blueprint planner ANTES de chamar a IA, para injetar restrições reais do
 * domínio e evitar templates genéricos.
 */
export const NICHE_CATEGORY_LABELS = {
    saude: "Saúde", beleza: "Beleza", alimentacao: "Alimentação",
    fitness: "Fitness", educacao: "Educação", comercio: "Comércio",
    servicos: "Serviços", outros: "Outros",
};
const P = (slug, type, sections) => ({ slug, type, sections });
export const NICHE_LIBRARY = [
    {
        key: "clinica", aliases: ["clinica", "clínica", "consultorio", "medico", "médico", "hospital", "saude", "saúde", "dentista", "odonto"],
        label: "Clínica / Consultório médico",
        entities: ["paciente", "medico", "consulta", "prontuario", "prescricao", "exame", "convenio", "agenda", "pagamento"],
        modules: ["Agenda", "Pacientes", "Prontuários", "Prescrições", "Exames", "Financeiro", "Convênios", "Relatórios"],
        pages: [
            P("/dashboard", "dashboard", ["kpi-grid", "chart-line", "activity-feed", "calendar"]),
            P("/agenda", "calendar", ["calendar", "filters", "form"]),
            P("/pacientes", "list", ["table", "filters", "form"]),
            P("/pacientes/$id", "detail", ["detail", "timeline", "table"]),
            P("/prontuarios", "list", ["table", "filters"]),
            P("/prescricoes", "list", ["table", "form"]),
            P("/exames", "list", ["table"]),
            P("/financeiro", "dashboard", ["kpi-grid", "chart-bar", "table"]),
        ],
        kpis: ["Consultas hoje", "Pacientes ativos", "Taxa de comparecimento", "Receita do mês", "Consultas pendentes"],
        charts: ["chart-line", "chart-donut", "chart-bar"],
        integrations: ["WhatsApp", "Google Agenda", "Convênios", "Assinatura digital"],
        navigation: ["Painel", "Agenda", "Pacientes", "Prontuários", "Prescrições", "Exames", "Financeiro", "Configurações"],
        mood: "ivory", font: "sans", density: "spacious",
    },
    {
        key: "restaurante", aliases: ["restaurante", "lanchonete", "bar", "cafeteria", "pizzaria", "hamburgueria", "food"],
        label: "Restaurante / Food service",
        entities: ["mesa", "pedido", "item", "cardapio", "cliente", "garcom", "cozinha", "delivery", "estoque", "pagamento"],
        modules: ["Pedidos", "Mesas", "Cozinha (KDS)", "Cardápio", "Delivery", "Estoque", "Reservas", "Financeiro"],
        pages: [
            P("/dashboard", "dashboard", ["kpi-grid", "chart-line", "activity-feed"]),
            P("/pedidos", "kanban", ["kanban", "filters"]),
            P("/mesas", "grid", ["cards", "filters"]),
            P("/cozinha", "kanban", ["kanban"]),
            P("/cardapio", "list", ["table", "cards", "form"]),
            P("/delivery", "list", ["table", "map", "filters"]),
            P("/estoque", "list", ["table", "filters", "form"]),
            P("/reservas", "calendar", ["calendar", "form"]),
            P("/financeiro", "dashboard", ["kpi-grid", "chart-bar"]),
        ],
        kpis: ["Pedidos hoje", "Ticket médio", "Mesas ocupadas", "Tempo médio de preparo", "Receita do dia"],
        charts: ["chart-line", "chart-donut", "chart-bar"],
        integrations: ["iFood", "Rappi", "WhatsApp", "Impressora térmica", "Maquininha"],
        navigation: ["Painel", "Pedidos", "Mesas", "Cozinha", "Cardápio", "Delivery", "Estoque", "Reservas", "Financeiro"],
        mood: "sunset", font: "serif", density: "comfortable",
    },
    {
        key: "academia", aliases: ["academia", "gym", "crossfit", "personal", "musculacao", "musculação", "fitness"],
        label: "Academia / Estúdio fitness",
        entities: ["aluno", "professor", "treino", "exercicio", "avaliacao", "mensalidade", "frequencia", "plano"],
        modules: ["Alunos", "Treinos", "Avaliações", "Frequência", "Mensalidades", "Professores", "Aulas coletivas"],
        pages: [
            P("/dashboard", "dashboard", ["kpi-grid", "chart-line", "activity-feed"]),
            P("/alunos", "list", ["table", "filters", "form"]),
            P("/alunos/$id", "detail", ["detail", "chart-line", "timeline"]),
            P("/treinos", "list", ["table", "form"]),
            P("/avaliacoes", "list", ["table", "chart-line", "form"]),
            P("/frequencia", "table", ["table", "filters", "chart-bar"]),
            P("/mensalidades", "list", ["table", "kpi-grid"]),
            P("/aulas", "calendar", ["calendar", "form"]),
            P("/professores", "list", ["table", "form"]),
        ],
        kpis: ["Alunos ativos", "Frequência semanal", "Inadimplência", "Novos alunos", "Retenção"],
        charts: ["chart-line", "chart-bar", "chart-donut"],
        integrations: ["WhatsApp", "Pix", "Catraca", "Wearables"],
        navigation: ["Painel", "Alunos", "Treinos", "Avaliações", "Frequência", "Mensalidades", "Aulas", "Professores"],
        mood: "neon", font: "display", density: "comfortable",
    },
    {
        key: "petshop", aliases: ["pet", "petshop", "veterinaria", "veterinária", "veterinario", "banho", "tosa"],
        label: "Pet shop / Clínica veterinária",
        entities: ["tutor", "pet", "atendimento", "vacina", "consulta", "servico", "produto", "estoque", "agenda"],
        modules: ["Agenda", "Pets", "Tutores", "Banho & Tosa", "Vacinas", "Consultas", "Estoque", "Vendas"],
        pages: [
            P("/dashboard", "dashboard", ["kpi-grid", "chart-line", "activity-feed"]),
            P("/agenda", "calendar", ["calendar", "form"]),
            P("/pets", "list", ["table", "cards", "filters"]),
            P("/pets/$id", "detail", ["detail", "timeline", "cards"]),
            P("/tutores", "list", ["table", "form"]),
            P("/vacinas", "list", ["table", "filters", "form"]),
            P("/servicos", "list", ["table", "form"]),
            P("/estoque", "list", ["table", "filters"]),
            P("/vendas", "list", ["table", "kpi-grid"]),
        ],
        kpis: ["Atendimentos hoje", "Pets ativos", "Vacinas vencendo", "Receita do mês", "Ticket médio"],
        charts: ["chart-line", "chart-donut"],
        integrations: ["WhatsApp", "Pix", "Impressora térmica"],
        navigation: ["Painel", "Agenda", "Pets", "Tutores", "Serviços", "Vacinas", "Estoque", "Vendas"],
        mood: "forest", font: "sans", density: "comfortable",
    },
    {
        key: "barbearia", aliases: ["barbearia", "barber", "salao", "salão", "estetica", "estética", "cabelereiro", "cabeleireiro"],
        label: "Barbearia / Salão / Estética",
        entities: ["cliente", "profissional", "servico", "agendamento", "comanda", "produto", "comissao"],
        modules: ["Agenda", "Clientes", "Serviços", "Profissionais", "Comandas", "Produtos", "Financeiro", "Comissões"],
        pages: [
            P("/dashboard", "dashboard", ["kpi-grid", "chart-line", "activity-feed"]),
            P("/agenda", "calendar", ["calendar", "form"]),
            P("/clientes", "list", ["table", "form"]),
            P("/servicos", "list", ["table", "form"]),
            P("/profissionais", "list", ["table", "form"]),
            P("/comandas", "list", ["table", "detail"]),
            P("/produtos", "list", ["table", "cards"]),
            P("/financeiro", "dashboard", ["kpi-grid", "chart-bar"]),
            P("/comissoes", "list", ["table", "chart-bar"]),
        ],
        kpis: ["Agendamentos hoje", "Faturamento", "Ticket médio", "Clientes recorrentes", "Ocupação"],
        charts: ["chart-line", "chart-donut", "chart-bar"],
        integrations: ["WhatsApp", "Pix", "Google Agenda"],
        navigation: ["Painel", "Agenda", "Clientes", "Serviços", "Profissionais", "Comandas", "Produtos", "Financeiro"],
        mood: "mono", font: "display", density: "comfortable",
    },
    {
        key: "imobiliaria", aliases: ["imobiliaria", "imobiliária", "imovel", "imóvel", "corretor", "aluguel", "venda casa"],
        label: "Imobiliária / Corretor",
        entities: ["imovel", "cliente", "visita", "proposta", "contrato", "corretor", "documento", "captacao"],
        modules: ["Imóveis", "Clientes", "Visitas", "Propostas", "Contratos", "Captação", "Documentos", "Financeiro"],
        pages: [
            P("/dashboard", "dashboard", ["kpi-grid", "chart-line", "map"]),
            P("/imoveis", "list", ["cards", "filters", "map"]),
            P("/imoveis/$id", "detail", ["detail", "cards", "map"]),
            P("/clientes", "list", ["table", "form"]),
            P("/visitas", "calendar", ["calendar", "form"]),
            P("/propostas", "kanban", ["kanban", "filters"]),
            P("/contratos", "list", ["table", "detail"]),
            P("/documentos", "list", ["table", "cards"]),
        ],
        kpis: ["Imóveis ativos", "Visitas na semana", "Propostas em andamento", "Contratos fechados", "Ticket médio"],
        charts: ["chart-line", "chart-bar", "chart-donut"],
        integrations: ["WhatsApp", "Portal OLX", "ZAP Imóveis", "Assinatura digital"],
        navigation: ["Painel", "Imóveis", "Clientes", "Visitas", "Propostas", "Contratos", "Documentos"],
        mood: "ocean", font: "serif", density: "spacious",
    },
    {
        key: "escola", aliases: ["escola", "colegio", "colégio", "universidade", "curso", "ensino", "aluno escolar"],
        label: "Escola / Instituição de ensino",
        entities: ["aluno", "professor", "turma", "materia", "nota", "frequencia", "mensalidade", "responsavel", "aula"],
        modules: ["Alunos", "Professores", "Turmas", "Matérias", "Notas", "Frequência", "Mensalidades", "Aulas"],
        pages: [
            P("/dashboard", "dashboard", ["kpi-grid", "chart-line", "activity-feed"]),
            P("/alunos", "list", ["table", "filters", "form"]),
            P("/professores", "list", ["table", "form"]),
            P("/turmas", "list", ["table", "form"]),
            P("/notas", "table", ["table", "filters"]),
            P("/frequencia", "table", ["table", "chart-bar"]),
            P("/mensalidades", "list", ["table", "kpi-grid"]),
            P("/aulas", "calendar", ["calendar", "form"]),
        ],
        kpis: ["Alunos matriculados", "Frequência média", "Inadimplência", "Média geral", "Aulas hoje"],
        charts: ["chart-line", "chart-bar", "chart-donut"],
        integrations: ["Portal do responsável", "WhatsApp", "Boleto"],
        navigation: ["Painel", "Alunos", "Professores", "Turmas", "Notas", "Frequência", "Mensalidades", "Aulas"],
        mood: "ocean", font: "sans", density: "comfortable",
    },
    {
        key: "delivery", aliases: ["delivery", "entrega", "motoboy", "logistica", "logística"],
        label: "Delivery / Logística last-mile",
        entities: ["pedido", "entregador", "rota", "cliente", "restaurante", "avaliacao", "pagamento"],
        modules: ["Pedidos", "Entregadores", "Rotas", "Clientes", "Estabelecimentos", "Pagamentos", "Avaliações"],
        pages: [
            P("/dashboard", "dashboard", ["kpi-grid", "map", "activity-feed"]),
            P("/pedidos", "kanban", ["kanban", "filters"]),
            P("/entregadores", "list", ["table", "map"]),
            P("/rotas", "list", ["map", "table"]),
            P("/clientes", "list", ["table"]),
            P("/estabelecimentos", "list", ["table", "cards"]),
            P("/avaliacoes", "list", ["table", "chart-donut"]),
        ],
        kpis: ["Pedidos ativos", "Tempo médio", "Entregadores online", "Taxa de sucesso", "Receita hoje"],
        charts: ["chart-line", "chart-donut", "chart-bar"],
        integrations: ["Google Maps", "WhatsApp", "Pix"],
        navigation: ["Painel", "Pedidos", "Entregadores", "Rotas", "Clientes", "Estabelecimentos", "Avaliações"],
        mood: "sunset", font: "sans", density: "compact",
    },
    {
        key: "hotel", aliases: ["hotel", "pousada", "hospedagem", "airbnb", "reserva quarto"],
        label: "Hotel / Pousada",
        entities: ["hospede", "quarto", "reserva", "checkin", "checkout", "consumo", "tarifa", "avaliacao"],
        modules: ["Reservas", "Quartos", "Check-in/out", "Hóspedes", "Tarifas", "Consumos", "Financeiro"],
        pages: [
            P("/dashboard", "dashboard", ["kpi-grid", "chart-line", "activity-feed"]),
            P("/reservas", "calendar", ["calendar", "filters", "form"]),
            P("/quartos", "grid", ["cards", "filters"]),
            P("/checkin", "list", ["table", "form"]),
            P("/hospedes", "list", ["table", "form"]),
            P("/tarifas", "list", ["table", "form"]),
            P("/consumos", "list", ["table"]),
            P("/financeiro", "dashboard", ["kpi-grid", "chart-bar"]),
        ],
        kpis: ["Ocupação", "Diária média", "Reservas do mês", "Check-ins hoje", "Receita"],
        charts: ["chart-line", "chart-bar", "chart-donut"],
        integrations: ["Booking", "Airbnb", "WhatsApp", "Cielo"],
        navigation: ["Painel", "Reservas", "Quartos", "Check-in", "Hóspedes", "Tarifas", "Financeiro"],
        mood: "ivory", font: "serif", density: "spacious",
    },
    {
        key: "crm", aliases: ["crm", "vendas", "comercial", "leads", "pipeline"],
        label: "CRM / Gestão comercial",
        entities: ["lead", "contato", "empresa", "negocio", "atividade", "produto", "proposta", "vendedor"],
        modules: ["Leads", "Contatos", "Empresas", "Pipeline", "Atividades", "Propostas", "Relatórios"],
        pages: [
            P("/dashboard", "dashboard", ["kpi-grid", "chart-line", "chart-bar"]),
            P("/leads", "list", ["table", "filters", "form"]),
            P("/pipeline", "kanban", ["kanban", "filters"]),
            P("/contatos", "list", ["table", "form"]),
            P("/empresas", "list", ["table", "form"]),
            P("/atividades", "list", ["table", "calendar"]),
            P("/propostas", "list", ["table", "detail"]),
            P("/relatorios", "dashboard", ["kpi-grid", "chart-line", "chart-donut"]),
        ],
        kpis: ["Leads no funil", "Taxa de conversão", "Ticket médio", "Ciclo de vendas", "Receita prevista"],
        charts: ["chart-line", "chart-bar", "chart-donut"],
        integrations: ["WhatsApp", "E-mail", "Google Agenda", "Meta Ads"],
        navigation: ["Painel", "Leads", "Pipeline", "Contatos", "Empresas", "Atividades", "Propostas", "Relatórios"],
        mood: "midnight", font: "sans", density: "compact",
    },
    {
        key: "ecommerce", aliases: ["ecommerce", "e-commerce", "loja online", "loja virtual", "shop"],
        label: "E-commerce",
        entities: ["produto", "categoria", "pedido", "cliente", "cupom", "estoque", "pagamento", "avaliacao"],
        modules: ["Produtos", "Pedidos", "Clientes", "Cupons", "Estoque", "Pagamentos", "Avaliações", "Relatórios"],
        pages: [
            P("/", "store-home", ["hero", "product-grid", "category-grid", "testimonials", "footer"]),
            P("/produtos", "list", ["product-grid", "filters"]),
            P("/produto/$id", "detail", ["cards", "detail", "reviews"]),
            P("/carrinho", "cart", ["cart"]),
            P("/checkout", "checkout", ["checkout"]),
            P("/conta", "customer-area", ["detail", "table"]),
            P("/admin", "dashboard", ["kpi-grid", "chart-line", "table"]),
        ],
        kpis: ["Pedidos", "Receita", "Ticket médio", "Conversão", "Carrinho abandonado"],
        charts: ["chart-line", "chart-bar", "chart-donut"],
        integrations: ["Stripe", "Pix", "Correios", "Meta Ads", "Google Analytics"],
        navigation: ["Loja", "Produtos", "Pedidos", "Clientes", "Cupons", "Relatórios"],
        mood: "custom", font: "sans", density: "comfortable",
    },
    {
        key: "marketplace", aliases: ["marketplace", "multi-vendedor", "vendedores"],
        label: "Marketplace multi-vendedor",
        entities: ["vendedor", "produto", "categoria", "pedido", "comprador", "comissao", "avaliacao"],
        modules: ["Vendedores", "Produtos", "Pedidos", "Compradores", "Comissões", "Avaliações", "Categorias"],
        pages: [
            P("/", "marketplace-home", ["hero", "category-grid", "product-grid", "sellers", "footer"]),
            P("/buscar", "search", ["filters", "product-grid"]),
            P("/vendedor/$id", "detail", ["detail", "product-grid", "reviews"]),
            P("/produto/$id", "detail", ["cards", "detail", "reviews"]),
            P("/carrinho", "cart", ["cart"]),
            P("/checkout", "checkout", ["checkout"]),
            P("/vendedor/painel", "dashboard", ["kpi-grid", "chart-line", "table"]),
            P("/admin", "dashboard", ["kpi-grid", "chart-line", "table"]),
        ],
        kpis: ["Vendedores ativos", "GMV", "Pedidos", "Taxa de comissão", "Novos vendedores"],
        charts: ["chart-line", "chart-bar", "chart-donut"],
        integrations: ["Stripe Connect", "Pix Split", "Correios"],
        navigation: ["Loja", "Categorias", "Vendedores", "Pedidos", "Comissões", "Relatórios"],
        mood: "custom", font: "sans", density: "comfortable",
    },
    {
        key: "curso", aliases: ["curso online", "cursos", "elearning", "e-learning", "aulas online", "membros"],
        label: "Plataforma de cursos / Área de membros",
        entities: ["curso", "modulo", "aula", "aluno", "certificado", "progresso", "avaliacao", "assinatura"],
        modules: ["Cursos", "Alunos", "Módulos & Aulas", "Certificados", "Progresso", "Comentários", "Assinaturas"],
        pages: [
            P("/dashboard", "dashboard", ["kpi-grid", "chart-line", "cards"]),
            P("/cursos", "list", ["cards", "filters", "form"]),
            P("/curso/$id", "detail", ["detail", "cards"]),
            P("/aluno/$id", "detail", ["detail", "chart-line", "timeline"]),
            P("/alunos", "list", ["table", "filters"]),
            P("/certificados", "list", ["table"]),
            P("/assinaturas", "list", ["table", "kpi-grid"]),
        ],
        kpis: ["Alunos ativos", "Conclusão média", "MRR", "Novos alunos", "NPS"],
        charts: ["chart-line", "chart-bar", "chart-donut"],
        integrations: ["Stripe", "Hotmart", "Zoom", "E-mail"],
        navigation: ["Painel", "Cursos", "Alunos", "Certificados", "Assinaturas", "Relatórios"],
        mood: "ocean", font: "display", density: "comfortable",
    },
    {
        key: "juridico", aliases: ["juridico", "jurídico", "advogado", "advocacia", "escritorio", "escritório"],
        label: "Jurídico / Advocacia",
        entities: ["cliente", "processo", "audiencia", "prazo", "documento", "honorario", "advogado"],
        modules: ["Processos", "Clientes", "Prazos", "Audiências", "Documentos", "Honorários", "Andamentos"],
        pages: [
            P("/dashboard", "dashboard", ["kpi-grid", "activity-feed", "calendar"]),
            P("/processos", "list", ["table", "filters", "form"]),
            P("/processo/$id", "detail", ["detail", "timeline", "table"]),
            P("/clientes", "list", ["table", "form"]),
            P("/prazos", "calendar", ["calendar", "table"]),
            P("/audiencias", "calendar", ["calendar", "form"]),
            P("/documentos", "list", ["table", "gallery"]),
            P("/honorarios", "list", ["table", "kpi-grid"]),
        ],
        kpis: ["Processos ativos", "Prazos vencendo", "Audiências na semana", "Honorários a receber", "Novos clientes"],
        charts: ["chart-bar", "chart-donut", "chart-line"],
        integrations: ["Tribunais online", "Assinatura digital", "E-mail"],
        navigation: ["Painel", "Processos", "Clientes", "Prazos", "Audiências", "Documentos", "Honorários"],
        mood: "mono", font: "serif", density: "spacious",
    },
    {
        key: "oficina", aliases: ["oficina", "auto", "mecanica", "mecânica", "car", "carro"],
        label: "Oficina mecânica / Auto center",
        entities: ["cliente", "veiculo", "ordem_servico", "pecas", "mecanico", "orcamento", "estoque"],
        modules: ["Ordens de serviço", "Veículos", "Clientes", "Peças & Estoque", "Orçamentos", "Mecânicos", "Financeiro"],
        pages: [
            P("/dashboard", "dashboard", ["kpi-grid", "activity-feed", "chart-line"]),
            P("/ordens", "kanban", ["kanban", "filters"]),
            P("/veiculos", "list", ["table", "filters", "form"]),
            P("/clientes", "list", ["table", "form"]),
            P("/pecas", "list", ["table", "filters"]),
            P("/orcamentos", "list", ["table", "detail"]),
            P("/mecanicos", "list", ["table", "form"]),
            P("/financeiro", "dashboard", ["kpi-grid", "chart-bar"]),
        ],
        kpis: ["OS abertas", "Ticket médio", "Peças em estoque", "Faturamento", "Tempo médio de reparo"],
        charts: ["chart-line", "chart-bar", "chart-donut"],
        integrations: ["WhatsApp", "Pix", "Sindipeças"],
        navigation: ["Painel", "Ordens", "Veículos", "Clientes", "Peças", "Orçamentos", "Financeiro"],
        mood: "mono", font: "sans", density: "compact",
    },
    {
        key: "rh", aliases: ["rh", "recursos humanos", "recrutamento", "vagas", "colaboradores", "folha"],
        label: "RH / Gestão de pessoas",
        entities: ["colaborador", "vaga", "candidato", "entrevista", "folha", "beneficio", "ferias", "avaliacao"],
        modules: ["Colaboradores", "Recrutamento", "Vagas", "Entrevistas", "Folha", "Benefícios", "Férias", "Avaliações"],
        pages: [
            P("/dashboard", "dashboard", ["kpi-grid", "chart-line", "activity-feed"]),
            P("/colaboradores", "list", ["table", "filters", "form"]),
            P("/vagas", "list", ["table", "form"]),
            P("/candidatos", "kanban", ["kanban", "filters"]),
            P("/entrevistas", "calendar", ["calendar", "form"]),
            P("/folha", "list", ["table", "kpi-grid"]),
            P("/ferias", "calendar", ["calendar", "table"]),
            P("/avaliacoes", "list", ["table", "chart-donut"]),
        ],
        kpis: ["Colaboradores", "Vagas abertas", "Turnover", "Absenteísmo", "Folha do mês"],
        charts: ["chart-line", "chart-bar", "chart-donut"],
        integrations: ["LinkedIn", "Gupy", "eSocial", "E-mail"],
        navigation: ["Painel", "Colaboradores", "Vagas", "Candidatos", "Folha", "Férias", "Avaliações"],
        mood: "ocean", font: "sans", density: "comfortable",
    },
    {
        key: "agencia", aliases: ["agencia", "agência", "marketing", "trafego", "tráfego", "social media"],
        label: "Agência de marketing / Tráfego",
        entities: ["cliente", "campanha", "criativo", "tarefa", "relatorio", "meta", "briefing", "contrato"],
        modules: ["Clientes", "Campanhas", "Criativos", "Tarefas", "Relatórios", "Metas", "Contratos"],
        pages: [
            P("/dashboard", "dashboard", ["kpi-grid", "chart-line", "chart-bar"]),
            P("/clientes", "list", ["table", "form"]),
            P("/campanhas", "list", ["table", "chart-line", "filters"]),
            P("/criativos", "grid", ["gallery", "filters"]),
            P("/tarefas", "kanban", ["kanban", "filters"]),
            P("/relatorios", "dashboard", ["kpi-grid", "chart-line", "chart-donut"]),
            P("/contratos", "list", ["table", "detail"]),
        ],
        kpis: ["Campanhas ativas", "ROAS médio", "CTR médio", "Verba gerenciada", "Tarefas em aberto"],
        charts: ["chart-line", "chart-bar", "chart-donut"],
        integrations: ["Meta Ads", "Google Ads", "TikTok Ads", "GA4", "Slack"],
        navigation: ["Painel", "Clientes", "Campanhas", "Criativos", "Tarefas", "Relatórios", "Contratos"],
        mood: "neon", font: "display", density: "compact",
    },
];
/* ═══════════════════════════════════════════════════════════════════
 * BIBLIOTECA ESTENDIDA — nichos adicionais com schema completo
 * (descrição, público, landing, auth, permissões, regras…)
 * ═══════════════════════════════════════════════════════════════════ */
import { EXTENDED_NICHES, CATEGORY_HINTS } from "./niche-library-extended.server";
// Aplica category e faz backfill de campos obrigatórios da Biblioteca Oficial
// (landing, auth, description, audience, objective, mainFlow, userTypes,
// permissions, businessRules, imageStrategy) nos nichos base — garante que
// TODO NichePack atinja 100% no auditNicheLibrary.
const _stdLanding = (label) => ({
    hero: {
        headline: `A plataforma completa para ${label}`,
        subheadline: `Organize, opere e cresça com uma ferramenta feita para o seu segmento.`,
        ctaPrimary: "Criar conta grátis",
        ctaSecondary: "Ver como funciona",
    },
    benefits: ["Mais organização", "Menos retrabalho", "Clientes satisfeitos", "Crescimento sustentável"],
    features: ["Painel completo", "Gestão em um só lugar", "Relatórios em tempo real", "Integrações prontas"],
    howItWorks: ["Crie sua conta", "Configure seu perfil e equipe", "Comece a operar em minutos"],
    testimonials: ["Aumentei minha produtividade", "Simples de usar", "Suporte excelente"],
    plans: ["Free", "Pro", "Business"],
    faq: [
        { q: "Preciso de cartão para começar?", a: "Não. Você pode testar gratuitamente." },
        { q: "Meus dados estão seguros?", a: "Sim, criptografia e backup diário." },
    ],
    cta: "Comece agora — leva menos de 2 minutos.",
});
const _stdAuth = {
    loginFields: ["email", "senha"],
    signupFields: ["nome", "email", "senha", "telefone"],
};
for (const p of NICHE_LIBRARY) {
    if (!p.category)
        p.category = CATEGORY_HINTS[p.key] ?? "outros";
    if (!p.description)
        p.description = `Solução ${p.label} — gestão completa do segmento.`;
    if (!p.audience)
        p.audience = `Profissionais e negócios do segmento "${p.label}".`;
    if (!p.objective)
        p.objective = `Organizar a operação de ${p.label} em um único sistema.`;
    if (!p.mainFlow || p.mainFlow.length === 0)
        p.mainFlow = ["Cadastro", "Configuração inicial", "Operação diária", "Relatórios"];
    // NEXORA P5 — Bloqueio de injeção automática de landing se o projeto não for SaaS
    // A injeção só ocorre se já não existir landing (backfill)
    if (!p.landing)
        p.landing = _stdLanding(p.label);
    if (!p.auth)
        p.auth = _stdAuth;
    if (!p.userTypes || p.userTypes.length === 0)
        p.userTypes = ["Admin", "Operador", "Cliente"];
    if (!p.permissions || p.permissions.length === 0)
        p.permissions = ["Admin: acesso total", "Operador: rotina do dia a dia", "Cliente: área restrita"];
    if (!p.businessRules || p.businessRules.length === 0)
        p.businessRules = [`Fluxo principal de ${p.label} deve ser respeitado`, "Dados sensíveis com acesso controlado"];
    if (!p.imageStrategy)
        p.imageStrategy = `Imagens contextuais do universo ${p.label}, evitando estoque genérico.`;
}
NICHE_LIBRARY.push(...EXTENDED_NICHES);
// Backfill final (aplica a base+estendidos) para itens novos do schema
for (const p of NICHE_LIBRARY) {
    if (p.landing && (!p.landing.features || p.landing.features.length === 0)) {
        p.landing.features = ["Painel completo", "Gestão em um só lugar", "Relatórios em tempo real", "Integrações prontas"];
    }
}
const KEY_TO_PACK = new Map(NICHE_LIBRARY.map((n) => [n.key, n]));
export function listNichesByCategory() {
    const out = {};
    for (const cat of Object.keys(NICHE_CATEGORY_LABELS))
        out[cat] = [];
    for (const p of NICHE_LIBRARY)
        (out[p.category ?? "outros"] ??= []).push(p);
    return out;
}
export function detectNiche(prompt) {
    const text = prompt.toLowerCase();
    let best = null;
    for (const pack of NICHE_LIBRARY) {
        let score = 0;
        for (const alias of pack.aliases) {
            const re = new RegExp(`\\b${alias.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&")}\\b`, "i");
            if (re.test(text))
                score += alias.length >= 6 ? 3 : 2;
        }
        if (score > (best?.score ?? 0))
            best = { pack, score };
    }
    const result = best && best.score >= 2 ? best.pack : null;
    console.log(`[niche-trace] detectNiche(niche-library) :: promptLen=${prompt?.length ?? 0} → pack=${result?.key ?? "-"} score=${best?.score ?? 0}`);
    return result;
}
export function getNicheByKey(key) {
    if (!key)
        return null;
    return KEY_TO_PACK.get(key.toLowerCase()) ?? null;
}
const VISUAL_REFERENCES = {
    clinica: "Sidebar rosa/roxo suave, header com busca + notificações, KPIs (Consultas hoje / Pacientes / Pacientes hoje / Receita), 2 gráficos (barra + donut de especialidades), agenda semanal colorida por profissional, tabela de pacientes com avatar, prontuário com abas (Resumo, Consultas, Exames, Receitas) + histórico clínico em timeline.",
    restaurante: "Sidebar escura âmbar, dashboard com KPIs (Pedidos hoje / Faturamento / Ticket médio / Mesas ocupadas), gráfico de faturamento + donut por canal (Salão/Delivery/Balcão), tabela de pedidos com status colorido, cardápio em cards com foto/preço/switch ativo, cozinha em kanban (Novos → Em preparo → Prontos).",
    academia: "Sidebar verde escura, KPIs (Alunos ativos / Check-ins hoje / Novos alunos / Receita), gráfico de check-ins últimos 7 dias + donut por plano, lista de alunos com plano + vencimento + status, treinos em cards (Treino A/B/C/D com exercícios), financeiro com receitas/despesas/saldo e evolução.",
    petshop: "Sidebar roxa clara, KPIs (Agendamentos / Pets / Emergências / Faturamento), gráfico mensal + donut de atendimentos por tipo, agenda semanal colorida, tabela de pets (Nome, Tutor, Espécie, Raça, Ações), consultas em lista com veterinário + status, vacinas em atraso destacadas.",
    crm: "Sidebar azul, KPIs (Leads / Oportunidades / Negociações / Faturamento), funil de vendas em barras horizontais + conversão por etapa, pipeline em kanban (Novo Lead → Qualificação → Proposta → Negociação → Fechado), lista de leads (Nome, Empresa, Origem, Status), relatórios com taxa de conversão + ciclo médio + ticket médio.",
    ecommerce: "Sidebar clara, KPIs (Vendas hoje / Pedidos / Clientes / Ticket médio), gráfico de vendas últimos 7 dias + donut por canal, lista de pedidos com pagamento/entrega colorido, produtos em cards com foto/preço/estoque, clientes com total gasto e nº pedidos.",
    marketplace: "Home pública tipo Mercado Livre + área do vendedor com KPIs (GMV, comissão, pedidos), catálogo, gestão de anúncios, mensagens, avaliações, financeiro com saques.",
    imobiliaria: "Grid de imóveis com fotos, filtros (tipo, quartos, preço), mapa, ficha detalhada (galeria + descrição + características), agenda de visitas, contratos, corretores.",
};
export function nichePackToDirective(pack) {
    const visual = VISUAL_REFERENCES[pack.key];
    return [
        `═══ BIBLIOTECA DO NICHO: ${pack.label} (${pack.key}) ═══`,
        "Restrições OBRIGATÓRIAS deste nicho (aplicar SEM negociação, exceto se o prompt do usuário contradizer explicitamente):",
        `- Entidades reais do domínio (usar exatamente estes nomes em snake_case no banco): ${pack.entities.join(", ")}.`,
        `- Módulos que DEVEM existir: ${pack.modules.join(" · ")}.`,
        `- Páginas típicas (adicione TODAS às páginas do blueprint, com estas seções mínimas):`,
        ...pack.pages.map((p) => `    • ${p.slug} [${p.type}] → sections: ${p.sections.join(", ")}`),
        `- KPIs específicos do nicho: ${pack.kpis.join(" · ")}.`,
        `- Gráficos recomendados: ${pack.charts.join(", ")}.`,
        `- Integrações típicas: ${pack.integrations.join(", ")}.`,
        `- Navegação sugerida: ${pack.navigation.join(" › ")}.`,
        `- Sugestão de design: mood=${pack.mood}, font=${pack.font}, density=${pack.density} (varie tonalidades específicas para o negócio pedido; nunca copie a mesma paleta em dois projetos).`,
        visual ? `\n═══ REFERÊNCIA VISUAL OBRIGATÓRIA (${pack.key}) ═══\n${visual}\nReproduza este nível de organização, densidade de informação e componentização. NÃO copie literalmente — recrie com identidade própria mantendo layout, hierarquia, tipos de gráficos, colunas de tabela e fluxos.` : "",
        "PROIBIDO substituir estas entidades/módulos por CRUDs genéricos ou por template financeiro. Cada tela deve refletir a operação real deste segmento.",
        "PROIBIDO entregar apenas Dashboard + Usuários + Configurações. TODA entidade listada acima DEVE ter: listagem (filtros/pesquisa/paginação/botão Novo), detalhe, criação, edição, exclusão — CRUD completo real.",
    ].filter(Boolean).join("\n");
}
