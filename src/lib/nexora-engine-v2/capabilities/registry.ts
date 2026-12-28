/**
 * Registro central de capacidades do Motor Universal (puro, extensível).
 * Cada capacidade declara o bloco nativo que a executa, suas dependências
 * obrigatórias e se exige validação no servidor — nenhum botão nasce solto.
 */
export type BlockFamily =
  | "presentation"
  | "commerce"
  | "booking"
  | "records"
  | "routine"
  | "dashboard"
  | "finance"
  | "auth"
  | "media";

export type CapabilityId =
  | "presentation.pages"
  | "presentation.faq"
  | "presentation.contact"
  | "presentation.gallery"
  | "commerce.catalog"
  | "commerce.cart"
  | "commerce.inventory"
  | "commerce.shipping"
  | "commerce.payment"
  | "commerce.coupons"
  | "booking.services"
  | "booking.staff"
  | "booking.slots"
  | "booking.anticollision"
  | "records.crud"
  | "records.search"
  | "records.relations"
  | "records.attachments"
  | "routine.checklist"
  | "routine.progress"
  | "routine.history"
  | "routine.timer"
  | "dashboard.metrics"
  | "dashboard.charts"
  | "dashboard.reports"
  | "finance.ledger"
  | "finance.billing"
  | "finance.cashflow"
  | "auth.accounts"
  | "auth.roles"
  | "data.persistence"
  | "data.isolation"
  | "media.catalog"
  | "media.player";

export type CapabilityRuntime = "local" | "cloud" | "hybrid";

export interface CapabilitySpec {
  id: CapabilityId;
  block: BlockFamily;
  label: string;
  requires: readonly CapabilityId[];
  runtime: CapabilityRuntime;
  serverEnforced: boolean;
}

export interface CapabilityContext {
  itemsCount: number;
  servicesCount: number;
  entitiesCount: number;
  sectionsCount: number;
  featuresCount: number;
  mediaCount: number;
  hasNumericField: boolean;
  hasRelation: boolean;
}

export interface UnmetCondition {
  capability: CapabilityId;
  reason: string;
}

const cap = (
  id: CapabilityId,
  block: BlockFamily,
  label: string,
  requires: readonly CapabilityId[] = [],
  runtime: CapabilityRuntime = "local",
  serverEnforced = false,
): [CapabilityId, CapabilitySpec] => [id, { id, block, label, requires, runtime, serverEnforced }];

export const CAPABILITY_REGISTRY: Readonly<Record<CapabilityId, CapabilitySpec>> = Object.fromEntries([
  // Apresentação institucional
  cap("presentation.pages", "presentation", "Páginas e seções institucionais"),
  cap("presentation.faq", "presentation", "Perguntas frequentes", ["presentation.pages"]),
  cap("presentation.contact", "presentation", "Contato e canais diretos", ["presentation.pages"]),
  cap("presentation.gallery", "presentation", "Galeria de imagens", ["presentation.pages"]),
  // Comércio e vitrine
  cap("commerce.catalog", "commerce", "Catálogo de produtos", ["data.persistence"], "hybrid"),
  cap("commerce.cart", "commerce", "Carrinho de compras", ["commerce.catalog", "data.persistence"], "hybrid"),
  cap("commerce.inventory", "commerce", "Controle de estoque", ["commerce.catalog", "data.isolation"], "cloud", true),
  cap("commerce.shipping", "commerce", "Cálculo de frete", ["commerce.cart"], "hybrid", true),
  cap("commerce.payment", "commerce", "Checkout e pagamento", ["commerce.cart", "data.isolation"], "cloud", true),
  cap("commerce.coupons", "commerce", "Cupons de desconto", ["commerce.cart"], "cloud", true),
  // Agendamento
  cap("booking.services", "booking", "Lista de serviços agendáveis", ["data.persistence"], "hybrid"),
  cap("booking.staff", "booking", "Profissionais e especialistas", ["booking.services"], "hybrid"),
  cap("booking.anticollision", "booking", "Prevenção de conflito de horários", ["data.isolation"], "cloud", true),
  cap("booking.slots", "booking", "Grade de horários disponíveis", ["booking.services", "booking.anticollision"], "cloud", true),
  // Registros e coleções
  cap("records.crud", "records", "Cadastros e formulários", ["data.persistence", "data.isolation"], "hybrid", true),
  cap("records.search", "records", "Busca e filtros", ["records.crud"], "hybrid"),
  cap("records.relations", "records", "Relacionamentos entre registros", ["records.crud", "data.isolation"], "cloud", true),
  cap("records.attachments", "records", "Anexos privados por registro", ["records.crud", "auth.accounts"], "cloud", true),
  // Acompanhamento e rotina
  cap("routine.checklist", "routine", "Tarefas e checklists diários", ["data.persistence"], "hybrid"),
  cap("routine.progress", "routine", "Progresso e metas", ["routine.checklist"], "hybrid"),
  cap("routine.history", "routine", "Histórico de acompanhamento", ["routine.checklist", "data.persistence"], "hybrid"),
  cap("routine.timer", "routine", "Temporizador de sessão", ["routine.checklist"], "local"),
  // Dashboard
  cap("dashboard.metrics", "dashboard", "Indicadores calculados", ["data.persistence"], "hybrid"),
  cap("dashboard.charts", "dashboard", "Gráficos sobre dados reais", ["dashboard.metrics"], "hybrid"),
  cap("dashboard.reports", "dashboard", "Relatórios e exportação", ["dashboard.metrics", "data.isolation"], "hybrid"),
  // Gestão financeira
  cap("finance.ledger", "finance", "Lançamentos de receitas e despesas", ["records.crud", "data.isolation"], "cloud", true),
  cap("finance.cashflow", "finance", "Saldo e fluxo de caixa", ["finance.ledger", "dashboard.metrics"], "cloud", true),
  cap("finance.billing", "finance", "Cobranças e faturas", ["finance.ledger", "auth.accounts"], "cloud", true),
  // Usuários, permissões e dados
  cap("data.persistence", "records", "Persistência estruturada de dados", [], "hybrid"),
  cap("data.isolation", "auth", "Isolamento por projeto e usuário", [], "cloud", true),
  cap("auth.accounts", "auth", "Contas e sessões verificadas", ["data.isolation"], "cloud", true),
  cap("auth.roles", "auth", "Perfis e controle de acesso", ["auth.accounts", "data.isolation"], "cloud", true),
  // Mídia
  cap("media.catalog", "media", "Catálogo de faixas e vídeos", ["data.persistence"], "local"),
  cap("media.player", "media", "Player persistente", ["media.catalog"], "local"),
]) as Readonly<Record<CapabilityId, CapabilitySpec>>;

export const ALL_CAPABILITY_IDS = Object.keys(CAPABILITY_REGISTRY) as readonly CapabilityId[];

export function isCapabilityId(id: string): id is CapabilityId {
  return Object.hasOwn(CAPABILITY_REGISTRY, id);
}

export function getCapability(id: CapabilityId): CapabilitySpec {
  return CAPABILITY_REGISTRY[id];
}

export function listCapabilitiesByBlock(block: BlockFamily): CapabilitySpec[] {
  return Object.values(CAPABILITY_REGISTRY).filter((c) => c.block === block);
}

export interface CapabilityResolution {
  requested: CapabilityId[];
  resolved: CapabilityId[];
  autoAdded: CapabilityId[];
  blocks: BlockFamily[];
  serverEnforced: CapabilityId[];
  unknown: string[];
}

/**
 * Resolve dependências transitivas em ordem topológica (dependência antes do dependente),
 * protegida contra ciclos e IDs desconhecidos.
 */
export function resolveCapabilities(requested: readonly string[]): CapabilityResolution {
  const reqValid: CapabilityId[] = [];
  const unknown: string[] = [];
  for (const raw of requested) {
    if (isCapabilityId(raw)) {
      const id = raw as CapabilityId;
      if (!reqValid.includes(id)) reqValid.push(id);
    } else if (!unknown.includes(raw)) {
      unknown.push(raw);
    }
  }

  const resolved: CapabilityId[] = [];
  const visiting = new Set<CapabilityId>();
  const visited = new Set<CapabilityId>();

  const visit = (id: CapabilityId) => {
    if (visited.has(id) || visiting.has(id)) return;
    visiting.add(id);
    const spec = CAPABILITY_REGISTRY[id];
    for (const dep of spec.requires) visit(dep);
    visiting.delete(id);
    visited.add(id);
    resolved.push(id);
  };

  for (const id of reqValid) visit(id);

  const reqSet = new Set(reqValid);
  const autoAdded = resolved.filter((id) => !reqSet.has(id));
  const blocks = [...new Set(resolved.map((id) => CAPABILITY_REGISTRY[id].block))];
  const serverEnforced = resolved.filter((id) => CAPABILITY_REGISTRY[id].serverEnforced);
  return { requested: reqValid, resolved, autoAdded, blocks, serverEnforced, unknown };
}

/** Verifica se as condições mínimas de dados existem para cada capacidade resolvida. */
export function checkCapabilityConditions(
  resolved: readonly CapabilityId[],
  ctx: CapabilityContext,
): { ok: boolean; unmet: UnmetCondition[] } {
  const unmet: UnmetCondition[] = [];
  const has = (id: CapabilityId) => resolved.includes(id);

  if (has("records.crud") && ctx.entitiesCount === 0) {
    unmet.push({ capability: "records.crud", reason: "Nenhuma entidade de cadastro definida." });
  }
  if (has("records.relations") && !ctx.hasRelation) {
    unmet.push({ capability: "records.relations", reason: "Nenhum relacionamento válido entre entidades." });
  }
  if (has("booking.services") && ctx.servicesCount === 0 && ctx.entitiesCount === 0) {
    unmet.push({ capability: "booking.services", reason: "Nenhum serviço agendável identificado no pedido." });
  }
  if (has("commerce.catalog") && ctx.itemsCount === 0 && ctx.entitiesCount === 0) {
    unmet.push({ capability: "commerce.catalog", reason: "Nenhum produto ou catálogo identificado no pedido." });
  }
  if (has("dashboard.charts") && !ctx.hasNumericField && ctx.entitiesCount === 0) {
    unmet.push({ capability: "dashboard.charts", reason: "Sem fonte de dados estruturada para gráficos." });
  }
  if (has("media.catalog") && ctx.mediaCount === 0) {
    unmet.push({ capability: "media.catalog", reason: "Nenhuma faixa ou vídeo declarado no pedido." });
  }
  return { ok: unmet.length === 0, unmet };
}