/**
 * NEXORA — SEMANTIC SYSTEM GENERATOR (server-only).
 * Substitui o gerador baseado apenas em templates fixos por uma análise
 * semântica completa do prompt, gerando módulos, entidades, fluxos,
 * páginas, rotas, componentes, navegação e permissões automaticamente.
 *
 * Pipeline:
 *   Prompt
 *     → SemanticAnalyzer (categoria + nicho + objetivo + tipo de negócio)
 *     → IntentDetector (módulos explícitos + implícitos)
 *     → EntityComposer (entidades por módulo + relações)
 *     → FlowComposer (state machines + transições)
 *     → PermissionComposer (admin/manager/member/viewer)
 *     → PageComposer + RouteComposer + ComponentComposer + NavigationComposer
 *     → Validação e complementação automática
 */
import type { SystemSpec, SystemType } from "./system-spec.server";
import type { ProjectBlueprint } from "./project-blueprint-resolver";
import { resolveNicheBlueprint } from "./saas-niche-blueprints";


// Mapa: label PT do blueprint → ModuleKey(s) do engine local.
// Cobre todos os nichos suportados (academia, restaurante, barbearia, veterinária,
// marketplace...) para que módulos do ProjectBlueprint nunca se percam.
const BLUEPRINT_LABEL_TO_KEYS: Record<string, ReadonlyArray<string>> = {
  "clientes": ["customers"], "customers": ["customers"],
  "leads": ["contacts"], "contatos": ["contacts"], "contatos e leads": ["contacts", "customers"],
  "agenda": ["appointments", "calendar", "services"],
  "agendamentos": ["appointments", "calendar"],
  "servicos": ["services"], "serviços": ["services"],
  "profissionais": ["professionals"], "barbeiros": ["professionals"], "funcionarios": ["professionals"], "funcionários": ["professionals"], "equipe": ["professionals"], "colaboradores": ["professionals"],
  "financeiro": ["payments", "billing"], "pagamentos": ["payments"], "faturas": ["billing"], "receitas": ["payments", "billing"],
  "produtos": ["products", "inventory"], "catalogo": ["products"], "catálogo": ["products"],
  "pedidos": ["orders"], "carrinho": ["cart"], "estoque": ["inventory"],
  "assinaturas": ["subscriptions", "billing"], "planos": ["plans"],
  "relatorios": ["reports"], "relatórios": ["reports"],
  "dashboard": ["dashboard"], "dashboard operacional": ["dashboard"],
  "perfil": ["profile"], "configuracoes": ["settings"], "configurações": ["settings"],
  "notificacoes": ["notifications"], "notificações": ["notifications"],
  "mensagens": ["messages"], "chat": ["messages"], "conversas": ["messages"],
  "arquivos": ["files"], "documentos": ["files"], "midia": ["files"], "mídia": ["files"],
  "usuarios": ["users"], "usuários": ["users"],
  "auditoria": ["audit"],
  "permissoes": ["permissions"], "permissões": ["permissions"], "papeis": ["permissions"], "papéis": ["permissions"],
  // marketplace
  "vendedores": ["marketplace", "users"], "compradores": ["customers"],
  "avaliacoes": ["reports"], "avaliações": ["reports"],
};

// Mapa label PT do NicheBlueprint → nome canônico de entidade (snake_case).
// Usado para materializar módulos de nicho (Alunos, Treinos, Pets, Mesas...)
// como entidades reais no SystemSpec, mesmo quando não há key no MODULE_LIBRARY.
const NICHE_MODULE_TO_ENTITY: Record<string, string> = {
  // academia / fitness
  "alunos": "students", "treinos": "workouts", "exercicios": "exercises", "exercícios": "exercises",
  "planos": "memberships", "evolucao": "progress", "evolução": "progress",
  "professores": "trainers", "avaliacoes": "assessments", "avaliações": "assessments",
  // restaurante
  "cardapio": "menu", "cardápio": "menu", "mesas": "tables", "cozinha": "kitchen",
  "delivery": "deliveries",
  // veterinária
  "pets": "pets", "tutores": "owners", "clientes/tutores": "owners",
  "consultas": "consultations", "vacinacao": "vaccinations", "vacinação": "vaccinations",
  "prontuario": "medical_records", "prontuário": "medical_records",
  "exames": "exams", "cirurgias": "surgeries", "internacoes": "hospitalizations", "internações": "hospitalizations",
  "medicamentos": "medications",
  // marketplace
  "vendedores": "sellers", "compradores": "buyers", "avaliacoes_mp": "reviews",
  // barbearia / salão
  "servicos": "services", "serviços": "services",
};

function normLabel(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

function moduleKeysFromBlueprint(bp: ProjectBlueprint): string[] {
  const keys = new Set<string>();
  for (const mod of bp.modulos ?? []) {
    const n = normLabel(mod);
    const mapped = BLUEPRINT_LABEL_TO_KEYS[mod.toLowerCase().trim()] ?? BLUEPRINT_LABEL_TO_KEYS[n];
    if (mapped) mapped.forEach((k) => keys.add(k));
  }
  for (const ent of bp.entidades ?? []) {
    const n = normLabel(ent);
    if (BLUEPRINT_LABEL_TO_KEYS[n]) BLUEPRINT_LABEL_TO_KEYS[n].forEach((k) => keys.add(k));
  }
  return [...keys];
}

type FieldType = "string" | "text" | "number" | "boolean" | "date" | "image" | "url" | "json" | "ref";
type Field = { name: string; type: FieldType; required?: boolean; label?: string; ref?: string };
type Entity = { name: string; label?: string; fields: Field[]; relations?: Array<{ to: string; kind: "belongs_to" | "has_many" | "many_to_many" }> };
type StateMachine = { entity: string; machine: Array<{ name: string; label?: string; initial?: boolean; terminal?: boolean }> };
type Flow = { entity: string; from: string; to: string; trigger: string; action: Record<string, unknown> };
type Module = { name: string; label: string; description: string; icon: string; entities: string[]; routes: string[] };
type PageDef = { slug: string; title: string; type: "dashboard" | "list" | "detail" | "form" | "auth" | "settings" | "report" | "kanban" | "calendar" | "custom" | "landing"; module?: string; entity?: string; layout?: string; components: string[] };
type RouteDef = { path: string; page: string; auth: boolean; roles: string[] };
type ComponentDef = { name: string; kind: "sidebar" | "navbar" | "topbar" | "card" | "kpi" | "chart" | "table" | "form" | "modal" | "alert" | "toast" | "skeleton" | "search" | "filters" | "pagination" | "tabs" | "breadcrumb" | "empty_state"; module?: string };
type NavItem = { label: string; route: string; icon?: string; group?: string };

/* ============================================================
 * 1) SEMANTIC ANALYZER
 * ============================================================ */
const NICHE_HINTS: Array<{ k: RegExp; v: string }> = [
  { k: /(veterin[áa]ri|pet\s*shop|pets?|cachorr|gatos?|animais|vacinas?|prontu[áa]rio|cirurgias?|internações|internacoes)/i, v: "veterinária" },
  { k: /(saude|sa[úu]de|cl[íi]nic|hospital|consult[óo]rio|paciente)/i, v: "saúde" },
  { k: /(educa[çc][ãa]o|escola|curso|aluno|professor|ead)/i, v: "educação" },
  { k: /(financ|cont[áa]bil|banc[áa]rio|cr[ée]dito|emprestimo)/i, v: "financeiro" },
  { k: /(restaurante|delivery|food|cardapio|pedido\s*online)/i, v: "alimentação" },
  { k: /(im[óo]vel|imobili[áa]ri|aluguel|locacao|propriedade)/i, v: "imobiliário" },
  { k: /(advoc|jur[íi]dico|escritorio\s*de\s*advocacia|processo)/i, v: "jurídico" },
  { k: /(moda|roupa|vestu[áa]rio|boutique)/i, v: "moda" },
  { k: /(fitness|academia|treino|personal)/i, v: "fitness" },
  { k: /(beleza|salao|barbearia|estetic)/i, v: "beleza" },
  { k: /(log[íi]stica|frete|transporte|entrega)/i, v: "logística" },
];

function detectNiche(prompt: string): string {
  for (const h of NICHE_HINTS) if (h.k.test(prompt)) return h.v;
  return "";
}

const BRAND_POOLS: Record<string, string[]> = {
  saas: ["ClientFlow", "Operatta", "MetricDesk", "Nuvia CRM", "Operis", "Caliber"],
  ecommerce: ["Cartiva", "VitrineX", "PrimeLoja", "Stockly", "Shopara"],
  dashboard: ["DataPulse", "InsightOS", "MetricHub", "Clarity BI", "Beacon"],
  marketplace: ["MarketHub", "VendaMatriz", "SellerGrid", "TradeFlow", "Mercatto"],
  internal: ["NexoOps", "CoreDesk", "Gestor Pro", "FlowOffice", "Atlas Ops"],
  crm: ["Pipefy CRM", "DealForge", "ClientFlow", "Atlas CRM"],
  booking: ["Agendaê", "Bookly", "ScheduPro"],
};
function hashText(v: string) { let h = 0; for (let i = 0; i < v.length; i++) h = (h * 31 + v.charCodeAt(i)) >>> 0; return h; }
function extractBrandFromPrompt(prompt: string): string | null {
  // Respeita "Nome do negócio: "X"" / "Nome: X" / "Nome da loja: X" do briefing.
  const re = /Nome(?:\s+(?:do\s+neg[óo]cio|da\s+loja|da\s+plataforma|do\s+projeto|do\s+aplicativo|da\s+empresa|da\s+barbearia|da\s+cl[íi]nica|do\s+restaurante|do\s+blog|do\s+marketplace|do\s+crm|do\s+erp))?\s*:\s*"?([A-Za-zÀ-ÿ0-9][^\n"|]{1,60}?)"?\s*(?:\n|$|—|\.|,)/i;
  const m = prompt.match(re);
  if (m && m[1]) return m[1].trim().replace(/\s+/g, " ");
  const inline = prompt.match(/(?:^|\n)\s*-?\s*Nome\s+([A-Z][A-Za-zÀ-ÿ0-9]*(?:\s+[A-Z][A-Za-zÀ-ÿ0-9]*){0,3})\s*(?:\n|$)/);
  if (inline?.[1]) return inline[1].trim().replace(/\s+/g, " ");
  return null;
}
function pickBrand(prompt: string, category: string) {
  const explicit = extractBrandFromPrompt(prompt);
  if (explicit) return explicit;
  const pool = BRAND_POOLS[category] ?? BRAND_POOLS.saas;
  return pool[hashText(`${category}:${prompt}`) % pool.length];
}

function goalFor(systemType: string, niche: string): string {
  if (niche === "veterinária") return "Gerenciar clínicas veterinárias com pets, tutores, consultas, vacinas, exames, cirurgias, internações, prontuários, medicamentos e estoque clínico.";
  const base: Record<string, string> = {
    saas: "Operar um produto SaaS com usuários, autenticação, módulos do domínio e governança.",
    ecommerce: "Operar uma loja digital com catálogo, carrinho, pedidos e pagamento.",
    dashboard: "Consolidar dados, métricas e indicadores em painéis acionáveis.",
    marketplace: "Conectar vendedores e compradores em um ecossistema transacional.",
    crm: "Organizar contatos, oportunidades e atividades em um funil comercial.",
    booking: "Gerenciar agendamentos, serviços e disponibilidade em uma agenda.",
    internal: "Gerir operações internas, processos e dados em um sistema corporativo.",
  };
  const g = base[systemType] ?? base.saas;
  return niche ? `${g} Foco em ${niche}.` : g;
}

/* ============================================================
 * 2) INTENT / MODULE DETECTOR
 * ============================================================ */
type ModuleKey =
  | "auth" | "users" | "customers" | "permissions" | "dashboard"
  | "products" | "orders" | "cart" | "payments" | "inventory"
  | "subscriptions" | "billing" | "plans"
  | "contacts" | "deals" | "activities"
  | "appointments" | "services" | "calendar" | "professionals"
  | "marketplace" | "listings"
  | "reports" | "audit" | "notifications" | "settings" | "profile"
  | "datasets" | "metrics" | "messages" | "files";

// R26: separação camada Produto x camada Infraestrutura.
// Quando o blueprint tem nicho, systemModules NÃO aparecem no menu principal —
// ficam sob o grupo "Sistema" (ou omitidos) e são acessíveis por Configurações.
const SYSTEM_MODULE_KEYS = new Set<ModuleKey>([
  "auth", "users", "permissions", "audit", "metrics", "notifications", "settings", "profile",
]);

function slugify(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "item";
}

function moduleNameFromLabel(label: string) {
  const s = slugify(label);
  const map: Record<string, string> = {
    dashboard: "dashboard",
    agenda: "calendar",
    consultas: "consultations",
    "pacientes-pets": "pets",
    pacientes: "pets",
    pets: "pets",
    tutores: "tutors",
    vacinacao: "vaccinations",
    prontuarios: "medical_records",
    exames: "exams",
    cirurgias: "surgeries",
    internacoes: "hospitalizations",
    medicamentos: "medications",
    estoque: "inventory_items",
    funcionarios: "employees",
    relatorios: "reports",
    configuracoes: "settings",
  };
  return map[s] ?? s.replace(/-/g, "_");
}

const MODULE_HINTS: Array<{ k: RegExp; m: ModuleKey[] }> = [
  { k: /(login|logar|autentic|signin|sign\s*in|sign\s*up|cadastr|recuperar\s*senha)/i, m: ["auth", "users", "profile"] },
  { k: /(usu[áa]rios?|users?|equipe|team|colaborador)/i, m: ["users", "permissions"] },
  { k: /(cliente|customer|lead|contato|contact)/i, m: ["customers", "contacts"] },
  { k: /(permiss[ãa]o|role|papel|acesso)/i, m: ["permissions"] },
  { k: /(dashboard|painel|m[ée]tric|kpi|indicador|analytics)/i, m: ["dashboard", "metrics"] },
  { k: /(produto|catalog|estoque|sku|invent[áa]rio)/i, m: ["products", "inventory"] },
  { k: /(carrinho|cart|checkout)/i, m: ["cart"] },
  { k: /(pedido|order|venda|encomenda)/i, m: ["orders"] },
  { k: /(pagamento|payment|stripe|mercadopago|cobr[aa]n[çc]a|fatura|invoice)/i, m: ["payments", "billing"] },
  { k: /(assinatura|subscription|plano|recorr[êe]ncia)/i, m: ["subscriptions", "plans", "billing"] },
  { k: /(funil|pipeline|deal|oportunidade|negocia[çc][ãa]o)/i, m: ["deals", "activities"] },
  { k: /(agend|appointment|booking|reserva|hor[áa]rio)/i, m: ["appointments", "services", "calendar"] },
  { k: /(marketplace|vendedor|comprador|an[úu]ncio|listing)/i, m: ["marketplace", "listings"] },
  { k: /(relat[óo]rio|report|export|csv|excel)/i, m: ["reports"] },
  { k: /(auditoria|audit|log|hist[óo]rico)/i, m: ["audit"] },
  { k: /(notifica|alert|aviso|email\s*transac)/i, m: ["notifications"] },
  { k: /(configura[çc][ãa]o|settings|prefer[êe]ncia)/i, m: ["settings"] },
  { k: /(perfil|profile|conta)/i, m: ["profile"] },
  { k: /(dados|dataset|base\s*de\s*dados|import)/i, m: ["datasets"] },
  { k: /(mensagem|chat|conversa)/i, m: ["messages"] },
  { k: /(arquivo|upload|midia|m[íi]dia|documento)/i, m: ["files"] },
];

const BASE_MODULES_BY_TYPE: Record<string, ModuleKey[]> = {
  saas: ["auth", "users", "dashboard", "settings", "profile", "notifications"],
  ecommerce: ["products", "cart", "orders", "customers", "payments", "inventory", "dashboard"],
  dashboard: ["dashboard", "datasets", "metrics", "users", "reports"],
  marketplace: ["marketplace", "listings", "users", "dashboard"],
  crm: ["contacts", "deals", "activities", "users", "dashboard"],
  booking: ["appointments", "services", "customers", "calendar", "dashboard"],
  internal: ["users", "dashboard", "reports", "audit", "settings"],
};

function isVeterinaryPrompt(prompt: string) {
  return /(veterin[áa]ri|pets?|cachorr|gatos?|tutores?|vacinas?|prontu[áa]rios?|cirurgias?|internações|internacoes)/i.test(prompt);
}

function veterinarySpec(prompt: string, type: SystemType | string, key: string): SystemSpec {
  const brand = extractBrandFromPrompt(prompt) || "VetFlow Pro";
  const entities: Entity[] = [
    { name: "clinics", label: "Clínicas", fields: [{ name: "name", type: "string", required: true, label: "Nome da clínica" }, { name: "cnpj", type: "string", label: "CNPJ" }, { name: "address", type: "text", label: "Endereço" }, { name: "phone", type: "string", label: "Telefone" }] },
    { name: "veterinarians", label: "Veterinários", fields: [{ name: "name", type: "string", required: true, label: "Nome" }, { name: "crmv", type: "string", required: true, label: "CRMV" }, { name: "specialty", type: "string", label: "Especialidade" }, { name: "phone", type: "string", label: "Telefone" }] },
    { name: "employees", label: "Funcionários", fields: [{ name: "name", type: "string", required: true, label: "Nome" }, { name: "role", type: "string", label: "Cargo" }, { name: "shift", type: "string", label: "Turno" }, { name: "active", type: "boolean", label: "Ativo" }] },
    { name: "tutors", label: "Tutores", fields: [{ name: "name", type: "string", required: true, label: "Nome" }, { name: "phone", type: "string", required: true, label: "Telefone" }, { name: "email", type: "string", label: "E-mail" }, { name: "address", type: "text", label: "Endereço" }] },
    { name: "pets", label: "Pacientes (Pets)", fields: [{ name: "name", type: "string", required: true, label: "Nome do pet" }, { name: "species", type: "string", required: true, label: "Espécie" }, { name: "breed", type: "string", label: "Raça" }, { name: "birth_date", type: "date", label: "Nascimento" }, { name: "tutor_id", type: "ref", ref: "tutors", required: true, label: "Tutor" }], relations: [{ to: "tutors", kind: "belongs_to" }] },
    { name: "consultations", label: "Consultas", fields: [{ name: "pet_id", type: "ref", ref: "pets", required: true, label: "Pet" }, { name: "veterinarian_id", type: "ref", ref: "veterinarians", label: "Veterinário" }, { name: "scheduled_at", type: "date", required: true, label: "Data e hora" }, { name: "reason", type: "text", label: "Motivo" }, { name: "diagnosis", type: "text", label: "Diagnóstico" }], relations: [{ to: "pets", kind: "belongs_to" }, { to: "veterinarians", kind: "belongs_to" }] },
    { name: "vaccinations", label: "Vacinação", fields: [{ name: "pet_id", type: "ref", ref: "pets", required: true, label: "Pet" }, { name: "vaccine", type: "string", required: true, label: "Vacina" }, { name: "due_at", type: "date", label: "Vencimento" }, { name: "applied_at", type: "date", label: "Aplicada em" }], relations: [{ to: "pets", kind: "belongs_to" }] },
    { name: "medical_records", label: "Prontuários", fields: [{ name: "pet_id", type: "ref", ref: "pets", required: true, label: "Pet" }, { name: "summary", type: "text", required: true, label: "Resumo clínico" }, { name: "allergies", type: "text", label: "Alergias" }, { name: "weight_kg", type: "number", label: "Peso (kg)" }], relations: [{ to: "pets", kind: "belongs_to" }] },
    { name: "exams", label: "Exames", fields: [{ name: "pet_id", type: "ref", ref: "pets", required: true, label: "Pet" }, { name: "type", type: "string", required: true, label: "Tipo de exame" }, { name: "scheduled_at", type: "date", label: "Agendado para" }, { name: "result", type: "text", label: "Resultado" }], relations: [{ to: "pets", kind: "belongs_to" }] },
    { name: "surgeries", label: "Cirurgias", fields: [{ name: "pet_id", type: "ref", ref: "pets", required: true, label: "Pet" }, { name: "procedure", type: "string", required: true, label: "Procedimento" }, { name: "scheduled_at", type: "date", label: "Data" }, { name: "surgeon_id", type: "ref", ref: "veterinarians", label: "Cirurgião" }], relations: [{ to: "pets", kind: "belongs_to" }, { to: "veterinarians", kind: "belongs_to" }] },
    { name: "hospitalizations", label: "Internações", fields: [{ name: "pet_id", type: "ref", ref: "pets", required: true, label: "Pet" }, { name: "bed", type: "string", label: "Baia/leito" }, { name: "admitted_at", type: "date", label: "Entrada" }, { name: "care_plan", type: "text", label: "Plano de cuidado" }], relations: [{ to: "pets", kind: "belongs_to" }] },
    { name: "prescriptions", label: "Receitas", fields: [{ name: "pet_id", type: "ref", ref: "pets", required: true, label: "Pet" }, { name: "medication", type: "string", required: true, label: "Medicamento" }, { name: "dosage", type: "string", label: "Dosagem" }, { name: "instructions", type: "text", label: "Orientações" }], relations: [{ to: "pets", kind: "belongs_to" }] },
    { name: "medications", label: "Medicamentos", fields: [{ name: "name", type: "string", required: true, label: "Nome" }, { name: "active_principle", type: "string", label: "Princípio ativo" }, { name: "stock", type: "number", label: "Quantidade" }, { name: "expires_at", type: "date", label: "Validade" }] },
    { name: "inventory_items", label: "Estoque", fields: [{ name: "name", type: "string", required: true, label: "Item" }, { name: "category", type: "string", label: "Categoria" }, { name: "quantity", type: "number", label: "Quantidade" }, { name: "minimum_stock", type: "number", label: "Estoque mínimo" }] },
    { name: "reports", label: "Relatórios clínicos", fields: [{ name: "title", type: "string", required: true, label: "Título" }, { name: "period", type: "string", label: "Período" }, { name: "summary", type: "text", label: "Resumo" }] },
    { name: "notifications", label: "Notificações", fields: [{ name: "title", type: "string", required: true, label: "Título" }, { name: "body", type: "text", label: "Mensagem" }, { name: "due_at", type: "date", label: "Quando avisar" }, { name: "read", type: "boolean", label: "Lida" }] },
    { name: "settings", label: "Configurações", fields: [{ name: "key", type: "string", required: true, label: "Chave" }, { name: "value", type: "json", label: "Valor" }] },
    ...MODULE_LIBRARY.users.entities,
    ...MODULE_LIBRARY.auth.entities,
  ];
  const states: StateMachine[] = [
    { entity: "consultations", machine: [{ name: "SCHEDULED", label: "Agendada", initial: true }, { name: "CONFIRMED", label: "Confirmada" }, { name: "IN_PROGRESS", label: "Em atendimento" }, { name: "DONE", label: "Finalizada", terminal: true }, { name: "CANCELED", label: "Cancelada", terminal: true }] },
    { entity: "vaccinations", machine: [{ name: "PENDING", label: "Pendente", initial: true }, { name: "APPLIED", label: "Aplicada", terminal: true }, { name: "OVERDUE", label: "Atrasada" }] },
    { entity: "exams", machine: [{ name: "REQUESTED", label: "Solicitado", initial: true }, { name: "SCHEDULED", label: "Agendado" }, { name: "COMPLETED", label: "Concluído" }, { name: "DELIVERED", label: "Entregue", terminal: true }] },
    { entity: "surgeries", machine: [{ name: "SCHEDULED", label: "Marcada", initial: true }, { name: "IN_SURGERY", label: "Em cirurgia" }, { name: "RECOVERY", label: "Recuperação" }, { name: "COMPLETED", label: "Concluída", terminal: true }, { name: "CANCELED", label: "Cancelada", terminal: true }] },
    { entity: "hospitalizations", machine: [{ name: "ADMITTED", label: "Internado", initial: true }, { name: "UNDER_CARE", label: "Em cuidado" }, { name: "DISCHARGED", label: "Alta", terminal: true }] },
    { entity: "prescriptions", machine: [{ name: "ACTIVE", label: "Ativa", initial: true }, { name: "DISPENSED", label: "Dispensada" }, { name: "CLOSED", label: "Encerrada", terminal: true }] },
  ];
  const flows: Flow[] = states.flatMap((s) => s.machine.slice(1).map((to, i) => ({ entity: s.entity, from: s.machine[i].name, to: to.name, trigger: `MOVER_PARA_${to.name}`, action: {} })));
  const modules: Module[] = [
    { name: "dashboard", label: "Dashboard", description: "Visão operacional da clínica veterinária.", icon: "LayoutDashboard", entities: [], routes: ["/dashboard"] },
    ...["Agenda", "Consultas", "Pacientes (Pets)", "Tutores", "Vacinação", "Prontuários", "Exames", "Cirurgias", "Internações", "Medicamentos", "Estoque", "Funcionários", "Relatórios", "Configurações"].map((label) => {
      const name = moduleNameFromLabel(label);
      return { name, label, description: `Módulo veterinário: ${label}.`, icon: label.includes("Pet") ? "PawPrint" : label, entities: entities.some((e) => e.name === name) ? [name] : [], routes: [`/${slugify(label)}`] };
    }),
  ];
  const pages: PageDef[] = [
    { slug: "landing", title: "VetFlow Pro", type: "landing", module: "landing", components: ["card"] },
    { slug: "signup", title: "Criar conta", type: "auth", module: "auth", components: ["form"] },
    { slug: "login", title: "Entrar", type: "auth", module: "auth", components: ["form"] },
    { slug: "recover", title: "Recuperar senha", type: "auth", module: "auth", components: ["form"] },
    { slug: "dashboard", title: "Dashboard", type: "dashboard", module: "dashboard", components: ["sidebar", "topbar", "kpi", "chart"] },
    ...modules.slice(1).map((m) => ({ slug: slugify(m.label), title: m.label, type: m.name === "calendar" ? "calendar" as const : m.name === "reports" ? "report" as const : m.name === "settings" ? "settings" as const : "list" as const, entity: m.entities[0], module: m.name, components: ["table", "search", "filters", "form"] })),
    { slug: "admin", title: "Painel Administrativo", type: "dashboard", module: "admin", components: ["sidebar", "topbar", "kpi", "table"] },
  ];
  const navigation = ["Dashboard", "Agenda", "Consultas", "Pacientes (Pets)", "Tutores", "Vacinação", "Prontuários", "Exames", "Cirurgias", "Internações", "Medicamentos", "Estoque", "Funcionários", "Relatórios", "Configurações"]
    .map((label) => ({ label, route: label === "Dashboard" ? "/dashboard" : `/${slugify(label)}`, icon: moduleNameFromLabel(label), group: "Clínica" }));
  const seed = [
    { entity: "tutors", records: [{ name: "Mariana Alves", phone: "+55 11 90000-1001", email: "mariana@email.com" }, { name: "Rafael Costa", phone: "+55 11 90000-1002", email: "rafael@email.com" }] },
    { entity: "pets", records: [{ name: "Thor", species: "Cachorro", breed: "Golden Retriever", tutor_id: "Mariana Alves" }, { name: "Mia", species: "Gato", breed: "Siamês", tutor_id: "Rafael Costa" }] },
    { entity: "consultations", records: [{ pet_id: "Thor", scheduled_at: "2026-07-04T10:00:00", reason: "Check-up anual", __state: "SCHEDULED" }, { pet_id: "Mia", scheduled_at: "2026-07-04T14:00:00", reason: "Retorno dermatológico", __state: "CONFIRMED" }] },
    { entity: "vaccinations", records: [{ pet_id: "Thor", vaccine: "V10", due_at: "2026-07-12", __state: "PENDING" }] },
    { entity: "exams", records: [{ pet_id: "Mia", type: "Hemograma", scheduled_at: "2026-07-05", __state: "SCHEDULED" }] },
  ];
  const spec: SystemSpec = {
    systemType: type,
    intention: { goal: goalFor(key, "veterinária"), audience: "Veterinários, recepcionistas, gestores de clínicas e equipes de atendimento animal", business: brand, summary: "SaaS veterinário completo com gestão clínica, agenda, pacientes pets, tutores, vacinação, exames, cirurgias, internações e estoque.", niche: "veterinária" },
    entities: entities.map((e) => ({ name: e.name, label: e.label ?? e.name, fields: e.fields, relations: e.relations ?? [] })),
    states, flows, seed,
    roles: ROLES.map((r) => ({ ...r })),
    permissions: buildPermissions(entities, new Set(states.map((s) => s.entity))),
    modules, pages,
    routes: pages.map((p) => ({ path: p.slug === "landing" ? "/" : `/${p.slug}`, page: p.slug, auth: !["landing", "signup", "login", "recover"].includes(p.slug), roles: p.slug === "admin" ? ["admin"] : [] })),
    components: buildComponents([{ name: "dashboard", label: "Dashboard", description: "", icon: "LayoutDashboard", entities: [], routes: [] }]),
    navigation,
    integrations: [{ name: "E-mail transacional", kind: "email", optional: true }, { name: "OAuth (Google)", kind: "oauth", optional: true }],
  };
  (spec as unknown as { blueprint: unknown }).blueprint = {
    summary: spec.intention.summary,
    goal: spec.intention.goal,
    audience: spec.intention.audience,
    businessName: brand,
    niche: "veterinária",
    modules: modules.map((m) => ({ name: m.name, purpose: m.description, entities: m.entities })),
    navigation,
    kpis: ["Consultas de hoje", "Pets cadastrados", "Vacinas pendentes", "Exames agendados", "Cirurgias marcadas", "Internações", "Agenda do dia", "Próximos retornos"],
    charts: ["Agenda por dia", "Vacinas por status", "Internações por evolução"],
    integrations: ["E-mail transacional", "Google OAuth"],
    uxNotes: "Interface premium com linguagem visual de clínica veterinária moderna, sem indicadores financeiros como foco principal.",
    design: { mood: "ivory", primary: "#0F766E", accent: "#F59E0B", surface: "#F8FAFC", surfaceMuted: "#FFFFFF", text: "#0F172A", textMuted: "#64748B", font: "sans", density: "comfortable", layout: "sidebar" },
    pages: [
      { slug: "landing", title: "VetFlow Pro", type: "landing", module: "landing", sections: [{ kind: "hero", title: "VetFlow Pro" }, { kind: "benefits", title: "Benefícios para clínicas veterinárias" }, { kind: "features", title: "Recursos clínicos" }, { kind: "testimonials", title: "Depoimentos" }, { kind: "features", title: "Planos" }, { kind: "faq", title: "FAQ" }, { kind: "cta", title: "Começar agora" }, { kind: "footer", title: "VetFlow Pro" }] },
      { slug: "signup", title: "Criar conta", type: "auth", module: "auth", sections: [{ kind: "form", title: "Cadastro da clínica" }] },
      { slug: "login", title: "Entrar", type: "auth", module: "auth", sections: [{ kind: "hero", title: "Gestão veterinária premium" }, { kind: "form", title: "Login" }] },
      { slug: "recover", title: "Recuperar senha", type: "auth", module: "auth", sections: [{ kind: "form", title: "Recuperar senha" }] },
      { slug: "dashboard", title: "Dashboard", type: "dashboard", module: "dashboard", sections: [{ kind: "kpi-grid", title: "Indicadores clínicos", props: { items: ["Consultas de hoje", "Pets cadastrados", "Vacinas pendentes", "Exames agendados", "Cirurgias marcadas", "Internações", "Agenda do dia", "Próximos retornos"] } }, { kind: "calendar", title: "Agenda do dia", data: "consultations" }, { kind: "table", title: "Próximos atendimentos", data: "consultations" }, { kind: "activity-feed", title: "Notificações clínicas" }] },
      ...modules.slice(1).map((m) => ({ slug: slugify(m.label), title: m.label, type: m.name === "calendar" ? "calendar" : m.name === "reports" ? "report" : m.name === "settings" ? "settings" : "list", module: m.name, sections: m.name === "calendar" ? [{ kind: "calendar", title: "Agenda da clínica", data: "consultations" }] : [{ kind: "table", title: m.label, data: m.entities[0] }, { kind: "form", title: `Cadastrar ${m.label}`, data: m.entities[0] }] })),
      { slug: "admin", title: "Painel Administrativo", type: "dashboard", module: "admin", sections: [{ kind: "kpi-grid", title: "Gestão da operação" }, { kind: "table", title: "Equipe", data: "employees" }, { kind: "settings-form", title: "Governança" }] },
    ],
  };
  return spec;
}

function detectIntent(prompt: string, systemType: string): Set<ModuleKey> {
  const out = new Set<ModuleKey>(BASE_MODULES_BY_TYPE[systemType] ?? BASE_MODULES_BY_TYPE.saas);
  for (const h of MODULE_HINTS) if (h.k.test(prompt)) h.m.forEach((m) => out.add(m));
  // Implícitos
  if (out.has("auth")) { out.add("users"); out.add("profile"); out.add("permissions"); }
  if (out.has("dashboard")) { out.add("metrics"); }
  if (out.has("orders")) { out.add("products"); out.add("payments"); }
  if (out.has("subscriptions")) { out.add("plans"); out.add("billing"); out.add("users"); }
  if (out.has("deals")) { out.add("contacts"); out.add("activities"); }
  if (out.has("appointments")) { out.add("services"); out.add("customers"); }
  if (out.has("marketplace")) { out.add("listings"); out.add("users"); }
  if (out.has("reports")) { out.add("dashboard"); }
  return out;
}

/* ============================================================
 * 3) ENTITY / FLOW LIBRARY  (módulo → entidades + máquinas)
 * ============================================================ */
const MODULE_LIBRARY: Record<ModuleKey, {
  label: string; description: string; icon: string;
  entities: Entity[];
  states?: StateMachine[];
  flows?: Array<{ entity: string; from: string; to: string; trigger: string; action?: Record<string, unknown> }>;
  seed?: Array<{ entity: string; records: Record<string, unknown>[] }>;
}> = {
  auth: {
    label: "Autenticação", description: "Login, cadastro, recuperação de senha e sessões.", icon: "Lock",
    entities: [{ name: "sessions", fields: [{ name: "user_id", type: "ref", ref: "users", required: true }, { name: "token", type: "string" }, { name: "ip", type: "string" }, { name: "expires_at", type: "date" }], relations: [{ to: "users", kind: "belongs_to" }] }],
  },
  users: {
    label: "Usuários", description: "Gestão de usuários da plataforma.", icon: "Users",
    entities: [{ name: "users", fields: [{ name: "email", type: "string", required: true }, { name: "name", type: "string" }, { name: "role", type: "string" }, { name: "active", type: "boolean" }] }],
    seed: [{ entity: "users", records: [{ email: "ana@empresa.com", name: "Ana Costa", role: "admin", active: true }, { email: "marcos@empresa.com", name: "Marcos Lima", role: "member", active: true }] }],
  },
  customers: {
    label: "Clientes", description: "Base de clientes e seus dados.", icon: "User",
    entities: [{ name: "customers", fields: [{ name: "name", type: "string", required: true }, { name: "email", type: "string" }, { name: "phone", type: "string" }, { name: "company", type: "string" }, { name: "notes", type: "text" }] }],
    seed: [{ entity: "customers", records: [{ name: "Bruna Alves", email: "bruna@empresa.com", phone: "+55 11 90000-0001" }, { name: "Felipe Moraes", email: "felipe@empresa.com", phone: "+55 11 90000-0002" }] }],
  },
  permissions: {
    label: "Permissões", description: "Matriz de papéis e acessos por módulo.", icon: "Shield",
    entities: [{ name: "roles", fields: [{ name: "name", type: "string", required: true }, { name: "description", type: "text" }] }],
  },
  dashboard: { label: "Dashboard", description: "Visão executiva com KPIs e gráficos.", icon: "LayoutDashboard", entities: [] },
  products: {
    label: "Produtos", description: "Catálogo de produtos.", icon: "Package",
    entities: [{ name: "products", fields: [{ name: "title", type: "string", required: true }, { name: "description", type: "text" }, { name: "price", type: "number", required: true }, { name: "image", type: "image" }, { name: "stock", type: "number" }] }],
    seed: [{ entity: "products", records: [{ title: "Produto 1", price: 99.9, stock: 10 }, { title: "Produto 2", price: 149.9, stock: 5 }, { title: "Produto 3", price: 199.9, stock: 8 }] }],
  },
  orders: {
    label: "Pedidos", description: "Pedidos com ciclo de vida completo.", icon: "ShoppingBag",
    entities: [{ name: "orders", fields: [{ name: "total", type: "number", required: true }, { name: "customer_email", type: "string", required: true }, { name: "shipping_address", type: "text" }] }],
    states: [{ entity: "orders", machine: [{ name: "NEW", initial: true }, { name: "IN_CART" }, { name: "CHECKOUT" }, { name: "PAID" }, { name: "FULFILLED", terminal: true }, { name: "CANCELED", terminal: true }] }],
    flows: [
      { entity: "orders", from: "NEW", to: "IN_CART", trigger: "ADD_ITEM" },
      { entity: "orders", from: "IN_CART", to: "CHECKOUT", trigger: "BEGIN_CHECKOUT" },
      { entity: "orders", from: "CHECKOUT", to: "PAID", trigger: "CONFIRM_PAYMENT" },
      { entity: "orders", from: "PAID", to: "FULFILLED", trigger: "SHIP" },
      { entity: "orders", from: "CHECKOUT", to: "CANCELED", trigger: "CANCEL" },
    ],
  },
  cart: {
    label: "Carrinho", description: "Itens em carrinho e checkout.", icon: "ShoppingCart",
    entities: [{ name: "cart_items", fields: [{ name: "product_id", type: "ref", ref: "products", required: true }, { name: "quantity", type: "number", required: true }], relations: [{ to: "products", kind: "belongs_to" }] }],
  },
  payments: {
    label: "Pagamentos", description: "Cobranças, faturas e conciliação.", icon: "CreditCard",
    entities: [{ name: "payments", fields: [{ name: "amount", type: "number", required: true }, { name: "method", type: "string" }, { name: "reference", type: "string" }, { name: "paid_at", type: "date" }] }],
    states: [{ entity: "payments", machine: [{ name: "PENDING", initial: true }, { name: "PAID" }, { name: "REFUNDED", terminal: true }, { name: "FAILED", terminal: true }] }],
    flows: [
      { entity: "payments", from: "PENDING", to: "PAID", trigger: "CONFIRM" },
      { entity: "payments", from: "PAID", to: "REFUNDED", trigger: "REFUND" },
      { entity: "payments", from: "PENDING", to: "FAILED", trigger: "FAIL" },
    ],
  },
  inventory: {
    label: "Estoque", description: "Saldo e movimentações de estoque.", icon: "Boxes",
    entities: [{ name: "inventory_moves", fields: [{ name: "product_id", type: "ref", ref: "products", required: true }, { name: "delta", type: "number", required: true }, { name: "reason", type: "string" }], relations: [{ to: "products", kind: "belongs_to" }] }],
  },
  subscriptions: {
    label: "Assinaturas", description: "Ciclo de vida das assinaturas dos usuários.", icon: "Repeat",
    entities: [{ name: "subscriptions", fields: [{ name: "user_id", type: "ref", ref: "users", required: true }, { name: "plan_id", type: "ref", ref: "plans", required: true }, { name: "started_at", type: "date" }], relations: [{ to: "users", kind: "belongs_to" }, { to: "plans", kind: "belongs_to" }] }],
    states: [{ entity: "subscriptions", machine: [{ name: "TRIAL", initial: true }, { name: "ACTIVE" }, { name: "PAST_DUE" }, { name: "CANCELED", terminal: true }] }],
    flows: [
      { entity: "subscriptions", from: "TRIAL", to: "ACTIVE", trigger: "PAY" },
      { entity: "subscriptions", from: "ACTIVE", to: "PAST_DUE", trigger: "PAYMENT_FAIL" },
      { entity: "subscriptions", from: "PAST_DUE", to: "ACTIVE", trigger: "RETRY_OK" },
      { entity: "subscriptions", from: "ACTIVE", to: "CANCELED", trigger: "CANCEL" },
    ],
    seed: [{ entity: "subscriptions", records: [{ user_id: "ana@empresa.com", plan_id: "Pro", started_at: "2026-06-01", __state: "TRIAL" }, { user_id: "marcos@empresa.com", plan_id: "Business", started_at: "2026-06-12", __state: "ACTIVE" }] }],
  },
  billing: { label: "Faturamento", description: "Faturas, recibos e conciliação financeira.", icon: "Receipt", entities: [{ name: "invoices", fields: [{ name: "amount", type: "number", required: true }, { name: "due_at", type: "date" }, { name: "status", type: "string" }] }] },
  plans: {
    label: "Planos", description: "Planos comerciais oferecidos.", icon: "Layers",
    entities: [{ name: "plans", fields: [{ name: "name", type: "string", required: true }, { name: "price", type: "number", required: true }, { name: "features", type: "json" }] }],
    seed: [{ entity: "plans", records: [{ name: "Free", price: 0, features: { projects: 1 } }, { name: "Pro", price: 49, features: { projects: 10 } }, { name: "Business", price: 199, features: { projects: 100 } }] }],
  },
  contacts: {
    label: "Contatos", description: "Contatos relacionados ao funil.", icon: "Contact",
    entities: [{ name: "contacts", fields: [{ name: "name", type: "string", required: true }, { name: "email", type: "string" }, { name: "phone", type: "string" }] }],
    seed: [{ entity: "contacts", records: [{ name: "Bruna Alves", email: "bruna@empresa.com" }, { name: "Felipe Moraes", email: "felipe@empresa.com" }] }],
  },
  deals: {
    label: "Oportunidades", description: "Funil de vendas com estágios.", icon: "Target",
    entities: [{ name: "deals", fields: [{ name: "contact_id", type: "ref", ref: "contacts", required: true }, { name: "title", type: "string", required: true }, { name: "value", type: "number" }], relations: [{ to: "contacts", kind: "belongs_to" }] }],
    states: [{ entity: "deals", machine: [{ name: "LEAD", initial: true }, { name: "QUALIFIED" }, { name: "PROPOSAL" }, { name: "WON", terminal: true }, { name: "LOST", terminal: true }] }],
    flows: [
      { entity: "deals", from: "LEAD", to: "QUALIFIED", trigger: "QUALIFY" },
      { entity: "deals", from: "QUALIFIED", to: "PROPOSAL", trigger: "SEND_PROPOSAL" },
      { entity: "deals", from: "PROPOSAL", to: "WON", trigger: "WIN" },
      { entity: "deals", from: "PROPOSAL", to: "LOST", trigger: "LOSE" },
    ],
    seed: [{ entity: "deals", records: [{ contact_id: "Bruna Alves", title: "Implantação anual", value: 18000, __state: "LEAD" }, { contact_id: "Felipe Moraes", title: "Expansão", value: 42000, __state: "PROPOSAL" }] }],
  },
  activities: { label: "Atividades", description: "Histórico de interações com contatos.", icon: "Activity", entities: [{ name: "activities", fields: [{ name: "deal_id", type: "ref", ref: "deals", required: true }, { name: "note", type: "text" }, { name: "at", type: "date" }], relations: [{ to: "deals", kind: "belongs_to" }] }] },
  appointments: {
    label: "Agendamentos", description: "Agenda de compromissos com clientes.", icon: "Calendar",
    entities: [{ name: "appointments", fields: [{ name: "customer_id", type: "ref", ref: "customers", required: true }, { name: "service_id", type: "ref", ref: "services", required: true }, { name: "starts_at", type: "date", required: true }], relations: [{ to: "customers", kind: "belongs_to" }, { to: "services", kind: "belongs_to" }] }],
    states: [{ entity: "appointments", machine: [{ name: "REQUESTED", initial: true }, { name: "CONFIRMED" }, { name: "DONE", terminal: true }, { name: "CANCELED", terminal: true }] }],
    flows: [
      { entity: "appointments", from: "REQUESTED", to: "CONFIRMED", trigger: "CONFIRM" },
      { entity: "appointments", from: "CONFIRMED", to: "DONE", trigger: "COMPLETE" },
      { entity: "appointments", from: "REQUESTED", to: "CANCELED", trigger: "CANCEL" },
    ],
  },
  services: { label: "Serviços", description: "Catálogo de serviços oferecidos.", icon: "Briefcase", entities: [{ name: "services", fields: [{ name: "name", type: "string", required: true }, { name: "duration_min", type: "number" }, { name: "price", type: "number" }] }] },
  professionals: {
    label: "Profissionais", description: "Equipe de profissionais que executam serviços.", icon: "UserCog",
    entities: [{ name: "professionals", fields: [
      { name: "name", type: "string", required: true, label: "Nome" },
      { name: "role", type: "string", label: "Cargo/Função" },
      { name: "phone", type: "string", label: "Telefone" },
      { name: "email", type: "string", label: "E-mail" },
      { name: "user_id", type: "ref", ref: "users", label: "Usuário vinculado" },
      { name: "active", type: "boolean", label: "Ativo" },
    ], relations: [{ to: "users", kind: "belongs_to" }] }],
    seed: [{ entity: "professionals", records: [
      { name: "Carlos Silva", role: "Sênior", active: true },
      { name: "João Santos", role: "Pleno", active: true },
    ] }],
  },
  calendar: { label: "Agenda", description: "Visão consolidada de agenda.", icon: "Calendar", entities: [] },
  marketplace: { label: "Marketplace", description: "Conexão entre vendedores e compradores.", icon: "Store", entities: [{ name: "sellers", fields: [{ name: "name", type: "string", required: true }, { name: "email", type: "string", required: true }] }, { name: "buyers", fields: [{ name: "name", type: "string", required: true }, { name: "email", type: "string", required: true }] }] },
  listings: {
    label: "Anúncios", description: "Anúncios publicados pelos vendedores.", icon: "Tag",
    entities: [{ name: "listings", fields: [{ name: "seller_id", type: "ref", ref: "sellers", required: true }, { name: "title", type: "string", required: true }, { name: "price", type: "number", required: true }, { name: "image", type: "image" }], relations: [{ to: "sellers", kind: "belongs_to" }] }],
  },
  reports: { label: "Relatórios", description: "Relatórios analíticos e exportação.", icon: "FileBarChart", entities: [] },
  audit: { label: "Auditoria", description: "Trilha de auditoria das ações.", icon: "ScrollText", entities: [{ name: "audit_logs", fields: [{ name: "actor", type: "string", required: true }, { name: "action", type: "string", required: true }, { name: "target", type: "string" }, { name: "at", type: "date" }] }] },
  notifications: { label: "Notificações", description: "Avisos e notificações enviadas.", icon: "Bell", entities: [{ name: "notifications", fields: [{ name: "user_id", type: "ref", ref: "users", required: true }, { name: "title", type: "string", required: true }, { name: "body", type: "text" }, { name: "read", type: "boolean" }], relations: [{ to: "users", kind: "belongs_to" }] }] },
  settings: { label: "Configurações", description: "Preferências globais do sistema.", icon: "Settings", entities: [{ name: "settings", fields: [{ name: "key", type: "string", required: true }, { name: "value", type: "json" }] }] },
  profile: { label: "Perfil", description: "Perfil do usuário autenticado.", icon: "UserCircle", entities: [] },
  datasets: { label: "Bases de dados", description: "Fontes de dados ingeridas.", icon: "Database", entities: [{ name: "datasets", fields: [{ name: "name", type: "string", required: true }, { name: "source", type: "string" }, { name: "schema", type: "json" }] }] },
  metrics: { label: "Métricas", description: "Métricas calculadas a partir das bases.", icon: "TrendingUp", entities: [{ name: "metrics", fields: [{ name: "key", type: "string", required: true }, { name: "value", type: "number", required: true }, { name: "captured_at", type: "date" }] }] },
  messages: { label: "Mensagens", description: "Conversas internas.", icon: "MessageSquare", entities: [{ name: "messages", fields: [{ name: "from_user", type: "string", required: true }, { name: "to_user", type: "string", required: true }, { name: "body", type: "text" }] }] },
  files: { label: "Arquivos", description: "Upload e gestão de arquivos.", icon: "Paperclip", entities: [{ name: "files", fields: [{ name: "name", type: "string", required: true }, { name: "url", type: "url", required: true }, { name: "size", type: "number" }] }] },
};

/* ============================================================
 * 4) COMPOSERS
 * ============================================================ */
function mergeEntities(picked: ModuleKey[]): Entity[] {
  const map = new Map<string, Entity>();
  for (const k of picked) for (const e of MODULE_LIBRARY[k].entities) if (!map.has(e.name)) map.set(e.name, e);
  return [...map.values()];
}
function mergeStates(picked: ModuleKey[]): StateMachine[] {
  const map = new Map<string, StateMachine>();
  for (const k of picked) for (const s of MODULE_LIBRARY[k].states ?? []) if (!map.has(s.entity)) map.set(s.entity, s);
  return [...map.values()];
}
function mergeFlows(picked: ModuleKey[]): Flow[] {
  const out: Flow[] = []; const seen = new Set<string>();
  for (const k of picked) for (const f of MODULE_LIBRARY[k].flows ?? []) {
    const key = `${f.entity}:${f.from}:${f.to}:${f.trigger}`;
    if (!seen.has(key)) { seen.add(key); out.push({ ...f, action: f.action ?? {} }); }
  }
  return out;
}
function mergeSeed(picked: ModuleKey[]): Array<{ entity: string; records: Record<string, unknown>[] }> {
  const map = new Map<string, Record<string, unknown>[]>();
  for (const k of picked) for (const s of MODULE_LIBRARY[k].seed ?? []) map.set(s.entity, (map.get(s.entity) ?? []).concat(s.records));
  return [...map.entries()].map(([entity, records]) => ({ entity, records }));
}

const ROLES = [
  { name: "admin",   label: "Administrador", description: "Acesso total — gestão, dados e configurações.", isDefault: false },
  { name: "manager", label: "Gestor",        description: "Gerencia operação e equipes, sem governança.",  isDefault: false },
  { name: "member",  label: "Membro",        description: "Cria e edita os próprios dados.",               isDefault: true  },
  { name: "viewer",  label: "Visitante",     description: "Somente leitura.",                              isDefault: false },
] as const;

function buildPermissions(entities: Entity[], statesByEntity: Set<string>) {
  const out: Array<{ role: string; entity: string; canView: boolean; canCreate: boolean; canUpdate: boolean; canDelete: boolean; canTransition: boolean }> = [];
  for (const e of entities) {
    const hasState = statesByEntity.has(e.name);
    out.push({ role: "admin",   entity: e.name, canView: true, canCreate: true,  canUpdate: true,  canDelete: true,  canTransition: hasState });
    out.push({ role: "manager", entity: e.name, canView: true, canCreate: true,  canUpdate: true,  canDelete: false, canTransition: hasState });
    out.push({ role: "member",  entity: e.name, canView: true, canCreate: true,  canUpdate: true,  canDelete: false, canTransition: false });
    out.push({ role: "viewer",  entity: e.name, canView: true, canCreate: false, canUpdate: false, canDelete: false, canTransition: false });
  }
  return out;
}

function buildModules(picked: ModuleKey[]): Module[] {
  return picked.map((k) => {
    const meta = MODULE_LIBRARY[k];
    const entityNames = meta.entities.map((e) => e.name);
    const routes = entityNames.length ? entityNames.map((n) => `/${n}`) : [`/${k}`];
    return { name: k, label: meta.label, description: meta.description, icon: meta.icon, entities: entityNames, routes };
  });
}

function buildPages(modules: Module[], entities: Entity[]): PageDef[] {
  const pages: PageDef[] = [];
  pages.push({ slug: "dashboard", title: "Dashboard", type: "dashboard", module: "dashboard", components: ["sidebar", "topbar", "kpi", "chart"] });
  if (modules.some((m) => m.name === "auth")) {
    pages.push({ slug: "login", title: "Entrar", type: "auth", module: "auth", components: ["form"] });
    pages.push({ slug: "signup", title: "Criar conta", type: "auth", module: "auth", components: ["form"] });
    pages.push({ slug: "recover", title: "Recuperar senha", type: "auth", module: "auth", components: ["form"] });
  }
  for (const e of entities) {
    pages.push({ slug: `${e.name}`, title: `Listar ${prettyEntityLabel(e)}`, type: "list", entity: e.name, components: ["table", "search", "filters", "pagination"] });
    pages.push({ slug: `${e.name}-new`, title: `Novo ${prettyEntityLabel(e, true)}`, type: "form", entity: e.name, components: ["form"] });
    pages.push({ slug: `${e.name}-edit`, title: `Editar ${prettyEntityLabel(e, true)}`, type: "form", entity: e.name, components: ["form"] });
    pages.push({ slug: `${e.name}-detail`, title: `Detalhes de ${prettyEntityLabel(e, true)}`, type: "detail", entity: e.name, components: ["card", "tabs"] });
  }
  if (modules.some((m) => m.name === "reports")) pages.push({ slug: "reports", title: "Relatórios", type: "report", module: "reports", components: ["chart", "table"] });
  if (modules.some((m) => m.name === "profile")) pages.push({ slug: "profile", title: "Perfil", type: "settings", module: "profile", components: ["form"] });
  pages.push({ slug: "settings", title: "Configurações", type: "settings", module: "settings", components: ["form", "tabs"] });
  return pages;
}

function buildRoutes(pages: PageDef[]): RouteDef[] {
  return pages.map((p) => ({
    path: p.type === "auth" ? `/${p.slug}` : p.slug === "dashboard" ? "/" : `/${p.slug}`,
    page: p.slug,
    auth: p.type !== "auth",
    roles: p.slug === "settings" ? ["admin"] : [],
  }));
}

function buildComponents(modules: Module[]): ComponentDef[] {
  const base: ComponentDef[] = [
    { name: "AppSidebar", kind: "sidebar" },
    { name: "AppTopbar", kind: "topbar" },
    { name: "Breadcrumb", kind: "breadcrumb" },
    { name: "EmptyState", kind: "empty_state" },
    { name: "Skeleton", kind: "skeleton" },
    { name: "Toast", kind: "toast" },
    { name: "Alert", kind: "alert" },
    { name: "Modal", kind: "modal" },
    { name: "DataTable", kind: "table" },
    { name: "FormBuilder", kind: "form" },
    { name: "SearchBar", kind: "search" },
    { name: "FilterBar", kind: "filters" },
    { name: "Pagination", kind: "pagination" },
    { name: "Tabs", kind: "tabs" },
  ];
  if (modules.some((m) => m.name === "dashboard")) {
    base.push({ name: "KpiCard", kind: "kpi", module: "dashboard" });
    base.push({ name: "ChartCard", kind: "chart", module: "dashboard" });
  }
  return base;
}

function buildNavigation(modules: Module[], pages: PageDef[], niche?: string): NavItem[] {
  const nav: NavItem[] = [{ label: "Dashboard", route: "/", icon: "LayoutDashboard", group: "Principal" }];
  const hasNiche = !!(niche && niche.trim());
  const product: Module[] = [];
  const system: Module[] = [];
  for (const m of modules) {
    if (!m.entities.length || m.name === "dashboard") continue;
    if (SYSTEM_MODULE_KEYS.has(m.name as ModuleKey)) system.push(m);
    else product.push(m);
  }
  for (const m of product) nav.push({ label: m.label, route: m.routes[0] ?? `/${m.name}`, icon: m.icon, group: "Produto" });
  if (pages.some((p) => p.slug === "reports")) nav.push({ label: "Relatórios", route: "/reports", icon: "FileBarChart", group: "Análises" });
  // Com nicho, camada de infraestrutura NUNCA aparece no menu principal —
  // fica acessível apenas via Configurações. Sem nicho, exibimos no grupo Sistema.
  if (!hasNiche) {
    for (const m of system) nav.push({ label: m.label, route: m.routes[0] ?? `/${m.name}`, icon: m.icon, group: "Sistema" });
  }
  nav.push({ label: "Configurações", route: "/settings", icon: "Settings", group: "Sistema" });
  return nav;
}

function buildIntegrations(picked: Set<ModuleKey>) {
  const out: Array<{ name: string; kind: string; optional: boolean }> = [];
  if (picked.has("payments") || picked.has("subscriptions") || picked.has("billing")) out.push({ name: "Stripe", kind: "payments", optional: true });
  if (picked.has("notifications")) out.push({ name: "E-mail transacional", kind: "email", optional: true });
  if (picked.has("files")) out.push({ name: "Object Storage", kind: "storage", optional: true });
  if (picked.has("auth")) out.push({ name: "OAuth (Google)", kind: "oauth", optional: true });
  return out;
}

function prettyEntityLabel(e: Entity, singular = false) {
  const base = (e.label ?? e.name).replace(/_/g, " ");
  if (!singular) return base;
  return base.endsWith("s") ? base.slice(0, -1) : base;
}

/* ============================================================
 * 5) CATEGORY NORMALIZATION
 * ============================================================ */
function normalizeCategory(c?: string): { type: SystemType | string; key: string } {
  const v = (c || "").toLowerCase().trim();
  if (["web", "site", "landing", "landing-page", "institucional"].includes(v)) return { type: "landing", key: "dashboard" };
  if (["saas", "app", "aplicativo", "plataforma", "software"].includes(v)) return { type: "saas", key: "saas" };
  if (["ecommerce", "loja", "loja_virtual", "loja-online", "commerce"].includes(v)) return { type: "ecommerce", key: "ecommerce" };
  if (["dashboard", "painel", "bi", "analytics"].includes(v)) return { type: "dashboard", key: "dashboard" };
  if (["marketplace"].includes(v)) return { type: "marketplace", key: "marketplace" };
  if (["crm"].includes(v)) return { type: "crm", key: "crm" };
  if (["booking", "agenda", "agendamento"].includes(v)) return { type: "booking", key: "booking" };
  if (["internal", "interno", "erp", "operacional"].includes(v)) return { type: "erp", key: "internal" };
  return { type: "saas", key: "saas" };
}

/* ============================================================
 * 6) MAIN — generateSystemSpecLocal
 * ============================================================ */
export function generateSystemSpecLocal(prompt: string, category?: string, blueprint?: ProjectBlueprint): SystemSpec {
  const { type, key } = normalizeCategory(category);
  // R25: fallback NUNCA usa nicho/nome hardcoded. Se houver ProjectBlueprint,
  // ele é a fonte da verdade — módulos/entidades/nicho vêm dele.
  const bpNiche = blueprint?.nicho ?? "";
  const niche = bpNiche || detectNiche(prompt || "");
  const brand = pickBrand(prompt || "", key);

  // 1) Detecta módulos: base da categoria + heurísticas do prompt + módulos do BLUEPRINT.
  const picked = detectIntent(prompt || "", key);
  if (blueprint) {
    for (const k of moduleKeysFromBlueprint(blueprint)) {
      picked.add(k as unknown as Parameters<typeof picked.add>[0]);
    }
  }

  // 2) Garante entidades mínimas obrigatórias por categoria.
  //    IMPORTANTE: "saas" NÃO injeta subscriptions/plans/billing automaticamente
  //    — só entram se o prompt/blueprint pedir explicitamente.
  if (key === "ecommerce") { picked.add("products"); picked.add("orders"); picked.add("cart"); }
  if (key === "saas") { picked.add("users"); }
  if (key === "dashboard") { picked.add("datasets"); picked.add("metrics"); }
  if (key === "marketplace") { picked.add("marketplace"); picked.add("listings"); }
  if (key === "crm") { picked.add("contacts"); picked.add("deals"); picked.add("activities"); }
  if (key === "booking") { picked.add("appointments"); picked.add("services"); picked.add("customers"); }
  if (key === "internal") { picked.add("users"); picked.add("audit"); }

  const pickedArr = [...picked];

  // 3) Composição
  const entities = mergeEntities(pickedArr);
  const statesArr = mergeStates(pickedArr);
  const flows = mergeFlows(pickedArr);
  let seed = mergeSeed(pickedArr);
  const statesByEntity = new Set(statesArr.map((s) => s.entity));

  // R28 — Com nicho ativo, remove seeds genéricos (Ana/Marcos, "Produto 1",
  // Bruna/Felipe, planos SaaS demo) e injeta o seed real do nicho.
  if (niche) {
    const infraSeedEntities = new Set(["users", "customers", "products", "contacts", "subscriptions", "plans", "invoices"]);
    seed = seed.filter((s) => !infraSeedEntities.has(s.entity));
    const nicheBp = resolveNicheBlueprint(niche);
    const entNames = new Set(entities.map((e) => e.name));
    for (const s of nicheBp?.seed ?? []) {
      if (entNames.has(s.entity)) seed.push({ entity: s.entity, records: s.records });
    }
  }


  // 4) Complementação automática — nunca salvar incompleto
  if (entities.length === 0) entities.push(...MODULE_LIBRARY.users.entities);
  if (statesArr.length === 0) {
    statesArr.push({ entity: entities[0].name, machine: [{ name: "ACTIVE", initial: true }, { name: "ARCHIVED", terminal: true }] });
    flows.push({ entity: entities[0].name, from: "ACTIVE", to: "ARCHIVED", trigger: "ARCHIVE", action: {} });
  }

  const modules = buildModules(pickedArr);
  const pages = buildPages(modules, entities);
  const routes = buildRoutes(pages);
  const components = buildComponents(modules);
  const navigation = buildNavigation(modules, pages, niche);
  const integrations = buildIntegrations(picked);


  const audience = blueprint?.publico
    || (niche ? `Equipes do segmento ${niche} e usuários autenticados` : "Equipe operacional e usuários autenticados");
  const goal = blueprint?.objetivo || goalFor(key, niche);

  return {
    systemType: type,
    intention: {
      goal,
      audience,
      business: brand,
      summary: `Arquitetura ${key} gerada por análise semântica${niche ? ` (${niche})` : ""} — ${modules.length} módulos, ${entities.length} entidades, ${pages.length} páginas.`,
      niche,
    },
    entities: entities.map((e) => ({ name: e.name, label: e.label ?? e.name, fields: e.fields, relations: e.relations ?? [] })),
    states: statesArr,
    flows,
    seed,
    roles: ROLES.map((r) => ({ ...r })),
    permissions: buildPermissions(entities, statesByEntity),
    modules,
    pages,
    routes,
    components,
    navigation,
    integrations,
  };
}
