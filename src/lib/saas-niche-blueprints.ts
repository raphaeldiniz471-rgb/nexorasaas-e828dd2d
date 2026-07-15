/**
 * Nexora — Biblioteca de Arquiteturas SaaS por Nicho.
 * Cérebro especialista de domínio. O gerador consulta este blueprint
 * antes de criar qualquer SaaS: define dashboard, módulos, entidades
 * e fluxos reais do segmento — nunca dashboard genérico.
 */

export type NicheModule = {
  name: string;
  fields: string[];
};

export type NicheLanding = {
  heroTitle?: string;
  heroSubtitle: string;
  benefits: string[];
  features: string[];
  faq: string[];
};

export type NicheSeed = { entity: string; records: Record<string, unknown>[] };

export type NicheBlueprint = {
  slug: string;
  label: string;
  objective: string;
  dashboardMetrics: string[];   // KPIs operacionais do dia a dia
  modules: NicheModule[];        // módulos internos com campos reais
  extras?: string[];             // comunicação, relatórios, integrações
  landing?: NicheLanding;        // conteúdo específico da landing pública
  seed?: NicheSeed[];            // dados demo do nicho (substitui dados genéricos)
};


export const SAAS_NICHE_BLUEPRINTS: Record<string, NicheBlueprint> = {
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
    objective: "Gerenciar alunos, treinos, mensalidades e frequência.",
    dashboardMetrics: ["Alunos ativos", "Mensalidades", "Frequência", "Receita"],
    modules: [
      { name: "Alunos", fields: ["cadastro", "plano", "histórico"] },
      { name: "Treinos", fields: ["fichas", "exercícios", "evolução"] },
      { name: "Financeiro", fields: ["mensalidades", "pagamentos atrasados"] },
      { name: "Controle de acesso", fields: ["entrada de alunos", "presença"] },
    ],
  },
};

/** Palavras-chave → slug do blueprint. Detecção pt-BR. */
const NICHE_KEYWORDS: Array<{ slug: keyof typeof SAAS_NICHE_BLUEPRINTS; words: string[] }> = [
  { slug: "veterinaria", words: ["veterin", "clínica animal", "clinica animal", "pet clinic"] },
  { slug: "petshop", words: ["petshop", "pet shop", "banho e tosa"] },
  { slug: "barbearia", words: ["barbearia", "barbeiro", "barber"] },
  { slug: "salao", words: ["salão", "salao", "cabeleireiro", "estética", "estetica", "manicure"] },
  { slug: "restaurante", words: ["restaurante", "lanchonete", "pizzaria", "hambur", "delivery de comida"] },
  { slug: "mercado", words: ["mercadinho", "mercado", "minimercado", "supermercado", "hortifruti"] },
  { slug: "academia", words: ["academia", "gym", "crossfit", "personal", "musculação", "musculacao"] },
];

export function detectNiche(prompt: string): NicheBlueprint | null {
  const p = (prompt || "").toLowerCase();
  for (const { slug, words } of NICHE_KEYWORDS) {
    if (words.some((w) => p.includes(w))) return SAAS_NICHE_BLUEPRINTS[slug];
  }
  return null;
}

/** Bloco textual injetável no prompt do planner/spec. */
export function renderNicheBlueprint(bp: NicheBlueprint): string {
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
