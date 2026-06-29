/**
 * NEXORA — LOCAL DETERMINISTIC SYSTEM SPEC ENGINE
 * Zero dependência de IA externa. Gera SystemSpec válido a partir de templates
 * fixos por categoria. Output nunca vazio, nunca falha.
 */
import type { SystemSpec, SystemType } from "./system-spec.server";

type TplEntity = {
  name: string;
  label?: string;
  fields: Array<{ name: string; type: "string" | "text" | "number" | "boolean" | "date" | "image" | "url" | "json" | "ref"; required?: boolean; label?: string; ref?: string }>;
  relations?: Array<{ to: string; kind: "belongs_to" | "has_many" | "many_to_many" }>;
};

type Template = {
  systemType: SystemType;
  entities: TplEntity[];
  states: Array<{ entity: string; machine: Array<{ name: string; label?: string; initial?: boolean; terminal?: boolean }> }>;
  flows: Array<{ entity: string; from: string; to: string; trigger: string; action?: Record<string, unknown> }>;
  seed?: Array<{ entity: string; records: Record<string, unknown>[] }>;
};

const BRAND_POOLS: Record<string, string[]> = {
  saas: ["ClientFlow", "Operatta", "MetricDesk", "Nuvia CRM"],
  ecommerce: ["Cartiva", "VitrineX", "Compra Ágil", "PrimeLoja"],
  dashboard: ["DataPulse", "InsightOS", "MetricHub", "Clarity BI"],
  marketplace: ["MarketHub", "VendaMatriz", "SellerGrid", "TradeFlow"],
  internal: ["NexoOps", "CoreDesk", "Gestor Pro", "FlowOffice"],
  crm: ["NexoOps", "CoreDesk", "Gestor Pro", "FlowOffice"],
};

function hashText(value: string) {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  return hash;
}

function pickBrand(prompt: string, category: string) {
  const pool = BRAND_POOLS[category] ?? BRAND_POOLS.saas;
  return pool[hashText(`${category}:${prompt}`) % pool.length];
}

function goalFor(systemType: SystemType | string) {
  const goals: Record<string, string> = {
    saas: "Centralizar usuários, planos, assinaturas e sessões em uma plataforma operacional.",
    ecommerce: "Operar catálogo, carrinho, pedidos e pagamento em uma loja digital completa.",
    dashboard: "Consolidar bases, métricas e acompanhamento executivo em painéis acionáveis.",
    marketplace: "Conectar vendedores, compradores, anúncios e transações em um ecossistema seguro.",
    crm: "Organizar contatos, oportunidades e atividades comerciais em um fluxo de gestão.",
  };
  return goals[systemType] ?? "Operar dados, estados e fluxos do negócio em um sistema estruturado.";
}

const T_ECOMMERCE: Template = {
  systemType: "ecommerce",
  entities: [
    { name: "products", fields: [
      { name: "title", type: "string", required: true },
      { name: "description", type: "text" },
      { name: "price", type: "number", required: true },
      { name: "image", type: "image" },
      { name: "stock", type: "number" },
    ]},
    { name: "cart_items", fields: [
      { name: "product_id", type: "ref", ref: "products", required: true },
      { name: "quantity", type: "number", required: true },
    ], relations: [{ to: "products", kind: "belongs_to" }] },
    { name: "orders", fields: [
      { name: "total", type: "number", required: true },
      { name: "customer_email", type: "string", required: true },
      { name: "shipping_address", type: "text" },
    ]},
  ],
  states: [{ entity: "orders", machine: [
    { name: "NEW", initial: true }, { name: "IN_CART" }, { name: "CHECKOUT" },
    { name: "PAID" }, { name: "FULFILLED", terminal: true }, { name: "CANCELED", terminal: true },
  ]}],
  flows: [
    { entity: "orders", from: "NEW", to: "IN_CART", trigger: "ADD_ITEM" },
    { entity: "orders", from: "IN_CART", to: "CHECKOUT", trigger: "BEGIN_CHECKOUT" },
    { entity: "orders", from: "CHECKOUT", to: "PAID", trigger: "CONFIRM_PAYMENT" },
    { entity: "orders", from: "PAID", to: "FULFILLED", trigger: "SHIP" },
    { entity: "orders", from: "CHECKOUT", to: "CANCELED", trigger: "CANCEL" },
  ],
  seed: [{ entity: "products", records: [
    { title: "Produto 1", description: "Item exemplo", price: 99.9, stock: 10 },
    { title: "Produto 2", description: "Item exemplo", price: 149.9, stock: 5 },
    { title: "Produto 3", description: "Item exemplo", price: 199.9, stock: 8 },
  ]}],
};

const T_SAAS: Template = {
  systemType: "saas",
  entities: [
    { name: "users", fields: [
      { name: "email", type: "string", required: true },
      { name: "name", type: "string" },
    ]},
    { name: "plans", fields: [
      { name: "name", type: "string", required: true },
      { name: "price", type: "number", required: true },
      { name: "features", type: "json" },
    ]},
    { name: "subscriptions", fields: [
      { name: "user_id", type: "ref", ref: "users", required: true },
      { name: "plan_id", type: "ref", ref: "plans", required: true },
      { name: "started_at", type: "date" },
    ], relations: [{ to: "users", kind: "belongs_to" }, { to: "plans", kind: "belongs_to" }] },
    { name: "sessions", fields: [
      { name: "user_id", type: "ref", ref: "users", required: true },
      { name: "token", type: "string" },
    ], relations: [{ to: "users", kind: "belongs_to" }] },
  ],
  states: [{ entity: "subscriptions", machine: [
    { name: "TRIAL", initial: true }, { name: "ACTIVE" }, { name: "PAST_DUE" },
    { name: "CANCELED", terminal: true },
  ]}],
  flows: [
    { entity: "subscriptions", from: "TRIAL", to: "ACTIVE", trigger: "PAY" },
    { entity: "subscriptions", from: "ACTIVE", to: "PAST_DUE", trigger: "PAYMENT_FAIL" },
    { entity: "subscriptions", from: "PAST_DUE", to: "ACTIVE", trigger: "RETRY_OK" },
    { entity: "subscriptions", from: "ACTIVE", to: "CANCELED", trigger: "CANCEL" },
  ],
  seed: [
    { entity: "users", records: [
      { email: "ana@empresa.com", name: "Ana Costa" },
      { email: "marcos@empresa.com", name: "Marcos Lima" },
    ]},
    { entity: "plans", records: [
      { name: "Free", price: 0, features: { projects: 1 } },
      { name: "Pro", price: 49, features: { projects: 10 } },
      { name: "Business", price: 199, features: { projects: 100 } },
    ]},
    { entity: "subscriptions", records: [
      { user_id: "ana@empresa.com", plan_id: "Pro", started_at: "2026-06-01", __state: "TRIAL" },
      { user_id: "marcos@empresa.com", plan_id: "Business", started_at: "2026-06-12", __state: "ACTIVE" },
    ]},
  ],
};

const T_DASHBOARD: Template = {
  systemType: "dashboard",
  entities: [
    { name: "users", fields: [{ name: "email", type: "string", required: true }, { name: "name", type: "string" }] },
    { name: "datasets", fields: [
      { name: "name", type: "string", required: true },
      { name: "source", type: "string" },
      { name: "schema", type: "json" },
    ]},
    { name: "metrics", fields: [
      { name: "dataset_id", type: "ref", ref: "datasets", required: true },
      { name: "key", type: "string", required: true },
      { name: "value", type: "number", required: true },
      { name: "captured_at", type: "date" },
    ], relations: [{ to: "datasets", kind: "belongs_to" }] },
  ],
  states: [{ entity: "datasets", machine: [
    { name: "EMPTY", initial: true }, { name: "LOADING" }, { name: "LOADED" }, { name: "ERROR", terminal: true },
  ]}],
  flows: [
    { entity: "datasets", from: "EMPTY", to: "LOADING", trigger: "INGEST" },
    { entity: "datasets", from: "LOADING", to: "LOADED", trigger: "OK" },
    { entity: "datasets", from: "LOADING", to: "ERROR", trigger: "FAIL" },
  ],
  seed: [
    { entity: "datasets", records: [
      { name: "Vendas", source: "manual", schema: { columns: ["date", "revenue"] }, __state: "LOADED" },
      { name: "Tráfego", source: "analytics", schema: { columns: ["channel", "visits"] }, __state: "LOADING" },
    ]},
    { entity: "metrics", records: [
      { dataset_id: "Vendas", key: "Receita mensal", value: 82450, captured_at: "2026-06-28" },
      { dataset_id: "Tráfego", key: "Visitantes", value: 18420, captured_at: "2026-06-28" },
    ]},
  ],
};

const T_MARKETPLACE: Template = {
  systemType: "marketplace",
  entities: [
    { name: "sellers", fields: [{ name: "name", type: "string", required: true }, { name: "email", type: "string", required: true }] },
    { name: "buyers", fields: [{ name: "name", type: "string", required: true }, { name: "email", type: "string", required: true }] },
    { name: "listings", fields: [
      { name: "seller_id", type: "ref", ref: "sellers", required: true },
      { name: "title", type: "string", required: true },
      { name: "price", type: "number", required: true },
      { name: "image", type: "image" },
    ], relations: [{ to: "sellers", kind: "belongs_to" }] },
    { name: "transactions", fields: [
      { name: "listing_id", type: "ref", ref: "listings", required: true },
      { name: "buyer_id", type: "ref", ref: "buyers", required: true },
      { name: "amount", type: "number", required: true },
    ], relations: [{ to: "listings", kind: "belongs_to" }, { to: "buyers", kind: "belongs_to" }] },
  ],
  states: [{ entity: "transactions", machine: [
    { name: "PENDING", initial: true }, { name: "PAID" }, { name: "SETTLED", terminal: true }, { name: "REFUNDED", terminal: true },
  ]}],
  flows: [
    { entity: "transactions", from: "PENDING", to: "PAID", trigger: "PAY" },
    { entity: "transactions", from: "PAID", to: "SETTLED", trigger: "PAYOUT" },
    { entity: "transactions", from: "PAID", to: "REFUNDED", trigger: "REFUND" },
  ],
  seed: [
    { entity: "sellers", records: [
      { name: "Loja Atlas", email: "seller@atlas.com" },
      { name: "Studio Norte", email: "seller@studio.com" },
    ]},
    { entity: "buyers", records: [
      { name: "Camila Rocha", email: "camila@email.com" },
      { name: "Rafael Dias", email: "rafael@email.com" },
    ]},
    { entity: "listings", records: [
      { seller_id: "Loja Atlas", title: "Oferta destaque", price: 149.9 },
      { seller_id: "Studio Norte", title: "Serviço premium", price: 399.9 },
    ]},
    { entity: "transactions", records: [
      { listing_id: "Oferta destaque", buyer_id: "Camila Rocha", amount: 149.9, __state: "PENDING" },
      { listing_id: "Serviço premium", buyer_id: "Rafael Dias", amount: 399.9, __state: "PAID" },
    ]},
  ],
};

const T_INTERNAL: Template = {
  systemType: "crm",
  entities: [
    { name: "contacts", fields: [
      { name: "name", type: "string", required: true }, { name: "email", type: "string" }, { name: "phone", type: "string" },
    ]},
    { name: "deals", fields: [
      { name: "contact_id", type: "ref", ref: "contacts", required: true },
      { name: "title", type: "string", required: true },
      { name: "value", type: "number" },
    ], relations: [{ to: "contacts", kind: "belongs_to" }] },
    { name: "activities", fields: [
      { name: "deal_id", type: "ref", ref: "deals", required: true },
      { name: "note", type: "text" },
      { name: "at", type: "date" },
    ], relations: [{ to: "deals", kind: "belongs_to" }] },
  ],
  states: [{ entity: "deals", machine: [
    { name: "LEAD", initial: true }, { name: "QUALIFIED" }, { name: "PROPOSAL" },
    { name: "WON", terminal: true }, { name: "LOST", terminal: true },
  ]}],
  flows: [
    { entity: "deals", from: "LEAD", to: "QUALIFIED", trigger: "QUALIFY" },
    { entity: "deals", from: "QUALIFIED", to: "PROPOSAL", trigger: "SEND_PROPOSAL" },
    { entity: "deals", from: "PROPOSAL", to: "WON", trigger: "WIN" },
    { entity: "deals", from: "PROPOSAL", to: "LOST", trigger: "LOSE" },
  ],
  seed: [
    { entity: "contacts", records: [
      { name: "Bruna Alves", email: "bruna@empresa.com", phone: "+55 11 90000-0001" },
      { name: "Felipe Moraes", email: "felipe@empresa.com", phone: "+55 11 90000-0002" },
    ]},
    { entity: "deals", records: [
      { contact_id: "Bruna Alves", title: "Implantação anual", value: 18000, __state: "LEAD" },
      { contact_id: "Felipe Moraes", title: "Expansão de contrato", value: 42000, __state: "PROPOSAL" },
    ]},
    { entity: "activities", records: [
      { deal_id: "Implantação anual", note: "Diagnóstico inicial concluído", at: "2026-06-28" },
      { deal_id: "Expansão de contrato", note: "Proposta enviada", at: "2026-06-27" },
    ]},
  ],
};

const TEMPLATES: Record<string, Template> = {
  ecommerce: T_ECOMMERCE,
  saas: T_SAAS,
  dashboard: T_DASHBOARD,
  marketplace: T_MARKETPLACE,
  internal: T_INTERNAL,
  crm: T_INTERNAL,
};

/** Papéis padrão de qualquer sistema gerado. */
const DEFAULT_ROLES = [
  { name: "admin", label: "Administrador", description: "Acesso total — gestão, dados e configurações.", isDefault: false },
  { name: "member", label: "Membro", description: "Cria e edita os próprios dados, sem excluir.", isDefault: true },
  { name: "viewer", label: "Visitante", description: "Somente leitura.", isDefault: false },
] as const;

function buildDefaultPermissions(entities: TplEntity[], statesByEntity: Set<string>) {
  const perms: Array<{ role: string; entity: string; canView: boolean; canCreate: boolean; canUpdate: boolean; canDelete: boolean; canTransition: boolean }> = [];
  for (const e of entities) {
    const hasState = statesByEntity.has(e.name);
    perms.push({ role: "admin",  entity: e.name, canView: true,  canCreate: true,  canUpdate: true,  canDelete: true,  canTransition: hasState });
    perms.push({ role: "member", entity: e.name, canView: true,  canCreate: true,  canUpdate: true,  canDelete: false, canTransition: hasState });
    perms.push({ role: "viewer", entity: e.name, canView: true,  canCreate: false, canUpdate: false, canDelete: false, canTransition: false });
  }
  return perms;
}

export function generateSystemSpecLocal(prompt: string, category?: string): SystemSpec {
  const key = (category || "saas").toLowerCase();
  const tpl = TEMPLATES[key] ?? T_SAAS;
  const brand = pickBrand(prompt || "", TEMPLATES[key] ? key : "saas");
  const statesByEntity = new Set(tpl.states.map((s) => s.entity));
  return {
    systemType: tpl.systemType,
    intention: {
      goal: goalFor(tpl.systemType),
      audience: "Equipe operacional e usuários autenticados",
      business: brand,
      summary: `Arquitetura ${tpl.systemType} gerada por template local data-first.`,
    },
    entities: tpl.entities.map((e) => ({
      name: e.name,
      label: e.label ?? e.name,
      fields: e.fields,
      relations: e.relations ?? [],
    })),
    states: tpl.states,
    flows: tpl.flows.map((f) => ({ ...f, action: f.action ?? {} })),
    seed: tpl.seed ?? [],
    roles: DEFAULT_ROLES.map((r) => ({ ...r })),
    permissions: buildDefaultPermissions(tpl.entities, statesByEntity),
  };
}

