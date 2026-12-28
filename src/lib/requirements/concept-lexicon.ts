/**
 * NEXORA — CONCEPT LEXICON (camada determinística, NÃO é template de nicho).
 *
 * Não existe "if barbearia → template X". O que existe aqui é um vocabulário de
 * CONCEITOS DE NEGÓCIO (cliente, ordem de serviço, peça, turma, reserva...).
 * Qualquer domínio é montado combinando conceitos citados/implicados no prompt.
 * O LLM continua sendo a via principal; este léxico é o fallback determinístico
 * e o validador semântico da saída do modelo.
 */

export type ConceptField = { name: string; type: string; required?: boolean; unique?: boolean };

export type Concept = {
  /** Nome canônico da entidade (snake_case, plural). */
  canonical: string;
  description: string;
  /** Termos PT/EN que evidenciam o conceito no prompt. */
  terms: RegExp;
  fields: ConceptField[];
  /** Ciclo de vida (quando a entidade tem status). */
  lifecycle?: string[];
  /** Conceitos implicados quando este aparece (inferência, confiança MEDIUM). */
  implies?: string[];
  /** Referências a outras entidades quando ambas existem. */
  refs?: { field: string; to: string; required?: boolean }[];
};

const T = (name: string, type = "text", extra: Partial<ConceptField> = {}): ConceptField => ({ name, type, ...extra });

export const CONCEPTS: Concept[] = [
  {
    canonical: "clients",
    description: "Pessoa ou empresa atendida pelo negócio",
    terms: /\bclientes?\b|\bclients?\b|\bcustomers?\b|\bconsumidor|\bpacientes?\b|\bpatients?\b|\btutor(es)?\b/,
    fields: [T("name", "text", { required: true }), T("phone"), T("email", "text", { unique: true }), T("document"), T("notes")],
  },
  {
    canonical: "professionals",
    description: "Profissional que executa o serviço",
    terms: /\bprofissiona(l|is)\b|\bbarbeiro|\bcabeleireir|\bmedic[oa]|\bdentista|\bterapeut|\bstaff\b|\bprofessional/,
    fields: [T("name", "text", { required: true }), T("role"), T("phone"), T("commission_rate", "numeric")],
  },
  {
    canonical: "technicians",
    description: "Técnico responsável por execução em campo",
    terms: /\btecnic[oa]s?\b|\btécnic[oa]s?\b|\btechnicians?\b|\bmecanic[oa]s?\b/,
    fields: [T("name", "text", { required: true }), T("specialty"), T("phone"), T("active", "boolean")],
  },
  {
    canonical: "employees",
    description: "Funcionário da operação",
    terms: /\bfuncionari|\bcolaborador|\bemployees?\b|\bequipe\b/,
    fields: [T("name", "text", { required: true }), T("role"), T("email", "text", { unique: true })],
  },
  {
    canonical: "services",
    description: "Serviço oferecido, com preço e duração",
    terms: /\bservic[oç]|\bservices?\b|\bprocediment|\batendimento(s)? (de|do)\b/,
    fields: [T("name", "text", { required: true }), T("price", "numeric"), T("duration_minutes", "integer")],
  },
  {
    canonical: "appointments",
    description: "Agendamento de um serviço para um cliente",
    terms: /\bagendament|\bagenda\b|\bappointments?\b|\bmarcar hor|\bhorario marcado|\bconsultas?\b|\bbooking\b|\breserva de hor/,
    lifecycle: ["scheduled", "confirmed", "in_progress", "completed", "cancelled", "no_show"],
    implies: ["clients", "services"],
    refs: [
      { field: "client_id", to: "clients", required: true },
      { field: "service_id", to: "services", required: true },
      { field: "professional_id", to: "professionals" },
      { field: "technician_id", to: "technicians" },
    ],
    fields: [T("scheduled_at", "timestamptz", { required: true }), T("duration_minutes", "integer"), T("status", "text", { required: true }), T("price", "numeric")],
  },
  {
    canonical: "business_hours",
    description: "Janela de funcionamento usada para calcular horários livres",
    terms: /\bhorario de funcionament|\bexpediente\b|\bdisponibilidade\b|\bbusiness hours\b/,
    refs: [{ field: "professional_id", to: "professionals" }],
    fields: [T("weekday", "integer"), T("opens_at"), T("closes_at"), T("slot_minutes", "integer")],
  },
  {
    canonical: "time_blocks",
    description: "Bloqueio de agenda (folga, almoço, feriado)",
    terms: /\bbloqueio|\bfolga|\bferiado|\bintervalo de almoc/,
    refs: [{ field: "professional_id", to: "technicians" }],
    fields: [T("reason"), T("starts_at", "timestamptz"), T("ends_at", "timestamptz")],
  },
  {
    canonical: "work_orders",
    description: "Ordem de serviço executada por um técnico",
    terms: /\bordens? de servic|\bordem de servic|\bo\.?s\.?\b|\bwork ?orders?\b|\bchamados?\b|\bmanutenc/,
    lifecycle: ["pending", "assigned", "in_progress", "completed", "closed"],
    implies: ["technicians", "clients"],
    refs: [
      { field: "customer_id", to: "clients" },
      { field: "equipment_id", to: "equipment" },
      { field: "technician_id", to: "technicians" },
    ],
    fields: [
      T("title", "text", { required: true }),
      T("description"),
      T("status", "text", { required: true }),
      T("opened_at", "timestamptz"),
      T("closed_at", "timestamptz"),
      T("total_cost", "numeric"),
    ],
  },
  {
    canonical: "equipment",
    description: "Equipamento/ativo atendido pelo serviço",
    terms: /\bequipament|\bmaquin|\bativos?\b|\bequipments?\b|\bassets?\b/,
    refs: [{ field: "customer_id", to: "clients" }],
    fields: [T("name", "text", { required: true }), T("serial_number", "text", { unique: true }), T("model"), T("location"), T("last_maintenance_at", "date")],
  },
  {
    canonical: "parts",
    description: "Peça ou insumo consumido na execução",
    terms: /\bpec[aã]s?\b|\bpeç[aã]s?\b|\bparts?\b|\binsumos?\b|\bcomponentes?\b/,
    fields: [T("name", "text", { required: true }), T("sku", "text", { unique: true }), T("unit_cost", "numeric"), T("stock", "integer")],
  },
  {
    canonical: "work_order_parts",
    description: "Peças utilizadas em uma ordem de serviço",
    terms: /\bpec[aã]s utilizad|\bpeç[aã]s utilizad|\bconsumo de pec|\bparts used\b/,
    refs: [
      { field: "work_order_id", to: "work_orders", required: true },
      { field: "part_id", to: "parts", required: true },
    ],
    fields: [T("quantity", "integer", { required: true }), T("unit_cost", "numeric"), T("total_cost", "numeric")],
  },
  {
    canonical: "costs",
    description: "Custo lançado na operação",
    terms: /\bcustos?\b|\bcosts?\b|\bdespesas?\b/,
    refs: [{ field: "work_order_id", to: "work_orders" }],
    fields: [T("description"), T("amount", "numeric", { required: true }), T("category"), T("occurred_at", "date")],
  },
  {
    canonical: "products",
    description: "Produto vendido ou controlado em estoque",
    terms: /\bprodutos?\b|\bproducts?\b|\bestoque\b|\binventario|\bmercadoria/,
    fields: [T("name", "text", { required: true }), T("sku", "text", { unique: true }), T("price", "numeric"), T("stock", "integer")],
  },
  {
    canonical: "orders",
    description: "Pedido de compra/venda",
    terms: /\bpedidos?\b|\borders?\b|\bvendas?\b|\bdelivery\b|\bcomandas?\b/,
    lifecycle: ["draft", "confirmed", "preparing", "delivered", "cancelled"],
    implies: ["clients"],
    refs: [{ field: "customer_id", to: "clients" }],
    fields: [T("total", "numeric"), T("status", "text", { required: true }), T("created_at", "timestamptz")],
  },
  {
    canonical: "menu_items",
    description: "Item de cardápio",
    terms: /\bcardapi|\bcardápi|\bmenu\b|\bpratos?\b/,
    fields: [T("name", "text", { required: true }), T("description"), T("price", "numeric"), T("category")],
  },
  {
    canonical: "tables",
    description: "Mesa do salão",
    terms: /\bmesas?\b|\bsalao do restaurante|\btables?\b/,
    fields: [T("number", "integer", { required: true }), T("seats", "integer"), T("status")],
  },
  {
    canonical: "pets",
    description: "Animal atendido",
    terms: /\bpets?\b|\banimais?\b|\banimal\b|\bcachorr|\bgat[oa]s?\b/,
    implies: ["clients"],
    refs: [{ field: "owner_id", to: "clients", required: true }],
    fields: [T("name", "text", { required: true }), T("species"), T("breed"), T("birth_date", "date")],
  },
  {
    canonical: "students",
    description: "Aluno matriculado",
    terms: /\balunos?\b|\bestudantes?\b|\bstudents?\b|\bmatricul/,
    fields: [T("name", "text", { required: true }), T("guardian"), T("phone"), T("status")],
  },
  {
    canonical: "classes",
    description: "Turma ou aula",
    terms: /\bturmas?\b|\baulas?\b|\bclasses\b|\bdisciplinas?\b/,
    implies: ["students"],
    fields: [T("name", "text", { required: true }), T("teacher"), T("schedule")],
  },
  {
    canonical: "grades",
    description: "Nota/avaliação escolar",
    terms: /\bnotas? escolar|\bboletim|\bavaliac(ao|oes) escolar|\bgrades\b/,
    refs: [{ field: "student_id", to: "students", required: true }],
    fields: [T("subject"), T("score", "numeric"), T("term")],
  },
  {
    canonical: "attendance",
    description: "Registro de presença",
    terms: /\bpresenc|\bfrequencia|\bchamada\b|\battendance\b|\bcheck-?in/,
    refs: [{ field: "student_id", to: "students" }],
    fields: [T("date", "date", { required: true }), T("present", "boolean")],
  },
  {
    canonical: "memberships",
    description: "Plano/assinatura do cliente",
    terms: /\bplanos?\b|\bmensalidade|\bassinatura|\bmembership/,
    implies: ["clients"],
    fields: [T("name", "text", { required: true }), T("price", "numeric"), T("duration_days", "integer")],
  },
  {
    canonical: "workouts",
    description: "Treino prescrito",
    terms: /\btreinos?\b|\bworkouts?\b|\bficha de treino/,
    implies: ["clients"],
    fields: [T("name", "text", { required: true }), T("focus"), T("scheduled_at", "timestamptz")],
  },
  {
    canonical: "properties",
    description: "Imóvel do portfólio",
    terms: /\bimove(l|is)\b|\bimóve(l|is)\b|\bapartament|\bcasas? para (alugar|vender)|\bproperties\b/,
    fields: [T("title", "text", { required: true }), T("address"), T("price", "numeric"), T("bedrooms", "integer"), T("status")],
  },
  {
    canonical: "leads",
    description: "Interessado ainda não convertido",
    terms: /\bleads?\b|\bprospect|\binteressad/,
    lifecycle: ["new", "contacted", "qualified", "won", "lost"],
    fields: [T("name", "text", { required: true }), T("phone"), T("interest"), T("status")],
  },
  {
    canonical: "visits",
    description: "Visita agendada a um imóvel/local",
    terms: /\bvisitas?\b|\bvisits?\b/,
    refs: [
      { field: "property_id", to: "properties" },
      { field: "client_id", to: "clients" },
    ],
    fields: [T("scheduled_at", "timestamptz", { required: true }), T("status")],
  },
  {
    canonical: "contracts",
    description: "Contrato firmado",
    terms: /\bcontratos?\b|\bcontracts?\b|\blocac(ao|oes)/,
    fields: [T("title"), T("value", "numeric"), T("starts_at", "date"), T("ends_at", "date"), T("status")],
  },
  {
    canonical: "reservations",
    description: "Reserva de acomodação",
    terms: /\breservas?\b|\bhospedagem|\bcheck-?out\b|\breservations?\b/,
    implies: ["clients"],
    lifecycle: ["booked", "checked_in", "checked_out", "cancelled"],
    refs: [{ field: "guest_id", to: "clients" }],
    fields: [T("check_in", "date", { required: true }), T("check_out", "date", { required: true }), T("status")],
  },
  {
    canonical: "rooms",
    description: "Quarto/espaço reservável",
    terms: /\bquartos?\b|\bsuites?\b|\brooms?\b|\bsalas?\b/,
    fields: [T("name", "text", { required: true }), T("type"), T("price", "numeric"), T("capacity", "integer")],
  },
  {
    canonical: "events",
    description: "Evento organizado",
    terms: /\beventos?\b|\bfestas?\b|\bcasament|\bcongress/,
    fields: [T("title", "text", { required: true }), T("starts_at", "timestamptz"), T("location"), T("capacity", "integer")],
  },
  {
    canonical: "tickets",
    description: "Ingresso ou chamado de suporte",
    terms: /\bingressos?\b|\btickets?\b/,
    lifecycle: ["open", "in_progress", "resolved", "closed"],
    fields: [T("title", "text", { required: true }), T("status"), T("price", "numeric")],
  },
  {
    canonical: "tasks",
    description: "Tarefa a executar",
    terms: /\btarefas?\b|\btasks?\b|\bto-?do\b|\bkanban\b/,
    lifecycle: ["todo", "in_progress", "done"],
    fields: [T("title", "text", { required: true }), T("status"), T("due_date", "date"), T("priority")],
  },
  {
    canonical: "categories",
    description: "Categoria usada para classificar registros",
    terms: /\bcategorias?\b|\bcategor(y|ies)\b|\bmarcadores?\b|\betiquetas?\b|\btags?\b/,
    fields: [T("name", "text", { required: true }), T("color"), T("description")],
  },
  {
    canonical: "projects",
    description: "Projeto entregue a um cliente",
    terms: /\bprojetos?\b|\bprojects?\b/,
    implies: ["clients"],
    refs: [{ field: "client_id", to: "clients" }],
    fields: [T("title", "text", { required: true }), T("status"), T("value", "numeric"), T("deadline", "date")],
  },
  {
    canonical: "invoices",
    description: "Cobrança emitida",
    terms: /\bfaturas?\b|\bnota fiscal|\bcobranc|\binvoices?\b|\bboletos?\b/,
    lifecycle: ["draft", "sent", "paid", "overdue", "cancelled"],
    refs: [{ field: "client_id", to: "clients" }],
    fields: [T("amount", "numeric", { required: true }), T("due_date", "date"), T("status")],
  },
  {
    canonical: "payments",
    description: "Pagamento recebido",
    terms: /\bpagamentos?\b|\bpayments?\b|\brecebiment/,
    fields: [T("amount", "numeric", { required: true }), T("method"), T("paid_at", "timestamptz"), T("status")],
  },
  {
    canonical: "transactions",
    description: "Lançamento financeiro",
    terms: /\bfinanceir|\breceitas?\b|\bfluxo de caixa|\bcaixa\b|\btransac/,
    fields: [T("description"), T("amount", "numeric", { required: true }), T("kind"), T("occurred_at", "date")],
  },
  {
    canonical: "commissions",
    description: "Comissão devida por serviço realizado",
    terms: /\bcomiss(ao|oes|ão|ões)\b|\bcommissions?\b/,
    fields: [T("percentage", "numeric"), T("total", "numeric"), T("period")],
  },
  {
    canonical: "loyalty_points",
    description: "Pontuação de fidelidade do cliente",
    terms: /\bfidelidade\b|\bpontos?\b|\bcashback\b|\bloyalty\b|\brecompensa/,
    implies: ["clients"],
    refs: [{ field: "client_id", to: "clients", required: true }],
    fields: [T("points", "integer", { required: true }), T("updated_at", "timestamptz")],
  },
  {
    canonical: "reviews",
    description: "Avaliação deixada pelo cliente",
    terms: /\bavaliac(ao|oes|ão|ões)\b|\breviews?\b|\bfeedback\b/,
    fields: [T("rating", "integer", { required: true }), T("comment"), T("created_at", "timestamptz")],
  },
  {
    canonical: "vehicles",
    description: "Veículo atendido",
    terms: /\bveicul|\bveíc|\bcarros?\b|\bmotos?\b|\bvehicles?\b|\bplacas?\b/,
    implies: ["clients"],
    refs: [{ field: "owner_id", to: "clients" }],
    fields: [T("plate", "text", { unique: true, required: true }), T("model"), T("year", "integer")],
  },
  {
    canonical: "deliveries",
    description: "Entrega/rota logística",
    terms: /\bentregas?\b|\bdeliveries\b|\brotas?\b|\bfretes?\b/,
    lifecycle: ["pending", "dispatched", "delivered", "failed"],
    fields: [T("address", "text", { required: true }), T("status"), T("scheduled_at", "timestamptz")],
  },
  {
    canonical: "suppliers",
    description: "Fornecedor de insumos",
    terms: /\bfornecedor|\bsuppliers?\b/,
    fields: [T("name", "text", { required: true }), T("document"), T("phone")],
  },
];

/** Sinônimos → canônico (normalização determinística). */
export const CANONICAL_ALIASES: Record<string, string> = {
  cliente: "clients",
  clientes: "clients",
  client: "clients",
  customer: "clients",
  customers: "clients",
  paciente: "clients",
  pacientes: "clients",
  patient: "clients",
  patients: "clients",
  profissional: "professionals",
  profissionais: "professionals",
  professional: "professionals",
  tecnico: "technicians",
  tecnicos: "technicians",
  technician: "technicians",
  servico: "services",
  servicos: "services",
  service: "services",
  agendamento: "appointments",
  agendamentos: "appointments",
  appointment: "appointments",
  ordem_de_servico: "work_orders",
  ordens_de_servico: "work_orders",
  work_order: "work_orders",
  workorder: "work_orders",
  peca: "parts",
  pecas: "parts",
  part: "parts",
  equipamento: "equipment",
  equipamentos: "equipment",
  equipments: "equipment",
  produto: "products",
  produtos: "products",
  product: "products",
  pedido: "orders",
  pedidos: "orders",
  order: "orders",
  aluno: "students",
  alunos: "students",
  student: "students",
  custo: "costs",
  custos: "costs",
  cost: "costs",
};

export const ACTOR_LEXICON: { role: string; terms: RegExp; description: string }[] = [
  { role: "admin", terms: /\badministrador|\badmin\b|\bgerente\b|\bdono\b|\bproprietari|\bowner\b/, description: "Administra o sistema, dados e relatórios" },
  { role: "technician", terms: /\btecnic|\btécnic|\bmecanic|\btechnician/, description: "Executa ordens de serviço atribuídas" },
  { role: "professional", terms: /\bprofissiona|\bbarbeiro|\bcabeleireir|\bmedic[oa]|\bdentista|\bterapeut/, description: "Executa atendimentos da agenda" },
  { role: "employee", terms: /\bfuncionari|\bcolaborador|\batendente|\brecepcion|\bequipe\b|\bemployee/, description: "Opera o dia a dia do negócio" },
  { role: "teacher", terms: /\bprofessor|\bteacher\b|\binstrutor/, description: "Conduz turmas e lança notas" },
  { role: "customer", terms: /\bcliente|\bcustomer|\baluno|\bpaciente|\bhospede|\bconsumidor/, description: "Consome os serviços do negócio" },
];
