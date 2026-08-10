/**
 * Nexora — Business Logic Engine.
 *
 * Infere dinamicamente `EntityDef[]` a partir de um NichePack.
 * O NichePack é usado APENAS como conhecimento (nomes de entidades/módulos/KPIs).
 * Nada é hardcoded por nicho: cada campo, relação e automação sai de heurísticas
 * genéricas sobre os tokens da entidade.
 */

export type FieldType =
  | "text"
  | "textarea"
  | "number"
  | "money"
  | "date"
  | "datetime"
  | "email"
  | "phone"
  | "select"
  | "boolean"
  | "image"
  | "relation";

export type FieldDef = {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: string[];
  relationEntity?: string;
  aiImagePrompt?: string;
};

export type RelationDef = {
  from: string; // this entity
  to: string; // target entity_key
  kind: "belongs_to" | "has_many";
  via: string; // field key
};

/** Estado do movimento financeiro materializado — decidido pela camada de negócio. */
export const FINANCE_MOVEMENT_STATUS = "confirmed";

export type AutomationDef = {
  on: "create" | "update" | "delete";
  effects: Array<
    | { kind: "adjust_stock"; entity: string; delta: "decrement" | "increment"; sourceField: string; qtyField?: string }
    | { kind: "record_finance"; direction: "in" | "out"; amountField: string; descField?: string; status: string }
    | { kind: "refresh_kpi"; kpi: string }
    | { kind: "generate_image"; targetField: string }
    | { kind: "append_history"; entity: string; refField: string }
  >;
};

export type KpiDef = {
  key: string;
  label: string;
  source: string; // entity_key
  agg: "count" | "sum" | "avg" | "count_active";
  field?: string;
  filter?: Record<string, unknown>;
};

export type EntityDef = {
  entityKey: string;
  displayName: string;
  icon: string;
  module: string;
  fields: FieldDef[];
  relations: RelationDef[];
  automations: AutomationDef[];
  kpis: KpiDef[];
  imageGen: { enabled: boolean; promptTemplate?: string };
};

// ────────────────────────────────────────────────────────────────
// Tokenização e heurísticas genéricas (funcionam para qualquer nicho)
// ────────────────────────────────────────────────────────────────
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

const HAS = (t: string, ...needles: string[]) => needles.some((n) => t.includes(n));

/** Tipos de entidade "visual" — geram imagens automaticamente. */
const VISUAL_TOKENS = [
  "prato","produto","cardapio","item","roupa","peca","imovel","quarto",
  "veiculo","carro","servico","pet","animal","obra","brinquedo",
];

/** Entidades que representam "pessoa/cliente". */
const PERSON_TOKENS = [
  "cliente","paciente","aluno","tutor","hospede","lead","contato","usuario","funcionario","professor","medico","corretor","vendedor","garcom","entregador","barbeiro","profissional","responsavel",
];

const iconFor = (t: string): string => {
  if (HAS(t, "prato","cardapio","pedido","cozinha","delivery")) return "🍽️";
  if (HAS(t, "aluno","professor","turma","aula","materia","nota")) return "🎓";
  if (HAS(t, "pet","animal","vacina","tutor","raca")) return "🐾";
  if (HAS(t, "imovel","quarto","reserva","checkin","hospede")) return "🏠";
  if (HAS(t, "produto","estoque","categoria","fornecedor")) return "📦";
  if (HAS(t, "pagamento","financeiro","mensalidade","comissao","fatura")) return "💰";
  if (HAS(t, "agenda","consulta","atendimento","agendamento","visita")) return "📅";
  if (HAS(t, "veiculo","carro","rota","entregador")) return "🚚";
  if (HAS(t, "lead","negocio","proposta","pipeline")) return "🎯";
  if (PERSON_TOKENS.some((p) => t.includes(p))) return "👤";
  return "📋";
};

const humanize = (s: string) =>
  s.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

/** Infere campos genéricos a partir do nome da entidade + contexto do nicho. */
function inferFields(entity: string, allEntities: string[]): FieldDef[] {
  const t = norm(entity);
  const fields: FieldDef[] = [];

  const isPerson = PERSON_TOKENS.some((p) => t.includes(p));
  const isVisual = VISUAL_TOKENS.some((v) => t.includes(v));
  const isFinance = HAS(t, "pagamento","mensalidade","fatura","comissao","cobranca","venda");
  const isSchedule = HAS(t, "agenda","consulta","atendimento","agendamento","visita","reserva","aula","checkin","checkout");

  // Nome (todo mundo tem)
  fields.push({ key: "nome", label: isPerson ? "Nome completo" : "Nome", type: "text", required: true });

  if (isPerson) {
    fields.push({ key: "telefone", label: "Telefone / WhatsApp", type: "phone" });
    fields.push({ key: "email", label: "E-mail", type: "email" });
    if (HAS(t, "aluno")) fields.push({ key: "plano", label: "Plano", type: "select", options: ["Mensal","Trimestral","Anual","Diária"] });
    if (HAS(t, "paciente")) fields.push({ key: "convenio", label: "Convênio", type: "text" });
    if (HAS(t, "pet","animal")) {
      fields.push({ key: "especie", label: "Espécie", type: "select", options: ["Cão","Gato","Ave","Outro"] });
      fields.push({ key: "raca", label: "Raça", type: "text" });
    }
  }

  if (isVisual) {
    fields.push({ key: "categoria", label: "Categoria", type: "text" });
    fields.push({ key: "preco", label: "Preço", type: "money", required: true });
    fields.push({ key: "estoque", label: "Estoque", type: "number" });
    fields.push({ key: "imagem", label: "Imagem", type: "image", aiImagePrompt: `${humanize(entity)}: {nome}, {descricao}` });
    fields.push({ key: "descricao", label: "Descrição", type: "textarea" });
  }

  if (isFinance) {
    fields.push({ key: "valor", label: "Valor", type: "money", required: true });
    fields.push({ key: "forma_pagamento", label: "Forma de pagamento", type: "select", options: ["Dinheiro","Pix","Cartão de crédito","Cartão de débito","Boleto"] });
    fields.push({ key: "data", label: "Data", type: "date", required: true });
    fields.push({ key: "status", label: "Status", type: "select", options: ["Pendente","Pago","Cancelado"] });
    fields.push({ key: "observacao", label: "Observação", type: "textarea" });
  }

  if (isSchedule) {
    fields.push({ key: "inicio", label: "Início", type: "datetime", required: true });
    fields.push({ key: "fim", label: "Fim", type: "datetime" });
    fields.push({ key: "status", label: "Status", type: "select", options: ["Agendado","Confirmado","Concluído","Cancelado"] });
    fields.push({ key: "observacao", label: "Observações", type: "textarea" });
  }

  // Relações inferidas: se existe entidade "cliente|paciente|aluno|tutor|pet|imovel", conecta.
  for (const other of allEntities) {
    if (norm(other) === t) continue;
    const ot = norm(other);
    if (PERSON_TOKENS.some((p) => ot.includes(p)) && !isPerson) {
      if (!fields.find((f) => f.key === ot)) {
        fields.push({ key: ot, label: humanize(other), type: "relation", relationEntity: ot });
      }
    }
  }

  // Fallback genérico
  if (fields.length <= 1) {
    fields.push({ key: "descricao", label: "Descrição", type: "textarea" });
    fields.push({ key: "status", label: "Status", type: "select", options: ["Ativo","Inativo"] });
  }

  return fields;
}

function inferRelations(entity: string, fields: FieldDef[]): RelationDef[] {
  return fields
    .filter((f) => f.type === "relation" && f.relationEntity)
    .map((f) => ({ from: norm(entity), to: f.relationEntity!, kind: "belongs_to", via: f.key }));
}

function inferAutomations(entity: string, fields: FieldDef[], allEntities: string[]): AutomationDef[] {
  const t = norm(entity);
  const has = (k: string) => fields.some((f) => f.key === k);
  const createFx: AutomationDef["effects"] = [];
  const updateFx: AutomationDef["effects"] = [];
  const deleteFx: AutomationDef["effects"] = [];

  // Pedido / venda → estoque + financeiro (delete reverte)
  if (HAS(t, "pedido","venda","comanda")) {
    const stockEntity = allEntities.map(norm).find((e) => HAS(e, "produto","prato","item","estoque"));
    if (stockEntity) {
      createFx.push({ kind: "adjust_stock", entity: stockEntity, delta: "decrement", sourceField: "itens" });
      deleteFx.push({ kind: "adjust_stock", entity: stockEntity, delta: "increment", sourceField: "itens" });
    }
    createFx.push({ kind: "record_finance", direction: "in", amountField: "total", descField: "nome", status: FINANCE_MOVEMENT_STATUS });
    createFx.push({ kind: "refresh_kpi", kpi: "receita" });
    updateFx.push({ kind: "refresh_kpi", kpi: "receita" });
    deleteFx.push({ kind: "refresh_kpi", kpi: "receita" });
  }

  // Pagamento / fatura → financeiro
  if (HAS(t, "pagamento","mensalidade","fatura","cobranca")) {
    createFx.push({ kind: "record_finance", direction: "in", amountField: "valor", descField: "nome", status: FINANCE_MOVEMENT_STATUS });
    createFx.push({ kind: "refresh_kpi", kpi: "faturamento" });
    updateFx.push({ kind: "refresh_kpi", kpi: "faturamento" });
    deleteFx.push({ kind: "refresh_kpi", kpi: "faturamento" });
  }

  // Agenda / consulta → histórico do cliente
  if (HAS(t, "consulta","atendimento","agendamento","visita","aula")) {
    const target = allEntities.map(norm).find((e) => PERSON_TOKENS.some((p) => e.includes(p)));
    if (target) createFx.push({ kind: "append_history", entity: target, refField: target });
    createFx.push({ kind: "refresh_kpi", kpi: `${t}_hoje` });
    updateFx.push({ kind: "refresh_kpi", kpi: `${t}_hoje` });
    deleteFx.push({ kind: "refresh_kpi", kpi: `${t}_hoje` });
  }

  // Pessoa → contadores
  if (PERSON_TOKENS.some((p) => t.includes(p))) {
    createFx.push({ kind: "refresh_kpi", kpi: `total_${t}` });
    updateFx.push({ kind: "refresh_kpi", kpi: `${t}_ativos` });
    deleteFx.push({ kind: "refresh_kpi", kpi: `total_${t}` });
  }

  // Item visual → gerar imagem
  if (has("imagem") && VISUAL_TOKENS.some((v) => t.includes(v))) {
    createFx.push({ kind: "generate_image", targetField: "imagem" });
  }

  const out: AutomationDef[] = [];
  if (createFx.length) out.push({ on: "create", effects: createFx });
  if (updateFx.length) out.push({ on: "update", effects: updateFx });
  if (deleteFx.length) out.push({ on: "delete", effects: deleteFx });
  return out;
}

function inferKpis(entity: string, fields: FieldDef[]): KpiDef[] {
  const t = norm(entity);
  const kpis: KpiDef[] = [];
  const label = humanize(entity);

  if (PERSON_TOKENS.some((p) => t.includes(p))) {
    kpis.push({ key: `total_${t}`, label: `Total de ${label}s`, source: t, agg: "count" });
    kpis.push({ key: `${t}_ativos`, label: `${label}s ativos`, source: t, agg: "count_active" });
  }
  if (fields.some((f) => f.key === "valor" || f.key === "preco")) {
    kpis.push({ key: `receita_${t}`, label: `Receita — ${label}`, source: t, agg: "sum", field: fields.some((f) => f.key === "valor") ? "valor" : "preco" });
  }
  if (HAS(t, "consulta","atendimento","agendamento","visita","aula","pedido")) {
    kpis.push({ key: `${t}_hoje`, label: `${label} hoje`, source: t, agg: "count" });
  }
  return kpis;
}

// ────────────────────────────────────────────────────────────────
// API pública
// ────────────────────────────────────────────────────────────────
export type NicheKnowledgeInput = {
  entities?: string[];
  modules?: string[];
  kpis?: string[];
} | null | undefined;

export function inferEntityDefs(pack: NicheKnowledgeInput): EntityDef[] {
  const entities = (pack?.entities ?? []).map((e) => e.trim()).filter(Boolean);
  if (!entities.length) return [];
  const modules = pack?.modules ?? [];

  return entities.map((raw) => {
    const entityKey = norm(raw);
    const t = entityKey;
    const isVisual = VISUAL_TOKENS.some((v) => t.includes(v));
    const fields = inferFields(raw, entities);
    // módulo mais próximo pelo token
    const modMatch =
      modules.find((m) => norm(m).includes(t)) ||
      modules.find((m) => t.includes(norm(m).split(" ")[0])) ||
      humanize(raw);
    return {
      entityKey,
      displayName: humanize(raw),
      icon: iconFor(t),
      module: modMatch,
      fields,
      relations: inferRelations(raw, fields),
      automations: inferAutomations(raw, fields, entities),
      kpis: inferKpis(raw, fields),
      imageGen: {
        enabled: isVisual && fields.some((f) => f.type === "image"),
        promptTemplate: isVisual ? `${humanize(raw)} profissional, foto realista de alta qualidade: {nome}. {descricao}` : undefined,
      },
    };
  });
}

/** Verifica se o SaaS terá dashboard alimentado por dados reais. */
export function summarizeBusinessLogic(defs: EntityDef[]) {
  return {
    entityCount: defs.length,
    automationCount: defs.reduce((s, d) => s + d.automations.length, 0),
    kpiCount: defs.reduce((s, d) => s + d.kpis.length, 0),
    hasImageGen: defs.some((d) => d.imageGen.enabled),
    modules: [...new Set(defs.map((d) => d.module))],
  };
}

/* ────────────────────────────────────────────────────────────────
 * B2 — CAMADA DE PROJEÇÃO PERSISTIDA DO RUNTIME.
 *
 * O Adapter (event-engine.ts) é EXECUTOR PURO e não pode tocar a
 * tabela de manifesto (`saas_entity_defs`) — nem para ler, nem para
 * escrever. Toda materialização física do manifesto acontece aqui,
 * sempre depois de o Runtime ter declarado a operação autorizada.
 * ──────────────────────────────────────────────────────────────── */

type ProjectionClient = {
  from: (table: string) => any;
};

export type PersistedEntityDefRow = {
  project_id: string;
  tenant_id: string;
  organization_id: string;
  owner_id: string;
  entity_key: string;
  display_name: string;
  icon: string | null;
  module: string;
  fields: unknown;
  relations: unknown;
  automations: unknown;
  kpis: unknown;
  image_gen: unknown;
};

/** Materializa o manifesto projetado. Chamado só sob decisão do Runtime. */
export async function persistEntityDefProjection(
  supabase: ProjectionClient,
  rows: PersistedEntityDefRow[],
): Promise<void> {
  const { error } = await supabase
    .from("saas_entity_defs")
    .upsert(rows as never, { onConflict: "project_id,entity_key" });
  if (error) throw new Error(error.message);
  // A projeção é fonte-de-runtime: invalidar o Runtime cacheado evita servir
  // regras antigas após a materialização (import dinâmico evita ciclo).
  const projectIds = [...new Set(rows.map((r) => (r as { project_id?: string }).project_id).filter(Boolean))] as string[];
  const { invalidateBusinessRuntimeCache } = await import("../business-runtime-factory.server");
  if (projectIds.length) {
    for (const id of projectIds) {
      const tenantId = (rows.find(r => r.project_id === id) as any)?.tenant_id;
      if (tenantId) await invalidateBusinessRuntimeCache(id, tenantId);
    }
  }
}

/** Lê a projeção de KPIs já materializada (nunca regras de comportamento). */
export async function readKpiProjection(
  supabase: ProjectionClient,
  args: { projectId: string; tenantId: string },
): Promise<Array<{ entity_key: string; kpis: KpiDef[] }>> {
  const { data } = await supabase
    .from("saas_entity_defs")
    .select("entity_key, kpis")
    .eq("project_id", args.projectId)
    .eq("tenant_id", args.tenantId);
  return ((data ?? []) as Array<{ entity_key: string; kpis: KpiDef[] | null }>).map((d) => ({
    entity_key: d.entity_key,
    kpis: (d.kpis ?? []) as KpiDef[],
  }));
}
