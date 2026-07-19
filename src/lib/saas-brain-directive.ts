/**
 * Nexora — Diretriz do Cérebro Criador de SaaS.
 *
 * Base de conhecimento funcional (não visual) consumida pelo saas-pipeline.
 * Define COMO um SaaS profissional deve ser planejado antes de virar UI:
 * identidade → dashboard → abas → funcionalidades por nicho → entidades →
 * experiência → recursos premium → regras de qualidade.
 *
 * Regras são carregadas como conhecimento (não contrato rígido): auditores
 * SaaS já existentes fazem o enforcement — este arquivo garante que o
 * planejamento reflita processos reais de mercado por segmento.
 */

export type SaasBrainRule = {
  id:
    | "identity"
    | "dashboard"
    | "tabs"
    | "niche_features"
    | "database"
    | "ux"
    | "premium"
    | "quality";
  role: string;
  rules: string[];
};

export const SAAS_BRAIN_RULES: SaasBrainRule[] = [
  {
    id: "identity",
    role: "Definir a identidade do produto antes de qualquer tela.",
    rules: [
      "Nome do SaaS, público-alvo, problema resolvido, tipo de usuário e modelo de negócio devem ser explícitos.",
      "Registrar diferenciais competitivos reais — não frases genéricas de marketing.",
    ],
  },
  {
    id: "dashboard",
    role: "Dashboard inicial baseado nas necessidades reais do nicho.",
    rules: [
      "Cards de KPI, gráficos, alertas, atalhos de ação e resumo operacional coerentes com o segmento.",
      "Financeiro → receita/despesas/fluxo/pendentes; CRM → leads/conversão/pipeline/vendas/atividades.",
      "Proibido dashboard vazio ou puramente decorativo.",
    ],
  },
  {
    id: "tabs",
    role: "Menu lateral completo, cada aba com propósito real.",
    rules: [
      "Cada aba declara nome, objetivo, funcionalidades, componentes, dados exibidos e ações.",
      "Abas sem função real são proibidas.",
    ],
  },
  {
    id: "niche_features",
    role: "Funcionalidades obrigatórias derivadas do processo real do negócio.",
    rules: [
      "Restaurante → pedidos, cardápio, mesas, clientes, estoque, funcionários, vendas, delivery.",
      "Clínica → pacientes, agendamentos, prontuários, histórico, profissionais, financeiro, lembretes.",
      "Barbearia → agenda, clientes, profissionais, serviços, comissões, fidelidade, relatórios.",
      "CRM → leads, pipeline, negociações, follow-up, automações, equipe comercial.",
      "Nada de funcionalidades genéricas iguais para todos os nichos.",
    ],
  },
  {
    id: "database",
    role: "Entidades escaláveis e multi-tenant coerentes com o nicho.",
    rules: [
      "CRM → users, teams, leads, contacts, deals, activities, pipelines, tasks, automations.",
      "Clínica → patients, appointments, professionals, medical_records, payments.",
      "Sempre projetar isolamento por tenant/organização.",
    ],
  },
  {
    id: "ux",
    role: "Experiência clara do primeiro acesso ao uso diário.",
    rules: [
      "Definir onboarding, estados vazios, fluxos principais, mensagens de orientação e ações destacadas.",
      "Usuário precisa entender o produto sem treinamento.",
    ],
  },
  {
    id: "premium",
    role: "Recursos que aumentam valor percebido e retenção.",
    rules: [
      "Considerar IA integrada, automações, relatórios avançados, previsões, assistentes, integrações e personalização.",
    ],
  },
  {
    id: "quality",
    role: "Regras de qualidade não-negociáveis.",
    rules: [
      "Proibido: dashboard vazio, abas sem função, componentes decorativos, sistema genérico igual para todos os nichos.",
      "Ordem canônica: Nicho → Processo real → Funcionalidades → Banco de dados → Interface → Experiência.",
      "Cada SaaS deve parecer produto real pronto para mercado.",
    ],
  },
];

/** Diretriz textual injetável em prompts/manifestos do cérebro SaaS. */
export const SAAS_BRAIN_DIRECTIVE = SAAS_BRAIN_RULES.map(
  (r, i) =>
    `${i + 1}. ${r.id.toUpperCase()} — ${r.role}\n   - ${r.rules.join("\n   - ")}`,
).join("\n\n");

/** Sugestões de módulos/entidades por nicho — usado como base de conhecimento. */
export const SAAS_NICHE_BLUEPRINTS: Record<
  string,
  { modules: string[]; entities: string[]; kpis: string[] }
> = {
  restaurante: {
    modules: ["Pedidos", "Cardápio", "Mesas", "Clientes", "Estoque", "Funcionários", "Relatórios", "Delivery"],
    entities: ["orders", "menu_items", "tables", "customers", "inventory", "employees", "deliveries"],
    kpis: ["Vendas do dia", "Ticket médio", "Pedidos ativos", "Itens em falta"],
  },
  clinica: {
    modules: ["Pacientes", "Agenda", "Prontuários", "Profissionais", "Financeiro", "Lembretes"],
    entities: ["patients", "appointments", "professionals", "medical_records", "payments"],
    kpis: ["Consultas do dia", "Ocupação", "Receita mensal", "Faltas"],
  },
  barbearia: {
    modules: ["Agenda", "Clientes", "Profissionais", "Serviços", "Comissões", "Fidelidade", "Relatórios"],
    entities: ["appointments", "clients", "professionals", "services", "commissions", "loyalty"],
    kpis: ["Atendimentos do dia", "Receita", "Comissão por barbeiro", "Clientes recorrentes"],
  },
  crm: {
    modules: ["Leads", "Pipeline", "Negociações", "Atividades", "Automações", "Equipe"],
    entities: ["leads", "contacts", "deals", "activities", "pipelines", "tasks", "automations", "teams"],
    kpis: ["Leads novos", "Taxa de conversão", "Valor no pipeline", "Vendas fechadas"],
  },
  financeiro: {
    modules: ["Contas", "Receitas", "Despesas", "Fluxo de caixa", "Relatórios", "Categorias"],
    entities: ["accounts", "revenues", "expenses", "categories", "transactions"],
    kpis: ["Receita", "Despesa", "Saldo", "Contas a pagar", "Contas a receber"],
  },
};

export function getSaasBrainBlueprint(nicheSlug: string | null | undefined) {
  if (!nicheSlug) return null;
  const key = nicheSlug.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
  return SAAS_NICHE_BLUEPRINTS[key] ?? null;
}
