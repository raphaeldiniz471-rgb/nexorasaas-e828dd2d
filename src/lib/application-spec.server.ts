/**
 * NEXORA — APPLICATION SPECIFICATION ENGINE (Fase 9).
 * Converte o prompt do usuário em uma especificação estruturada de APLICATIVO.
 * Nunca abre entrevista: quando faltar informação, aplica defaults técnicos seguros.
 */

import type { RequirementsContract } from "./requirements/contract";
import { runRequirementsAgentSync } from "./requirements/requirements-agent.server";
import { extractNegations, normalizeText } from "./requirements/requirements-analyzer";
import { CONCEPTS } from "./requirements/concept-lexicon";
import { identitySegment, looksLikePromptSentence, looksLikeRequirement, stripRequirementWords, extractExplicitBrandName } from "./prompt-segmentation";
import { extractBrandIdentity } from "./brand-identity";

/** Conceitos negados pelo usuário ("sem X", "não quero X") — nunca entram na spec. */
function negatedNames(prompt: string): Set<string> {
  const terms = extractNegations(prompt).map((t) => normalizeText(t));
  const out = new Set<string>();
  for (const c of CONCEPTS) if (terms.some((t) => c.terms.test(t))) out.add(c.canonical);
  return out;
}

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
  /** Contrato de requisitos que originou esta especificação (SSOT). */
  requirementsContract?: RequirementsContract;
};

function norm(s: string): string {
  return (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function titleCase(s: string): string {
  return s
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .map((w) => w.charAt(0).toLocaleUpperCase("pt-BR") + w.slice(1).toLocaleLowerCase("pt-BR"))
    .join(" ");
}

const NAME_STOP = /^(com|para|que|onde|meu|minha|nova|novo|de|do|da|e|em|sem|dos|das|no|na|tem|usando|app|aplicativo|sistema|site)$/i;

/** Nome do negócio dito no prompt ("barbearia do Zé", "salão Bella Vita"). */
function businessNameFromPrompt(prompt: string): string | null {
  // Nome declarado pelo usuário ("deve se chamar X") vence tudo.
  const declared = extractExplicitBrandName(prompt || "");
  if (declared) return declared; // regra 29: escrita preservada
  const identity = extractBrandIdentity(prompt || "");
  if (identity.explicit) return identity.name;
  const quotedAnywhere = (prompt || "").match(/["“'']([^"”'']{2,40})["”'']/)?.[1]?.trim();
  if (quotedAnywhere && !looksLikeRequirement(quotedAnywhere)) return titleCase(quotedAnywhere);

  // Exigências ("com agendamento", "que tenha estoque") nunca viram nome.
  const raw = identitySegment(prompt || "") || (prompt || "").replace(/\s+/g, " ").trim();
  const quoted = raw.match(/["“'']([^"”'']{2,40})["”'']/);
  if (quoted?.[1]) return titleCase(quoted[1]);
  const m = raw.match(
    /\b(?:barbearia|salao|salão|clinica|clínica|consultorio|consultório|petshop|pet shop|oficina|academia|estudio|estúdio|loja|restaurante|escola|hotel|pousada)\s+(?:do|da|de|dos|das)?\s*((?:\p{L}+)(?:\s+\p{L}+)?)/iu,
  );
  if (!m?.[1]) return null;
  const tokens = m[1].split(" ");
  if (NAME_STOP.test(tokens[0]!)) return null;
  const kept = tokens.filter((t) => !NAME_STOP.test(t));
  if (!kept.length) return null;
  const candidate = kept.join(" ");
  if (looksLikeRequirement(candidate)) return null;
  const cleaned = stripRequirementWords(candidate) || candidate;
  if (looksLikePromptSentence(cleaned)) return null;
  return titleCase(cleaned);
}



function extractAppName(prompt: string): string {
  const declared = extractExplicitBrandName(prompt);
  if (declared) return declared;
  const m = prompt.match(/(?:chamado|chamada|nome(?:ado)?)[\s:]+["“']?([A-Za-z0-9][\w-]*)/i);
  if (m?.[1]) return m[1].trim();
  const business = businessNameFromPrompt(prompt);
  const p = norm(prompt);
  if (business) {
    if (/barbearia|barbeiro/.test(p)) return `Barbearia ${business}`;
    if (/salao|cabeleireiro|estetica|manicure/.test(p)) return `Studio ${business}`;
    if (/clinica|consultorio|dentista|medic/.test(p)) return `Clínica ${business}`;
    return business;
  }
  if (/barbearia|barbeiro/.test(p)) return "BarberFlow";
  if (/salao|cabeleireiro|estetica|manicure/.test(p)) return "Agenda Studio";
  if (/clinica|consultorio|dentista|medic|fisioterap|psicolog|nutricion/.test(p)) return "Agenda Clínica";
  if (/academia|gym|crossfit|pilates/.test(p)) return "FitControl";
  if (/escola|colegio|curso/.test(p)) return "EduControl";
  return "Meu Aplicativo";
}

/** Descrição derivada do prompt: nicho + módulos realmente pedidos. */
function applicationDescription(prompt: string, extras: string[] = []): string {
  const p = norm(prompt);
  const base = /barbearia|barbeiro/.test(p)
    ? "Gestão da barbearia e agendamento online para clientes"
    : /salao|cabeleireiro|estetica|manicure/.test(p)
      ? "Operação do estúdio, serviços, profissionais e agendamentos"
      : /clinica|consultorio|dentista|medic/.test(p)
        ? "Agenda, pacientes, profissionais e atendimentos com acesso por perfil"
        : "Aplicativo operacional com dados próprios, acesso seguro e fluxos completos";
  return extras.length ? `${base}, com ${extras.join(", ")}.` : `${base}.`;
}


const STOP = new Set(["aplicativo", "sistema"]);

type PromptModule = { id: string; label: string; test: RegExp; entities: [string, [string, string][]][] };

/** Módulos opcionais: só entram quando o prompt do usuário pede. */
const PROMPT_MODULES: PromptModule[] = [
  { id: "loyalty", label: "programa de fidelidade", test: /fidelidade|pontos|cashback|recompensa/, entities: [["loyalty_points", [["client_name", "text"], ["points", "integer"], ["updated_at", "timestamptz"]]]] },
  { id: "inventory", label: "controle de estoque", test: /estoque|inventario|produto/, entities: [["products", [["name", "text"], ["sku", "text"], ["price", "numeric"], ["stock", "integer"]]]] },
  { id: "finance", label: "controle de caixa", test: /caixa|financeiro|faturamento|receita|despesa/, entities: [["cash_entries", [["description", "text"], ["amount", "numeric"], ["kind", "text"], ["occurred_at", "date"]]]] },
  { id: "commission", label: "comissão de profissionais", test: /comissao|comissoes/, entities: [["commissions", [["professional_name", "text"], ["percentage", "numeric"], ["period", "text"], ["total", "numeric"]]]] },
  { id: "reviews", label: "avaliações de clientes", test: /avaliac|review|nota do cliente|feedback/, entities: [["reviews", [["client_name", "text"], ["rating", "integer"], ["comment", "text"], ["created_at", "timestamptz"]]]] },
  { id: "packages", label: "pacotes e planos", test: /pacote|plano mensal|assinatura|mensalidade/, entities: [["packages", [["name", "text"], ["price", "numeric"], ["sessions", "integer"], ["validity_days", "integer"]]]] },
  { id: "coupons", label: "cupons e promoções", test: /cupom|promoc|desconto/, entities: [["coupons", [["code", "text"], ["discount", "numeric"], ["expires_at", "date"], ["active", "boolean"]]]] },
  { id: "waitlist", label: "lista de espera", test: /lista de espera|fila de espera|encaixe/, entities: [["waitlist", [["client_name", "text"], ["phone", "text"], ["desired_at", "timestamptz"], ["status", "text"]]]] },
];

function promptModules(p: string): PromptModule[] {
  return PROMPT_MODULES.filter((m) => m.test.test(p));
}


/** Deriva entidades reais do prompt (sem inflar com tabelas de SaaS). */
function deriveEntities(prompt: string, multiTenant: boolean): ApplicationEntity[] {
  const p = norm(prompt);
  const own: ApplicationEntity["ownership"] = multiTenant ? "tenant" : "user";
  const out: ApplicationEntity[] = [];
  const add = (name: string, fields: [string, string][]) => {
    if (out.some((e) => e.name === name)) return;
    out.push({ name, ownership: own, fields: fields.map(([n, t]) => ({ name: n, type: t })) });
  };
  const drop = (name: string) => {
    const i = out.findIndex((e) => e.name === name);
    if (i >= 0) out.splice(i, 1);
  };

  if (/tarefa|task|todo|afazer/.test(p)) add("tasks", [["title", "text"], ["done", "boolean"], ["due_date", "date"], ["priority", "text"]]);
  if (/categoria|category|etiqueta|tag|financ|despesa|receita|gasto/.test(p)) add("categories", [["name", "text"], ["color", "text"]]);
  if (/financ|despesa|receita|gasto/.test(p)) add("transactions", [["description", "text"], ["amount", "numeric"], ["kind", "text"], ["occurred_at", "date"]]);
  if (/nota|anota|note/.test(p)) add("notes", [["title", "text"], ["content", "text"]]);
  if (/agenda|evento|compromisso/.test(p)) add("events", [["title", "text"], ["starts_at", "timestamptz"]]);
  if (/habito|habit/.test(p)) add("habits", [["name", "text"], ["streak", "integer"]]);

  // Nichos de serviço (barbearia, salão, clínica, estética, oficina, petshop, estúdio)
  if (/barbearia|barbeiro|salao|cabelereiro|cabeleireiro|clinica|consultorio|dentista|medic|estetica|spa|petshop|pet shop|oficina|mecanic|estudio de tatuagem|tatuagem|manicure|fisioterap|psicolog|nutricion/.test(p)) {
    add("clients", [["name", "text"], ["phone", "text"], ["email", "text"], ["notes", "text"]]);
    add("services", [["name", "text"], ["price", "numeric"], ["duration_minutes", "integer"]]);
    add("professionals", [["name", "text"], ["role", "text"], ["phone", "text"]]);
    add("appointments", [["client_id", "ref:clients"], ["service_id", "ref:services"], ["professional_id", "ref:professionals"], ["scheduled_at", "timestamptz"], ["duration_minutes", "integer"], ["status", "text"], ["price", "numeric"]]);
  }
  // Academia / estúdio fitness
  if (/academia|gym|crossfit|personal|treino|workout|pilates/.test(p)) {
    add("students", [["name", "text"], ["phone", "text"], ["plan", "text"], ["status", "text"]]);
    add("workouts", [["name", "text"], ["focus", "text"], ["scheduled_at", "timestamptz"]]);
    add("exercises", [["name", "text"], ["muscle_group", "text"], ["sets", "integer"], ["reps", "integer"]]);
    add("plans", [["name", "text"], ["price", "numeric"], ["duration_days", "integer"]]);
    add("checkins", [["student_name", "text"], ["checked_at", "timestamptz"]]);
  }
  // Escola / curso
  if (/escola|colegio|curso|aula|professor|aluno|educac|ensino/.test(p)) {
    drop("notes");
    add("students", [["name", "text"], ["guardian", "text"], ["phone", "text"], ["status", "text"]]);
    add("classes", [["name", "text"], ["teacher", "text"], ["schedule", "text"]]);
    add("grades", [["student_name", "text"], ["subject", "text"], ["score", "numeric"], ["term", "text"]]);
    add("attendance", [["student_name", "text"], ["date", "date"], ["present", "boolean"]]);
  }
  // Imobiliária
  if (/imobiliaria|imovel|imoveis|aluguel|locacao|corretor/.test(p)) {
    add("properties", [["title", "text"], ["address", "text"], ["price", "numeric"], ["bedrooms", "integer"], ["status", "text"]]);
    add("leads", [["name", "text"], ["phone", "text"], ["interest", "text"], ["status", "text"]]);
    add("visits", [["property", "text"], ["client_name", "text"], ["scheduled_at", "timestamptz"], ["status", "text"]]);
    add("contracts", [["property", "text"], ["client_name", "text"], ["value", "numeric"], ["starts_at", "date"], ["ends_at", "date"]]);
  }
  // Hotel / pousada
  if (/hotel|pousada|hostel|hospedagem|reserva de quarto/.test(p)) {
    add("rooms", [["name", "text"], ["type", "text"], ["price", "numeric"], ["capacity", "integer"]]);
    add("guests", [["name", "text"], ["document", "text"], ["phone", "text"]]);
    add("reservations", [["guest_name", "text"], ["room", "text"], ["check_in", "date"], ["check_out", "date"], ["status", "text"]]);
  }
  // Eventos
  if (/evento|festa|casamento|buffet|congresso/.test(p)) {
    add("events", [["title", "text"], ["starts_at", "timestamptz"], ["location", "text"], ["capacity", "integer"]]);
    add("guests", [["name", "text"], ["email", "text"], ["confirmed", "boolean"]]);
    add("tickets", [["event", "text"], ["holder", "text"], ["price", "numeric"], ["status", "text"]]);
  }
  // Restaurante / delivery
  if (/restaurante|lanchonete|pizzaria|delivery|cardapio|hamburgueria|marmita/.test(p)) {
    add("menu_items", [["name", "text"], ["description", "text"], ["price", "numeric"], ["category", "text"]]);
    add("orders", [["customer_name", "text"], ["items", "text"], ["total", "numeric"], ["status", "text"], ["created_at", "timestamptz"]]);
    add("customers", [["name", "text"], ["phone", "text"], ["address", "text"]]);
  }
  // Loja / estoque
  if (/loja|ecommerce|e-commerce|estoque|produto|vendas|mercad/.test(p)) {
    add("products", [["name", "text"], ["sku", "text"], ["price", "numeric"], ["stock", "integer"]]);
    add("orders", [["customer_name", "text"], ["total", "numeric"], ["status", "text"]]);
    add("customers", [["name", "text"], ["phone", "text"], ["email", "text"]]);
  }
  // CRM / serviços profissionais (advocacia, contabilidade, freelancer, agência)
  if (/advocacia|advogad|juridic|contabil|contador|freelanc|agencia|consultoria|crm/.test(p)) {
    add("clients", [["name", "text"], ["document", "text"], ["phone", "text"], ["email", "text"]]);
    add("projects", [["title", "text"], ["client_name", "text"], ["status", "text"], ["value", "numeric"], ["deadline", "date"]]);
    add("invoices", [["client_name", "text"], ["amount", "numeric"], ["due_date", "date"], ["status", "text"]]);
  }

  // Módulos extras pedidos explicitamente no prompt (moldam o app além do nicho).
  for (const mod of promptModules(p)) {
    for (const [name, fields] of mod.entities) add(name, fields);
  }

  // Módulo de agendamento: disponibilidade + bloqueios (necessário p/ checagem de conflitos)

  if (out.some((e) => e.name === "appointments")) {
    add("business_hours", [["weekday", "integer"], ["opens_at", "text"], ["closes_at", "text"], ["slot_minutes", "integer"], ["professional_id", "ref:professionals"]]);
    add("time_blocks", [["reason", "text"], ["starts_at", "timestamptz"], ["ends_at", "timestamptz"], ["professional_id", "ref:professionals"]]);
  }

  // Baseline mínimo quando o prompt é genérico: 3 entidades operáveis reais.
  if (!out.length) {
    add("records", [["title", "text"], ["description", "text"], ["status", "text"], ["due_date", "date"]]);
    add("contacts", [["name", "text"], ["phone", "text"], ["email", "text"]]);
    add("categories", [["name", "text"], ["color", "text"]]);
  }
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

/**
 * Fonte de verdade: RequirementsContract (Requirements Agent V1).
 * O léxico de nichos acima permanece apenas como fallback/contexto quando o
 * agente não identifica nada além do baseline genérico.
 */
export function runApplicationSpecification(prompt: string, hints?: Record<string, unknown>): ApplicationSpecification {
  const p = norm(prompt);
  const requirements =
    (hints?.["requirements"] as RequirementsContract | undefined) ?? runRequirementsAgentSync(prompt, "spec").contract;

  const multiTenant = requirements.dataRequirements.tenantIsolation === "required";
  const own: ApplicationEntity["ownership"] = multiTenant ? "tenant" : "user";
  const ai = /\b(ia|inteligencia artificial|ai|gpt|llm|chatbot)\b/.test(p);

  let entities: ApplicationEntity[] = requirements.entities.map((e) => ({
    name: e.name,
    ownership: own,
    fields: e.fields.map((f) => ({ name: f.name, type: f.type })),
  }));

  // Fallback de contexto: agente não encontrou conceitos → léxico legado.
  if (entities.length <= 1 && entities[0]?.name === "records") {
    const legacy = deriveEntities(prompt, multiTenant);
    if (legacy.length) entities = legacy;
  }

  // FIDELIDADE AO PROMPT: nada que o usuário negou sobrevive, venha do agente
  // de requisitos ou do léxico legado.
  const denied = negatedNames(prompt);
  if (denied.size) {
    const kept = entities.filter((e) => !denied.has(e.name));
    if (kept.length) entities = kept;
  }

  const mods = promptModules(p).filter((m) => m.entities.every(([name]) => !denied.has(name)));
  const hasBooking = entities.some((e) => e.name === "appointments");
  const notifications = requirements.notifications.length > 0;
  const analytics = requirements.screens.some((s) => s.screenId === "reports");

  const screens = [
    "dashboard",
    ...entities.map((e) => `${e.name}-list`),
    ...entities.map((e) => `${e.name}-form`),
    "perfil",
    "login",
    "signup",
    "recover-password",
  ];
  if (analytics) screens.push("relatorios");
  if (hasBooking) screens.push("agenda", "disponibilidade", "novo-agendamento");

  const roles = requirements.roles.map((r) => r.role);

  return {
    appName: (hints?.["appName"] as string) || extractAppName(prompt),
    description: applicationDescription(prompt, mods.map((m) => m.label)),
    targetUsers: requirements.product.targetUsers.length ? requirements.product.targetUsers : ["usuário final"],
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
      ...mods.map((m) => m.label),
      ...(notifications ? ["notificações"] : []),
      ...(analytics ? ["relatórios"] : []),
    ],
    entities,
    database: { entities: entities.map((e) => e.name), rlsMode: multiTenant ? "tenant_isolation" : "user_isolation" },
    authentication: {
      required: requirements.authentication.required,
      providers: requirements.authentication.strategies.filter((s) => s !== "unresolved").length
        ? requirements.authentication.strategies.filter((s) => s !== "unresolved")
        : ["email"],
    },
    roles: roles.length ? roles : ["user"],
    permissions: requirements.permissions.length
      ? requirements.permissions.filter((perm) => perm.roles.length).map((perm) => `${perm.roles.join("|")}:${perm.permission}`)
      : entities.map((e) => `${e.name}:crud:own`),
    businessRules: [
      ...requirements.businessRules.map((r) => r.description),
      ...(hasBooking ? bookingRules() : []),
    ],
    notifications,
    integrations: requirements.integrations.map((i) => i.provider),
    apis: entities.map((e) => `/${e.name}`),
    designSystem: { tokens: true, theme: "system" },
    responsiveBehavior: "mobile-first",
    offlineRequirements: requirements.nonFunctionalRequirements.some((n) => n.category === "offline"),
    analytics,
    ai: { enabled: ai },
    multiTenant,
    securityRequirements: [
      "RLS habilitado em todas as tabelas",
      multiTenant ? "isolamento por tenant_id" : "isolamento por auth.uid()",
      ...requirements.nonFunctionalRequirements.filter((n) => n.category === "security").map((n) => n.statement),
    ],
    deploymentRequirements: ["typecheck", "build", "health check"],
    requirementsContract: requirements,
  };
}

