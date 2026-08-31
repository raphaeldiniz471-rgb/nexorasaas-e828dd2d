/**
 * NEXORA — APPLICATION SPECIFICATION ENGINE (Fase 9).
 * Converte o prompt do usuário em uma especificação estruturada de APLICATIVO.
 * Nunca abre entrevista: quando faltar informação, aplica defaults técnicos seguros.
 */

export type ApplicationRlsMode = "user_isolation" | "tenant_isolation" | "public_read";

export type ApplicationEntity = {
  name: string;
  fields: { name: string; type: string }[];
  ownership: "user" | "tenant" | "public";
};

export type ApplicationSpecification = {
  appName: string;
  description: string;
  targetUsers: string[];
  platform: "web" | "web-responsive" | "mobile-web";
  screens: string[];
  navigation: string[];
  modules: string[];
  features: string[];
  entities: ApplicationEntity[];
  database: { entities: string[]; rlsMode: ApplicationRlsMode };
  authentication: { required: boolean; providers: string[] };
  roles: string[];
  permissions: string[];
  businessRules: string[];
  notifications: boolean;
  integrations: string[];
  apis: string[];
  designSystem: { tokens: boolean; theme: "light" | "dark" | "system" };
  responsiveBehavior: "mobile-first";
  offlineRequirements: boolean;
  analytics: boolean;
  ai: { enabled: boolean };
  multiTenant: boolean;
  securityRequirements: string[];
  deploymentRequirements: string[];
};

function norm(s: string): string {
  return (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function extractAppName(prompt: string): string {
  const m = prompt.match(/chamado\s+([A-Za-z0-9][\w-]*)/i) || prompt.match(/\b(?:app|aplicativo)\s+([A-Z][\w-]{2,})/);
  return (m?.[1] || "Aplicativo").trim();
}

const STOP = new Set(["aplicativo", "sistema"]);

/** Deriva entidades reais do prompt (sem inflar com tabelas de SaaS). */
function deriveEntities(prompt: string, multiTenant: boolean): ApplicationEntity[] {
  const p = norm(prompt);
  const own: ApplicationEntity["ownership"] = multiTenant ? "tenant" : "user";
  const out: ApplicationEntity[] = [];
  const add = (name: string, fields: [string, string][]) =>
    out.push({ name, ownership: own, fields: fields.map(([n, t]) => ({ name: n, type: t })) });

  if (/tarefa|task|todo|afazer/.test(p)) add("tasks", [["title", "text"], ["done", "boolean"], ["due_date", "date"], ["priority", "text"]]);
  if (/categoria|category|etiqueta|tag|financ|despesa|receita|gasto/.test(p)) add("categories", [["name", "text"], ["color", "text"]]);
  if (/financ|despesa|receita|gasto/.test(p)) add("transactions", [["description", "text"], ["amount", "numeric"], ["kind", "text"], ["occurred_at", "date"]]);
  if (/nota|anota|note/.test(p)) add("notes", [["title", "text"], ["content", "text"]]);
  if (/treino|academia|workout/.test(p)) add("workouts", [["name", "text"], ["scheduled_at", "timestamptz"]]);
  if (/agenda|evento|compromisso/.test(p)) add("events", [["title", "text"], ["starts_at", "timestamptz"]]);
  if (/habito|habit/.test(p)) add("habits", [["name", "text"], ["streak", "integer"]]);

  // Nichos de serviço (barbearia, salão, clínica, estética, oficina, petshop, estúdio)
  if (/barbearia|barbeiro|salao|cabelereiro|cabeleireiro|clinica|consultorio|dentista|estetica|spa|petshop|pet shop|oficina|estudio de tatuagem|tatuagem|manicure/.test(p)) {
    if (!out.some((e) => e.name === "clients")) add("clients", [["name", "text"], ["phone", "text"], ["email", "text"], ["notes", "text"]]);
    add("services", [["name", "text"], ["price", "numeric"], ["duration_minutes", "integer"]]);
    add("professionals", [["name", "text"], ["role", "text"], ["phone", "text"]]);
    if (!out.some((e) => e.name === "appointments")) add("appointments", [["client_name", "text"], ["service", "text"], ["professional", "text"], ["scheduled_at", "timestamptz"], ["status", "text"], ["price", "numeric"]]);
  }
  // Restaurante / delivery
  if (/restaurante|lanchonete|pizzaria|delivery|cardapio|hamburgueria/.test(p)) {
    add("menu_items", [["name", "text"], ["description", "text"], ["price", "numeric"], ["category", "text"]]);
    add("orders", [["customer_name", "text"], ["items", "text"], ["total", "numeric"], ["status", "text"], ["created_at", "timestamptz"]]);
  }
  // Loja / estoque
  if (/loja|ecommerce|e-commerce|estoque|produto|vendas/.test(p)) {
    add("products", [["name", "text"], ["sku", "text"], ["price", "numeric"], ["stock", "integer"]]);
    if (!out.some((e) => e.name === "orders")) add("orders", [["customer_name", "text"], ["total", "numeric"], ["status", "text"]]);
  }

  // Módulo de agendamento: disponibilidade + bloqueios (necessário p/ checagem de conflitos)
  if (out.some((e) => e.name === "appointments")) {
    add("business_hours", [["weekday", "integer"], ["opens_at", "text"], ["closes_at", "text"], ["slot_minutes", "integer"], ["professional", "text"]]);
    add("time_blocks", [["reason", "text"], ["starts_at", "timestamptz"], ["ends_at", "timestamptz"], ["professional", "text"]]);
  }


  if (!out.length) add("items", [["title", "text"], ["notes", "text"]]);
  return out.filter((e) => !STOP.has(e.name));
}

/** Regras de negócio do módulo de agendamento (conflitos, confirmação, slots). */
function bookingRules(): string[] {
  return [
    "Horários disponíveis são calculados a partir de business_hours (dia da semana, abertura, fechamento e slot_minutes).",
    "Slots ocupados por appointments com status agendado/confirmado são removidos da lista de horários disponíveis.",
    "Slots dentro de um time_block (folga, almoço, feriado) são removidos da lista de horários disponíveis.",
    "Antes de criar ou remarcar um agendamento, o servidor valida conflito: nenhum outro appointment do mesmo profissional pode sobrepor o intervalo [scheduled_at, scheduled_at + duração do serviço).",
    "Conflito detectado retorna erro 'HORARIO_INDISPONIVEL' e o agendamento não é gravado.",
    "Agendamento nasce com status 'agendado' e pode ser confirmado, concluído, cancelado ou marcado como falta (no-show).",
    "Duração do agendamento vem de services.duration_minutes; o preço é copiado do serviço no momento da criação.",
    "Não é permitido agendar em data/hora no passado.",
  ];
}

export function runApplicationSpecification(prompt: string, hints?: Record<string, unknown>): ApplicationSpecification {
  const p = norm(prompt);
  const multiTenant = /multi[-\s]*tenant|varias?\s+empresas|equipes?\s+separadas|organizac(ao|oes)/.test(p);
  const ai = /\b(ia|inteligencia artificial|ai|gpt|llm|chatbot)\b/.test(p);
  const auth = !/sem\s+login|sem\s+autenticacao/.test(p);
  const entities = deriveEntities(prompt, multiTenant);
  const hasBooking = entities.some((e) => e.name === "appointments");
  const notifications = /notifica|lembrete|alerta/.test(p) || hasBooking;
  const analytics = /relatorio|analytics|estatistica|grafico/.test(p) || hasBooking;

  const screens = ["dashboard", ...entities.map((e) => `${e.name}-list`), ...entities.map((e) => `${e.name}-form`), "perfil", "login", "signup", "recover-password"];
  if (analytics) screens.push("relatorios");
  if (hasBooking) screens.push("agenda", "disponibilidade", "novo-agendamento");

  return {
    appName: (hints?.["appName"] as string) || extractAppName(prompt),
    description: prompt.trim().slice(0, 500),
    targetUsers: multiTenant ? ["membro da equipe", "administrador"] : ["usuário final"],
    platform: "web-responsive",
    screens,
    navigation: [...(hasBooking ? ["dashboard", "agenda"] : ["dashboard"]), ...entities.map((e) => e.name), "perfil"],
    modules: [...entities.map((e) => e.name), ...(hasBooking ? ["booking"] : [])],
    features: [
      "autenticação por e-mail",
      ...entities.map((e) => `CRUD de ${e.name}`),
      ...(hasBooking
        ? [
            "calendário de agendamentos (dia/semana/mês)",
            "cálculo de horários disponíveis por profissional e serviço",
            "checagem de conflitos no servidor antes de gravar",
            "confirmação, remarcação, cancelamento e no-show",
            "bloqueios de agenda (folgas, almoço, feriados)",
            "lembrete de agendamento para o cliente",
          ]
        : []),
      ...(notifications ? ["notificações"] : []),
      ...(analytics ? ["relatórios"] : []),
    ],
    entities,
    database: { entities: entities.map((e) => e.name), rlsMode: multiTenant ? "tenant_isolation" : "user_isolation" },
    authentication: { required: auth, providers: ["email"] },
    roles: multiTenant ? ["owner", "member"] : ["user"],
    permissions: entities.map((e) => `${e.name}:crud:own`),
    businessRules: [
      ...entities.map((e) => `Cada registro de ${e.name} pertence ao usuário autenticado.`),
      ...(hasBooking ? bookingRules() : []),
    ],

    notifications,
    integrations: [],
    apis: entities.map((e) => `/${e.name}`),
    designSystem: { tokens: true, theme: "system" },
    responsiveBehavior: "mobile-first",
    offlineRequirements: false,
    analytics,
    ai: { enabled: ai },
    multiTenant,
    securityRequirements: [
      "RLS habilitado em todas as tabelas",
      multiTenant ? "isolamento por tenant_id" : "isolamento por auth.uid()",
    ],
    deploymentRequirements: ["typecheck", "build", "health check"],
  };
}
