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
  seed: [{ entity: "plans", records: [
    { name: "Free", price: 0, features: { projects: 1 } },
    { name: "Pro", price: 49, features: { projects: 10 } },
    { name: "Business", price: 199, features: { projects: 100 } },
  ]}],
};

const T_DASHBOARD: Template = {
  systemType: "saas",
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
  seed: [{ entity: "datasets", records: [
    { name: "Vendas", source: "manual" }, { name: "Tráfego", source: "ga" },
  ]}],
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
};

const TEMPLATES: Record<string, Template> = {
  ecommerce: T_ECOMMERCE,
  saas: T_SAAS,
  dashboard: T_DASHBOARD,
  marketplace: T_MARKETPLACE,
  internal: T_INTERNAL,
  crm: T_INTERNAL,
};

export function generateSystemSpecLocal(prompt: string, category?: string): SystemSpec {
  const key = (category || "saas").toLowerCase();
  const tpl = TEMPLATES[key] ?? T_SAAS;
  const summary = (prompt || "").trim().slice(0, 240);
  return {
    systemType: tpl.systemType,
    intention: {
      goal: `Sistema ${tpl.systemType} gerado localmente`,
      audience: "",
      business: "",
      summary,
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
  };
}
