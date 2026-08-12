/**
 * Nexora — Biblioteca de Arquiteturas SaaS por Nicho.
 * Cérebro especialista de domínio. O gerador consulta este blueprint
 * antes de criar qualquer SaaS: define dashboard, módulos, entidades
 * e fluxos reais do segmento — nunca dashboard genérico.
 */
export const SAAS_NICHE_BLUEPRINTS = {
    veterinaria: {
        slug: "veterinaria",
        label: "SaaS Veterinário",
        objective: "Gerenciar clínicas veterinárias, pets, clientes e atendimentos.",
        dashboardMetrics: [
            "Total de pets cadastrados", "Consultas do dia", "Próximas vacinas",
            "Faturamento", "Novos clientes", "Alertas importantes",
        ],
        modules: [
            { name: "Pets", fields: ["nome", "foto", "espécie", "raça", "idade", "peso", "histórico médico", "vacinas", "medicamentos", "observações"] },
            { name: "Clientes/Tutores", fields: ["nome", "telefone", "email", "animais vinculados", "histórico de atendimentos"] },
            { name: "Agenda", fields: ["consultas", "retornos", "banho e tosa", "procedimentos"] },
            { name: "Prontuário", fields: ["anamnese", "diagnóstico", "conduta", "prescrição"] },
            { name: "Vacinação", fields: ["vacina", "lote", "validade", "próximo reforço"] },
            { name: "Financeiro", fields: ["pagamentos", "serviços realizados", "faturamento", "relatórios"] },
        ],
        extras: ["Lembrete de consulta", "Aviso de vacina", "Mensagem WhatsApp"],
    },
    barbearia: {
        slug: "barbearia",
        label: "SaaS de Barbearia",
        objective: "Gerenciar barbearias e aumentar agendamentos.",
        dashboardMetrics: [
            "Agendamentos do dia", "Clientes ativos", "Receita mensal",
            "Serviços mais vendidos", "Profissionais disponíveis",
        ],
        modules: [
            { name: "Clientes", fields: ["cadastro", "histórico de cortes", "preferências", "frequência"] },
            { name: "Agenda", fields: ["horários", "barbeiros", "serviços"] },
            { name: "Serviços", fields: ["corte", "barba", "combo", "valores", "duração"] },
            { name: "Equipe", fields: ["profissionais", "comissão", "horários"] },
            { name: "Financeiro", fields: ["vendas", "comissões", "lucro"] },
        ],
    },
    salao: {
        slug: "salao",
        label: "SaaS de Salão de Beleza",
        objective: "Gerenciar salão, agenda de profissionais e estoque de produtos.",
        dashboardMetrics: ["Agendamentos", "Clientes", "Receita", "Serviços populares"],
        modules: [
            { name: "Clientes", fields: ["histórico", "preferências", "produtos utilizados"] },
            { name: "Agenda", fields: ["cabeleireiros", "manicure", "estética"] },
            { name: "Serviços", fields: ["corte", "coloração", "tratamentos", "procedimentos"] },
            { name: "Estoque", fields: ["produtos", "quantidade", "alertas"] },
            { name: "Financeiro", fields: ["vendas", "comissão", "relatórios"] },
        ],
    },
    restaurante: {
        slug: "restaurante",
        label: "SaaS de Restaurante",
        objective: "Controlar pedidos, mesas e operação.",
        dashboardMetrics: [
            "Pedidos hoje", "Faturamento", "Produtos mais vendidos",
            "Mesas ocupadas", "Estoque baixo",
        ],
        modules: [
            { name: "Cardápio", fields: ["produtos", "categorias", "preços", "fotos"] },
            { name: "Pedidos", fields: ["novo pedido", "status: recebido/preparando/pronto/entregue"] },
            { name: "Mesas", fields: ["controle de mesas", "reservas"] },
            { name: "Estoque", fields: ["ingredientes", "quantidades", "alertas"] },
            { name: "Financeiro", fields: ["vendas", "ticket médio", "relatórios"] },
        ],
    },
    mercado: {
        slug: "mercado",
        label: "SaaS de Mercadinho / Mercado",
        objective: "Gerenciar vendas, estoque e caixa de mercado de bairro.",
        dashboardMetrics: ["Vendas do dia", "Produtos vendidos", "Estoque", "Lucro"],
        modules: [
            { name: "Produtos", fields: ["cadastro", "código", "categoria", "preço", "estoque"] },
            { name: "Estoque", fields: ["entrada", "saída", "produtos acabando"] },
            { name: "Clientes", fields: ["cadastro", "histórico de compras"] },
            { name: "Caixa", fields: ["vendas", "pagamentos", "fechamento"] },
            { name: "Relatórios", fields: ["produtos mais vendidos", "lucro", "vendas por período"] },
        ],
    },
    petshop: {
        slug: "petshop",
        label: "SaaS de Petshop",
        objective: "Gerenciar banhos, tosas, agenda e vendas de produtos pet.",
        dashboardMetrics: ["Banhos agendados", "Pets atendidos", "Receita", "Próximos serviços"],
        modules: [
            { name: "Clientes", fields: ["tutores", "contatos"] },
            { name: "Pets", fields: ["dados do animal", "histórico", "preferências"] },
            { name: "Agenda", fields: ["banho", "tosa", "consulta", "entrega"] },
            { name: "Serviços", fields: ["valores", "duração"] },
            { name: "Produtos", fields: ["rações", "acessórios", "estoque"] },
        ],
    },
    academia: {
        slug: "academia",
        label: "SaaS de Academia",
        objective: "Gerenciar alunos, treinos, planos, frequência e pagamentos.",
        dashboardMetrics: ["Alunos ativos", "Mensalidades em dia", "Frequência semanal", "Receita", "Treinos entregues"],
        modules: [
            { name: "Alunos", fields: ["cadastro", "plano", "objetivo", "medidas", "histórico"] },
            { name: "Treinos", fields: ["ficha", "séries", "cargas", "professor responsável"] },
            { name: "Exercícios", fields: ["nome", "grupo muscular", "vídeo", "instruções"] },
            { name: "Planos", fields: ["nome", "valor", "duração", "benefícios"] },
            { name: "Evolução", fields: ["peso", "medidas", "frequência", "check-ins"] },
            { name: "Pagamentos", fields: ["mensalidade", "status", "vencimento", "método"] },
        ],
    },
    marketplace: {
        slug: "marketplace",
        label: "Marketplace",
        objective: "Conectar vendedores e compradores com catálogo, pedidos, pagamentos e avaliações.",
        dashboardMetrics: ["GMV do dia", "Novos vendedores", "Pedidos em aberto", "Taxa da plataforma", "Avaliações recentes"],
        modules: [
            { name: "Vendedores", fields: ["loja", "cnpj/cpf", "status", "avaliação", "comissão"] },
            { name: "Compradores", fields: ["cadastro", "endereços", "histórico de pedidos"] },
            { name: "Catálogo", fields: ["produto", "vendedor", "categoria", "preço", "estoque", "fotos"] },
            { name: "Pedidos", fields: ["itens", "vendedor", "status", "frete", "pagamento"] },
            { name: "Pagamentos", fields: ["split", "repasse ao vendedor", "taxa da plataforma", "estornos"] },
            { name: "Avaliações", fields: ["nota", "comentário", "produto", "vendedor"] },
        ],
        extras: ["Chat comprador↔vendedor", "Anti-fraude", "Cupom da plataforma"],
    },
};
/** Palavras-chave → slug do blueprint. Detecção pt-BR. */
const NICHE_KEYWORDS = [
    { slug: "veterinaria", words: ["veterin", "clínica animal", "clinica animal", "pet clinic"] },
    { slug: "petshop", words: ["petshop", "pet shop", "banho e tosa"] },
    { slug: "barbearia", words: ["barbearia", "barbeiro", "barber"] },
    { slug: "salao", words: ["salão", "salao", "cabeleireiro", "estética", "estetica", "manicure"] },
    { slug: "restaurante", words: ["restaurante", "lanchonete", "pizzaria", "hambur", "delivery de comida"] },
    { slug: "mercado", words: ["mercadinho", "mercado", "minimercado", "supermercado", "hortifruti"] },
    { slug: "academia", words: ["academia", "gym", "crossfit", "personal", "musculação", "musculacao"] },
    { slug: "marketplace", words: ["marketplace", "multi vendedor", "multi-vendedor", "vendedores e compradores", "vendedores vendem"] },
];
export function detectNiche(prompt) {
    const p = (prompt || "").toLowerCase();
    for (const { slug, words } of NICHE_KEYWORDS) {
        if (words.some((w) => p.includes(w))) {
            const bp = withLandingAndSeed(SAAS_NICHE_BLUEPRINTS[slug]);
            console.log(`[niche-trace] detectNiche(saas-blueprints) :: matched="${words.find((w) => p.includes(w))}" → slug=${bp?.slug ?? slug}`);
            return bp;
        }
    }
    console.log(`[niche-trace] detectNiche(saas-blueprints) :: no-match`);
    return null;
}
/** Content pack (landing + seed) por nicho — evita textos e dados demo genéricos. */
const NICHE_CONTENT = {
    veterinaria: {
        landing: {
            hero: {
                headline: "Sua clínica veterinária no controle: menos papel, mais tempo com os pets.",
                subheadline: "Prontuário digital, agenda, vacinação e financeiro em uma única plataforma feita para veterinários.",
                image: "https://images.unsplash.com/photo-1628009368231-7bb7cfcb0def?w=2400&q=90&auto=format&fit=crop",
            },
            heroSubtitle: "Sistema completo para clínicas veterinárias: pets, tutores, vacinas, consultas e prontuário em um só lugar.",
            pain: "Fichas em papel se perdem, tutores esquecem vacinas e o financeiro da clínica escorre pelas mãos.",
            promise: "Todo pet com prontuário completo, todo tutor lembrado da vacina, todo atendimento faturado.",
            transformation: "Em uma semana sua clínica opera sem papel — com agenda cheia, retornos previsíveis e receita mensurada.",
            differentiators: [
                "Prontuário clínico completo por pet, com histórico de vacinas, exames e medicações",
                "Lembrete automático de vacina e retorno via WhatsApp para o tutor",
                "Agenda multi-veterinário com bloqueio de horários e teleconsulta",
                "Financeiro clínico com faturamento por atendimento e conciliação",
            ],
            benefits: ["Prontuário digital do pet", "Lembrete automático de vacinas", "Agenda unificada de consultas", "Financeiro clínico integrado"],
            features: ["Ficha completa do pet", "Agenda de veterinários", "Vacinação e retornos", "Estoque de medicamentos", "Relatórios clínicos"],
            socialProof: [
                { author: "Dra. Camila Duarte", role: "Veterinária — Clínica Amigo Pet", quote: "Reduzi 80% do tempo com papelada e nunca mais perdi um retorno de vacina." },
                { author: "Dr. Rodrigo Meira", role: "Sócio — VetCenter", quote: "Consegui abrir a segunda unidade porque a operação parou de depender de mim." },
                { author: "Dra. Beatriz Antunes", role: "Veterinária autônoma", quote: "Meus tutores adoram o lembrete automático — o índice de retorno subiu muito." },
            ],
            benefitsImage: "https://images.unsplash.com/photo-1584134239909-eb4800257d6a?w=2400&q=90&auto=format&fit=crop",
            featuresImage: "https://images.unsplash.com/photo-1583337130417-3346a1be7dee?w=2400&q=90&auto=format&fit=crop",
            cta: "Ativar minha clínica em 5 minutos",
            faq: ["Consigo migrar meus pets cadastrados?", "Tem alerta de vacina para o tutor?", "Funciona com mais de uma unidade?"],
        },
        seed: [
            { entity: "pets", records: [{ name: "Thor", species: "Cachorro", breed: "Golden" }, { name: "Mia", species: "Gato", breed: "Siamês" }] },
            { entity: "tutors", records: [{ name: "Mariana Alves", phone: "+55 11 90000-1001" }, { name: "Rafael Costa", phone: "+55 11 90000-1002" }] },
        ],
    },
    barbearia: {
        landing: {
            hero: {
                headline: "Sua barbearia lotada todos os dias — sem WhatsApp perdido e sem furo na agenda.",
                subheadline: "Agenda online 24h, ficha do cliente e comissão dos barbeiros no automático.",
                image: "https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=2400&q=90&auto=format&fit=crop",
            },
            heroSubtitle: "Agenda, clientes e financeiro da sua barbearia em um sistema pensado para barbeiros.",
            differentiators: [
                "Agenda online 24h — o cliente marca sozinho pelo celular",
                "Comissão calculada automaticamente por barbeiro e por serviço",
                "Ficha de corte com foto e histórico de preferência do cliente",
                "Fechamento de caixa diário e relatório por profissional",
            ],
            benefits: ["Agenda online 24h", "Histórico de cortes por cliente", "Comissão automática por barbeiro", "Controle de receita diária"],
            features: ["Agendamento por barbeiro", "Cadastro de serviços e combos", "Ficha do cliente com preferências", "Fechamento de caixa", "Relatório de comissões"],
            socialProof: [
                { author: "Rafael Lima", role: "Dono — Barbearia 013", quote: "Dobrei os agendamentos no primeiro mês. Nunca mais esqueci de cliente." },
                { author: "Pedro Alves", role: "Barbeiro sênior", quote: "Sei exatamente quanto vou receber de comissão sem precisar contar na mão." },
            ],
            cta: "Ativar minha barbearia agora",
            faq: ["Os clientes agendam pelo celular?", "Como funciona a comissão dos barbeiros?", "Consigo bloquear horários?"],
        },
        seed: [
            { entity: "customers", records: [{ name: "Lucas Pereira", phone: "+55 11 90000-2001" }, { name: "Diego Ramos", phone: "+55 11 90000-2002" }] },
            { entity: "services", records: [{ name: "Corte masculino", duration_min: 30, price: 50 }, { name: "Barba", duration_min: 20, price: 35 }, { name: "Combo corte+barba", duration_min: 50, price: 75 }] },
            { entity: "professionals", records: [{ name: "Carlos Silva", role: "Barbeiro sênior", active: true }, { name: "João Santos", role: "Barbeiro", active: true }] },
        ],
    },
    salao: {
        landing: {
            hero: {
                headline: "Seu salão de beleza organizado: agenda cheia, produtos controlados e cliente fiel.",
                subheadline: "Gestão da agenda dos profissionais, controle de produtos e fidelização em um só lugar.",
                image: "https://images.unsplash.com/photo-1560066984-138dadb4c035?w=2400&q=90&auto=format&fit=crop",
            },
            heroSubtitle: "Gestão do seu salão: agenda de profissionais, serviços de beleza e controle de produtos.",
            differentiators: [
                "Agenda separada por cabeleireiro, manicure e esteticista",
                "Controle de produto usado por atendimento — nada some do estoque",
                "Programa de fidelidade com pontos por serviço",
                "Comissão da equipe calculada em tempo real",
            ],
            benefits: ["Agenda por profissional", "Controle de produtos usados", "Fidelização de clientes", "Financeiro por serviço"],
            features: ["Cadastro de clientes", "Agenda de cabeleireiros/manicures", "Serviços e pacotes", "Estoque de produtos", "Comissão da equipe"],
            cta: "Testar no meu salão",
            faq: ["Cada profissional tem agenda própria?", "Consigo controlar produtos por atendimento?", "Tem lembrete de retorno?"],
        },
        seed: [
            { entity: "customers", records: [{ name: "Beatriz Souza", phone: "+55 11 90000-3001" }] },
            { entity: "services", records: [{ name: "Corte feminino", price: 90 }, { name: "Escova", price: 60 }, { name: "Manicure", price: 45 }] },
        ],
    },
    restaurante: {
        landing: {
            hero: {
                headline: "Seu restaurante vendendo mais, com pedidos, mesas e cozinha em tempo real.",
                subheadline: "Cardápio digital, KDS na cozinha, controle de mesas e fechamento por turno — tudo integrado.",
                image: "https://images.unsplash.com/photo-1552566626-52f8b828add9?w=2400&q=90&auto=format&fit=crop",
            },
            heroSubtitle: "Software para restaurantes: pedidos, mesas, cardápio e faturamento em tempo real.",
            differentiators: [
                "Cardápio digital com QR Code na mesa — sem menu impresso",
                "KDS conectando salão e cozinha em segundos",
                "Fechamento de caixa por turno com fechamento por garçom",
                "Controle de estoque de ingrediente a cada pedido faturado",
            ],
            benefits: ["Pedidos na mesa e no delivery", "Controle de mesas ocupadas", "Cardápio digital atualizável", "Fechamento de caixa por turno"],
            features: ["Cardápio com fotos e categorias", "Gestão de pedidos e status", "Controle de mesas e reservas", "Estoque de ingredientes", "Relatório de vendas"],
            socialProof: [
                { author: "Mariana Ozório", role: "Sócia — Bistrô Prata", quote: "O KDS mudou a nossa cozinha. Erro de pedido caiu para quase zero." },
            ],
            cta: "Colocar meu restaurante no ar",
            faq: ["Funciona com delivery próprio?", "Tem KDS na cozinha?", "Consigo dividir a conta por pessoa?"],
        },
        seed: [
            { entity: "products", records: [{ title: "Hambúrguer artesanal", price: 38.9, stock: 40 }, { title: "Pizza margherita", price: 55, stock: 20 }, { title: "Refrigerante 350ml", price: 8, stock: 120 }] },
            { entity: "orders", records: [{ total: 46.9, customer_email: "mesa4@restaurante.local", shipping_address: "Mesa 4" }, { total: 103, customer_email: "mesa7@restaurante.local", shipping_address: "Mesa 7" }] },
        ],
    },
    mercado: {
        landing: {
            hero: {
                headline: "Seu mercado de bairro operando como rede: caixa, estoque e fidelização no automático.",
                subheadline: "PDV rápido, alertas de estoque baixo e programa de fidelidade por CPF do cliente.",
                image: "https://images.unsplash.com/photo-1601599963565-b7f49b2f11b9?w=2400&q=90&auto=format&fit=crop",
            },
            heroSubtitle: "Gestão do seu mercado de bairro: caixa, estoque, produtos e clientes fiéis.",
            differentiators: [
                "PDV com leitor de código de barras e várias formas de pagamento",
                "Alerta automático quando um produto está acabando",
                "Fidelidade por CPF com desconto progressivo",
                "Relatório diário do que mais vendeu — decisão de compra sem chute",
            ],
            benefits: ["PDV rápido e simples", "Estoque com alerta automático", "Fidelização por CPF", "Relatório do que mais vende"],
            features: ["Cadastro de produtos e códigos", "Entrada e saída de estoque", "Vendas e formas de pagamento", "Fechamento diário", "Relatórios gerenciais"],
            cta: "Ativar meu mercado agora",
            faq: ["Funciona com leitor de código de barras?", "Tem alerta de produto acabando?", "Consigo separar por categoria?"],
        },
        seed: [
            { entity: "products", records: [{ title: "Arroz 5kg", price: 32.9, stock: 45 }, { title: "Feijão 1kg", price: 9.5, stock: 80 }, { title: "Leite 1L", price: 5.9, stock: 120 }] },
        ],
    },
    petshop: {
        landing: {
            hero: {
                headline: "Seu petshop com banho, tosa e venda de produtos organizados no mesmo painel.",
                subheadline: "Agenda de banho e tosa, ficha do pet, catálogo de produtos e lembrete automático para o tutor.",
                image: "https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?w=2400&q=90&auto=format&fit=crop",
            },
            heroSubtitle: "Sistema para petshops: banho, tosa, agenda e vendas de produtos pet.",
            differentiators: [
                "Agenda de banho e tosa com bloqueio por profissional",
                "Ficha do pet com foto, raça, alergia e histórico de serviços",
                "Lembrete de banho mensal via WhatsApp para o tutor",
                "Venda de ração e acessórios integrada ao caixa",
            ],
            benefits: ["Agenda de banho e tosa", "Ficha do pet com histórico", "Venda de rações e acessórios", "Comunicação com o tutor"],
            features: ["Agendamento por serviço", "Cadastro de pets e tutores", "Catálogo de produtos", "Controle de entrega", "Relatório de faturamento"],
            cta: "Ativar meu petshop hoje",
            faq: ["Consigo cobrar entrega?", "Tem lembrete de banho mensal?", "Cadastra vários pets por tutor?"],
        },
        seed: [
            { entity: "customers", records: [{ name: "Amanda Rocha", phone: "+55 11 90000-4001" }] },
            { entity: "services", records: [{ name: "Banho + tosa higiênica", price: 80 }, { name: "Tosa completa", price: 130 }] },
        ],
    },
    academia: {
        landing: {
            hero: {
                headline: "Sua academia com alunos ativos, treinos entregues e mensalidades no automático.",
                subheadline: "Controle de matrículas, fichas de treino, presença e cobrança recorrente em um só painel.",
                image: "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=2400&q=90&auto=format&fit=crop",
            },
            heroSubtitle: "Gestão da sua academia: alunos, treinos, mensalidades e frequência em um só painel.",
            differentiators: [
                "Ficha de treino personalizada com evolução do aluno",
                "Controle de acesso na catraca por status da mensalidade",
                "Cobrança recorrente automática — inadimplência cai forte",
                "App do aluno com treino do dia e histórico de check-ins",
            ],
            benefits: ["Controle de mensalidades", "Fichas de treino personalizadas", "Presença dos alunos", "Renovação automática"],
            features: ["Cadastro de alunos e planos", "Montagem de treinos", "Controle de acesso", "Cobrança recorrente", "Evolução do aluno"],
            socialProof: [
                { author: "Bruno Tavares", role: "Dono — Fit Academia", quote: "A inadimplência caiu de 22% para 4% em três meses só com a cobrança recorrente." },
            ],
            cta: "Ativar minha academia agora",
            faq: ["Emite boleto para o aluno?", "Como controlo entrada na academia?", "Tem app do aluno?"],
        },
        seed: [
            { entity: "customers", records: [{ name: "Gabriel Nunes", phone: "+55 11 90000-5001" }, { name: "Larissa Faria", phone: "+55 11 90000-5002" }] },
        ],
    },
    marketplace: {
        landing: {
            hero: {
                headline: "Seu marketplace no ar em dias — com vendedores, catálogo e split de pagamento nativo.",
                subheadline: "Onboarding de lojistas, catálogo unificado, checkout único e repasse automático por venda.",
                image: "https://images.unsplash.com/photo-1522204523234-8729aa6e3d5f?w=2400&q=90&auto=format&fit=crop",
            },
            heroSubtitle: "Marketplace completo: cadastre vendedores, publique catálogo, receba pedidos e faça o split de pagamentos.",
            differentiators: [
                "Cada lojista com painel próprio e vitrine personalizada",
                "Split de pagamento automático — repasse sem planilha",
                "Catálogo unificado com busca e filtros por loja",
                "Sistema de avaliação e reputação por vendedor",
            ],
            benefits: ["Vendedores autônomos com painel próprio", "Catálogo unificado com busca", "Pagamento com split automático", "Avaliações e reputação por loja"],
            features: ["Onboarding de vendedores", "Catálogo com múltiplos lojistas", "Carrinho e checkout unificado", "Split de pagamento e repasse", "Sistema de avaliações"],
            cta: "Lançar meu marketplace",
            faq: ["Como funciona o repasse aos vendedores?", "Cada vendedor tem sua vitrine?", "É possível cobrar taxa por venda?"],
        },
        seed: [
            { entity: "sellers", records: [{ name: "Loja Verde", status: "aprovado", rating: 4.8 }, { name: "Studio Prata", status: "aprovado", rating: 4.6 }] },
            { entity: "products", records: [{ title: "Camiseta orgânica", price: 89, stock: 30 }, { title: "Caneca artesanal", price: 45, stock: 60 }] },
            { entity: "orders", records: [{ total: 134, customer_email: "cliente1@marketplace.local" }] },
        ],
    },
};
function withLandingAndSeed(bp) {
    if (!bp)
        return null;
    const pack = NICHE_CONTENT[bp.slug];
    return pack ? { ...bp, landing: bp.landing ?? pack.landing, seed: bp.seed ?? pack.seed } : bp;
}
/** Resolve blueprint por slug, label ou hint textual (nicho detectado no engine). */
export function resolveNicheBlueprint(hint) {
    if (!hint)
        return null;
    const h = hint.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
    const direct = SAAS_NICHE_BLUEPRINTS[h];
    if (direct)
        return withLandingAndSeed(direct);
    const alias = {
        veterinaria: "veterinaria",
        beleza: "salao", estetica: "salao",
        alimentacao: "restaurante", food: "restaurante",
        fitness: "academia",
    };
    const mapped = alias[h];
    if (mapped)
        return withLandingAndSeed(SAAS_NICHE_BLUEPRINTS[mapped]);
    return detectNiche(hint);
}
/** Bloco textual injetável no prompt do planner/spec. */
export function renderNicheBlueprint(bp) {
    const modules = bp.modules
        .map((m) => `     • ${m.name}: ${m.fields.join(", ")}`)
        .join("\n");
    const extras = bp.extras?.length ? `\n   Extras: ${bp.extras.join(" · ")}` : "";
    return `═══ BLUEPRINT DE NICHO — ${bp.label.toUpperCase()} ═══
Objetivo: ${bp.objective}
Dashboard obrigatório (KPIs operacionais): ${bp.dashboardMetrics.join(" · ")}
Módulos obrigatórios:
${modules}${extras}
Regra: use EXATAMENTE estas métricas e módulos. Nunca substituir por KPIs
genéricos (Users/Revenue/Orders) nem por módulos abstratos (Cadastros,
Configurações). O SaaS deve parecer feito por empresa especializada neste segmento.`;
}
