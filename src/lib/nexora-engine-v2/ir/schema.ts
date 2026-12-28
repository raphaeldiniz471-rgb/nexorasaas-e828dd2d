/**
 * Universal IR (Representação Intermediária) — contrato neutro e versionado
 * entre a leitura de intenção (`universal-intent.ts`) e o compilador universal.
 * Independente de HTML/CSS: descreve módulos, entidades, telas, fluxos, permissões e capacidades.
 */
import { z } from "zod";
import { CAPABILITY_REGISTRY, isCapabilityId, type BlockFamily, type CapabilityId } from "../capabilities/registry";
import type { EntityView, FieldType } from "../structure";
import type { Lane } from "../universal-intent";
import { commerceContractSchema, validateCommerceContract, type CommerceContract } from "./commerce";

export const IR_VERSION = "nexora.ir.v1" as const;

const BLOCK_FAMILIES = [
  "presentation", "commerce", "booking", "records", "routine", "dashboard", "finance", "auth", "media",
] as const satisfies readonly BlockFamily[];

const FIELD_TYPES = [
  "text", "email", "phone", "number", "money", "date", "datetime", "status", "longtext", "calc",
] as const satisfies readonly FieldType[];

const ENTITY_VIEWS = [
  "table", "kanban", "cards", "master_detail", "timeline", "calendar", "pos",
] as const satisfies readonly EntityView[];

const capabilityIdSchema = z.string().refine((v): v is CapabilityId => isCapabilityId(v), {
  message: "Capacidade desconhecida no registro.",
});

export const irFieldSchema = z.object({
  name: z.string().min(1),
  label: z.string().min(1),
  type: z.enum(FIELD_TYPES),
  required: z.boolean(),
  options: z.array(z.string().min(1)).optional(),
  expr: z.string().min(1).optional(),
});

export const irRelationSchema = z.object({
  field: z.string().min(1),
  targetEntity: z.string().min(1),
  cardinality: z.enum(["many_to_one", "one_to_many"]),
  onDelete: z.enum(["restrict", "set_null"]),
});

export const irEntitySchema = z.object({
  slug: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/),
  label: z.string().min(1),
  singular: z.string().min(1),
  fields: z.array(irFieldSchema).min(1),
  view: z.enum(ENTITY_VIEWS),
  relations: z.array(irRelationSchema),
});

export const irScreenSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/),
  path: z.string().min(1),
  label: z.string().min(1),
  access: z.enum(["public", "authenticated", "owner"]),
  blocks: z.array(z.enum(BLOCK_FAMILIES)).min(1),
  entitySlug: z.string().min(1).nullable(),
});

export const irModuleSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/),
  block: z.enum(BLOCK_FAMILIES),
  label: z.string().min(1),
  capabilities: z.array(capabilityIdSchema).min(1),
  entitySlugs: z.array(z.string().min(1)),
  screenIds: z.array(z.string().min(1)),
});

export const irFlowSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  trigger: z.string().min(1),
  fromScreen: z.string().min(1),
  toScreen: z.string().min(1).nullable(),
  capabilities: z.array(capabilityIdSchema).min(1),
  serverEnforced: z.boolean(),
});


const applicationBaseSchema = z.object({
  brand: z.string().min(1).max(80),
  tagline: z.string().max(160).nullable(),
  accentColor: z.string().regex(/^#[0-9a-f]{6}$/i).nullable(),
});
const declaredApplicationTabSchema = z.object({
  title: z.string().min(1).max(45),
  lines: z.array(z.string().max(1000)).max(20),
  icon: z.string().max(2000),
});
const collectionShape = {
  noun: z.string().min(1).max(60), plural: z.string().min(1).max(80),
  icon: z.string().min(1).max(40), color: z.string().min(1).max(60),
  categories: z.array(z.string().min(1).max(80)).max(100),
  fields: z.array(z.object({
    key: z.string().min(1).max(60), label: z.string().min(1).max(100),
    type: z.enum(["text", "long", "date", "number", "select", "check", "money"]),
    options: z.array(z.string().max(100)).max(100).optional(),
  })).max(100),
  tabs: z.array(z.string().max(45)).max(6),
  samples: z.array(z.record(z.string())).max(200),
  tools: z.array(z.object({
    id: z.enum(["timer", "pomodoro", "checklist", "counter", "scaler", "streak", "budget", "quicknote", "custom"]),
    label: z.string().min(1).max(80), min: z.number().finite().optional(),
    inputs: z.array(z.string().max(80)).max(3).optional(),
    op: z.enum(["sum", "mul", "div", "diff", "pct", "avg"]).optional(),
    unit: z.string().max(24).optional(),
  })).max(20),
};
export const deliveryApplicationSchema = applicationBaseSchema.extend({
  lane: z.literal("delivery"),
  delivery: z.object({
    items: z.array(z.object({
      name: z.string().min(1).max(160), priceBrl: z.string().nullable(),
      priceCents: z.number().int().nonnegative().nullable(), description: z.string().nullable(),
      category: z.string().nullable(), image: z.string().nullable(),
    })).max(200),
    addons: z.array(z.object({ name: z.string().min(1), priceCents: z.number().int().positive() })).max(100),
    deliveryFeeCents: z.number().int().nonnegative().nullable(),
    freeDeliveryOverCents: z.number().int().nonnegative().nullable(),
    payments: z.array(z.string().min(1)).max(20), trackingSteps: z.array(z.string().min(1)).max(20),
    hasAdmin: z.boolean(), courierMarker: z.string().min(1).max(32), pixKey: z.string().nullable(),
  }).strict(),
}).strict();
export const bookingApplicationSchema = applicationBaseSchema.extend({
  lane: z.literal("booking"),
  booking: z.object({
    services: z.array(z.object({
      name: z.string().min(1).max(160), priceCents: z.number().int().nonnegative().nullable(),
      priceBrl: z.string().nullable(), minutes: z.number().int().nonnegative(), category: z.string().nullable(),
    })).max(200),
    staff: z.array(z.object({ name: z.string().min(1).max(80), role: z.string().nullable() })).max(50),
    hours: z.object({ open: z.number().int().min(0).max(24), close: z.number().int().min(0).max(24) }).strict(),
    closedDays: z.array(z.number().int().min(0).max(6)).max(7), whatsapp: z.string().nullable(),
  }).strict(),
}).strict();
const onboardingFlowSchema = z.object({
  niche: z.enum(["fitness", "nutrition", "study", "finance", "skincare", "habits", "language"]),
  title: z.string().min(1).max(100),
  steps: z.array(z.object({
    id: z.string().min(1).max(40), q: z.string().min(1).max(300), t: z.enum(["text", "num", "opt"]),
    opts: z.array(z.object({ l: z.string(), v: z.string(), next: z.string().optional() })).optional(),
    next: z.string().optional(), min: z.number().optional(), max: z.number().optional(),
  })).max(50),
}).strict();
export const modularApplicationSchema = applicationBaseSchema.extend({
  lane: z.literal("modular"),
  routine: z.object({
    timerSeconds: z.number().int().nonnegative(),
    features: z.array(z.object({
      name: z.string().min(1).max(100), detail: z.string().max(500),
      widgetKind: z.enum(["session", "scale", "water", "dose", "journal", "goal", "task"]),
    })).max(100),
    onboarding: z.object({
      askGoal: z.boolean(), askLevel: z.boolean(), askTime: z.boolean(), flow: onboardingFlowSchema.nullable(),
    }).strict().nullable(),
  }).strict(),
}).strict();
export const chameleonApplicationSchema = applicationBaseSchema.extend({
  lane: z.literal("chameleon"), collection: z.object(collectionShape).strict(),
}).strict();
export const chameleonTabsApplicationSchema = applicationBaseSchema.extend({
  lane: z.literal("chameleon-tabs"), declaredTabs: z.array(declaredApplicationTabSchema).min(2).max(6),
  collection: z.object(collectionShape).strict(),
}).strict();
export const tabsApplicationSchema = applicationBaseSchema.extend({
  lane: z.literal("tabs"),
  tabs: z.object({
    declaredTabs: z.array(declaredApplicationTabSchema).min(2).max(6),
    pixKey: z.string().nullable(), whatsapp: z.string().nullable(),
  }).strict(),
}).strict();
export const mediaApplicationSchema = applicationBaseSchema.extend({
  lane: z.literal("media"),
  media: z.object({
    tracks: z.array(z.object({
      name: z.string().min(1).max(160), by: z.string().nullable(), genre: z.string().max(80),
      src: z.string().url().nullable(), type: z.enum(["audio", "video", "youtube", "vimeo", "hls"]).nullable(),
      image: z.string().url().nullable(), description: z.string().nullable(), duration: z.string().nullable(),
    })).max(500),
    isVideo: z.boolean(),
  }).strict(),
}).strict();
export const screensApplicationSchema = applicationBaseSchema.extend({
  lane: z.literal("screens"),
  screens: z.array(z.object({
    title: z.string().min(1).max(80), lines: z.array(z.string().max(2000)).max(100),
  }).strict()).min(1).max(30),
}).strict();
export const applicationContractSchema = z.discriminatedUnion("lane", [
  deliveryApplicationSchema, bookingApplicationSchema, modularApplicationSchema, chameleonApplicationSchema,
  chameleonTabsApplicationSchema, tabsApplicationSchema, mediaApplicationSchema, screensApplicationSchema,
]);
export type ApplicationContract = z.infer<typeof applicationContractSchema>;
export function validateApplicationContract(raw: unknown): { ok: true; application: ApplicationContract } | { ok: false; issues: string[] } {
  const parsed = applicationContractSchema.safeParse(raw);
  return parsed.success ? { ok: true, application: parsed.data }
    : { ok: false, issues: parsed.error.issues.map(i => `${i.path.join(".") || "application"}: ${i.message}`) };
}

export const universalIRSchema = z.object({
  version: z.literal(IR_VERSION),
  meta: z.object({
    brand: z.string().min(1),
    tagline: z.string().nullable(),
    intentLane: z.enum(["site", "booking", "delivery", "chameleon-tabs", "tabs", "modular", "chameleon", "screens", "store", "saas", "marketplace", "media", "auction"]) as z.ZodType<Lane>,
    primaryKind: z.enum(["website", "application", "saas", "commerce", "hybrid"]),
    sourceLength: z.number().int().nonnegative(),
  }),
  modules: z.array(irModuleSchema).min(1),
  entities: z.array(irEntitySchema),
  screens: z.array(irScreenSchema).min(1),
  flows: z.array(irFlowSchema),
  permissions: z.object({
    mode: z.enum(["public", "account_scoped", "role_based"]),
    roles: z.array(z.enum(["public", "client", "staff", "owner"])).min(1),
    tenantIsolation: z.boolean(),
    privateRecordsByDefault: z.boolean(),
    serverAuthRequired: z.boolean(),
  }),
  capabilities: z.object({
    requested: z.array(capabilityIdSchema),
    resolved: z.array(capabilityIdSchema).min(1),
    autoAdded: z.array(capabilityIdSchema),
    serverEnforced: z.array(capabilityIdSchema),
    unmetConditions: z.array(z.object({ capability: capabilityIdSchema, reason: z.string().min(1) })),
  }),
  visual: z.object({
    theme: z.enum(["light", "dark"]),
    editorial: z.boolean(),
    glass: z.boolean(),
    accent: z.string().regex(/^#[0-9a-f]{6}$/i).nullable(),
    fontFamily: z.string().min(1),
    displayFont: z.string().min(1),
    radius: z.number().int().min(0).max(32),
    palette: z.object({ bg: z.string().regex(/^#[0-9a-f]{6}$/i), fg: z.string().regex(/^#[0-9a-f]{6}$/i) }).nullable(),
    userImageCount: z.number().int().nonnegative(),
  }),
  commerce: commerceContractSchema.optional(),
  application: applicationContractSchema.optional(),
  facts: z.object({
    sectionsCount: z.number().int().nonnegative(),
    itemsCount: z.number().int().nonnegative(),
    servicesCount: z.number().int().nonnegative(),
    staffCount: z.number().int().nonnegative(),
    featuresCount: z.number().int().nonnegative(),
    mediaCount: z.number().int().nonnegative(),
    whatsapp: z.string().nullable(),
    address: z.string().nullable(),
    pixConfigured: z.boolean(),
  }),
});

export type IRField = z.infer<typeof irFieldSchema>;
export type IRRelation = z.infer<typeof irRelationSchema>;
export type IREntity = z.infer<typeof irEntitySchema>;
export type IRScreen = z.infer<typeof irScreenSchema>;
export type IRModule = z.infer<typeof irModuleSchema>;
export type IRFlow = z.infer<typeof irFlowSchema>;
export type UniversalIR = z.infer<typeof universalIRSchema> & { commerce?: CommerceContract; application?: ApplicationContract };

/** Valida estrutura Zod + integridade referencial da IR (entidades, telas, fluxos e dependências). */
export function validateIR(raw: unknown): { ok: true; ir: UniversalIR } | { ok: false; issues: string[] } {
  const parsed = universalIRSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      issues: parsed.error.issues.map((i) => `${i.path.join(".") || "ir"}: ${i.message}`),
    };
  }
  const ir = parsed.data;
  const issues: string[] = [];

  if (ir.application) {
    const allowedKinds = ir.application.lane === "delivery" ? ["application", "hybrid", "commerce"] : ["application", "hybrid"];
    if (!allowedKinds.includes(ir.meta.primaryKind)) issues.push(`application: lane "${ir.application.lane}" exige primaryKind ${allowedKinds.join(" ou ")}, recebido "${ir.meta.primaryKind}"`);
    if (ir.application.lane !== ir.meta.intentLane) issues.push(`application: lane "${ir.application.lane}" incompatível com intentLane "${ir.meta.intentLane}"`);
    const appVal = validateApplicationContract(ir.application);
    if (!appVal.ok) issues.push(...appVal.issues);
  }
  if (ir.commerce) {
    if (ir.meta.primaryKind !== "commerce" && ir.meta.primaryKind !== "hybrid") issues.push("commerce: contrato comercial exige primaryKind commerce ou hybrid");
    const commerce = validateCommerceContract(ir.commerce);
    if (!commerce.ok) issues.push(...commerce.issues);
    if (!ir.modules.some(m => m.block === "commerce")) issues.push("commerce: contrato declarado sem módulo commerce");
    const has = (id: CapabilityId) => ir.capabilities.resolved.includes(id);
    const commerceCapabilities = {
      catalog: has("commerce.catalog"),
      cart: has("commerce.cart"),
      inventory: has("commerce.inventory"),
      shipping: has("commerce.shipping"),
      payment: has("commerce.payment"),
      coupons: has("commerce.coupons"),
    };
    for (const key of Object.keys(commerceCapabilities) as Array<keyof typeof commerceCapabilities>) {
      if (ir.commerce.capabilities[key] !== commerceCapabilities[key]) issues.push(`commerce.capabilities.${key}: mapeamento divergente do registro UniversalIR`);
    }
    if (!has("commerce.catalog") || !has("commerce.cart")) issues.push("commerce: catálogo e carrinho são capacidades obrigatórias");
    if (ir.commerce.products.some(product => product.inventoryTracked !== commerceCapabilities.inventory)) issues.push("commerce: inventoryTracked divergente da capacidade commerce.inventory");
    if (ir.commerce.shipping.enabled !== commerceCapabilities.shipping) issues.push("commerce: frete habilitado diverge da capacidade commerce.shipping");
    if (ir.commerce.order.paymentConfirmation !== (commerceCapabilities.payment ? "verified_gateway" : "manual")) issues.push("commerce: política de confirmação diverge da capacidade commerce.payment");
    if (ir.commerce.shipping.enabled && !has("commerce.shipping")) issues.push("commerce: frete habilitado sem capacidade commerce.shipping");
    if (ir.commerce.coupons.length && !has("commerce.coupons")) issues.push("commerce: cupons declarados sem capacidade commerce.coupons");
    if (ir.commerce.order.paymentConfirmation === "verified_gateway" && !has("commerce.payment")) issues.push("commerce: confirmação por gateway declarada sem commerce.payment");
  }
  const entitySlugs = new Set(ir.entities.map((e) => e.slug));
  const screenIds = new Set(ir.screens.map((s) => s.id));
  const resolvedCaps = new Set(ir.capabilities.resolved);

  const unique = (values: string[], path: string) => {
    if (new Set(values).size !== values.length) issues.push(`${path}: identificadores duplicados`);
  };
  unique(ir.entities.map((e) => e.slug), "entities");
  unique(ir.screens.map((s) => s.id), "screens");
  unique(ir.screens.map((s) => s.path), "screens.paths");
  unique(ir.modules.map((m) => m.id), "modules");
  unique(ir.flows.map((f) => f.id), "flows");
  unique(ir.capabilities.resolved, "capabilities.resolved");
  unique(ir.capabilities.requested, "capabilities.requested");
  unique(ir.capabilities.autoAdded, "capabilities.autoAdded");
  unique(ir.capabilities.serverEnforced, "capabilities.serverEnforced");
  unique(ir.capabilities.unmetConditions.map((u) => u.capability), "capabilities.unmetConditions");
  const checkCaps = (ids: CapabilityId[], path: string) => {
    for (const id of ids) if (!resolvedCaps.has(id)) issues.push(`${path}: capacidade não resolvida "${id}"`);
  };
  checkCaps(ir.capabilities.requested, "capabilities.requested");
  checkCaps(ir.capabilities.autoAdded, "capabilities.autoAdded");
  checkCaps(ir.capabilities.serverEnforced, "capabilities.serverEnforced");
  checkCaps(ir.capabilities.unmetConditions.map((u) => u.capability), "capabilities.unmetConditions");
  const requestedCaps = new Set(ir.capabilities.requested);
  const autoAddedCaps = new Set(ir.capabilities.autoAdded);
  for (const id of requestedCaps) {
    if (autoAddedCaps.has(id)) issues.push(`capabilities: "${id}" não pode ser requested e autoAdded`);
  }
  for (const id of ir.capabilities.resolved) {
    const requiredByRegistry = CAPABILITY_REGISTRY[id].serverEnforced;
    if (requiredByRegistry !== ir.capabilities.serverEnforced.includes(id)) {
      issues.push(`capabilities: estado serverEnforced inconsistente para "${id}"`);
    }
  }

  for (const ent of ir.entities) {
    unique(ent.fields.map((f) => f.name), `entity.${ent.slug}.fields`);
    unique(ent.relations.map((r) => r.field), `entity.${ent.slug}.relations`);
    for (const rel of ent.relations) {
      if (!ent.fields.some((f) => f.name === rel.field)) issues.push(`entity.${ent.slug}.relations: campo inexistente "${rel.field}"`);
      if (!entitySlugs.has(rel.targetEntity)) {
        issues.push(`entity.${ent.slug}.relations: alvo desconhecido "${rel.targetEntity}"`);
      }
      if (rel.targetEntity === ent.slug) {
        issues.push(`entity.${ent.slug}.relations: autorreferência não suportada`);
      }
    }
  }
  for (const mod of ir.modules) {
    unique(mod.capabilities, `module.${mod.id}.capabilities`);
    unique(mod.entitySlugs, `module.${mod.id}.entitySlugs`);
    unique(mod.screenIds, `module.${mod.id}.screenIds`);
    checkCaps(mod.capabilities, `module.${mod.id}`);
    for (const cap of mod.capabilities) {
      if (CAPABILITY_REGISTRY[cap].block !== mod.block) issues.push(`module.${mod.id}: capacidade de outra família "${cap}"`);
    }
    for (const slug of mod.entitySlugs) {
      if (!entitySlugs.has(slug)) issues.push(`module.${mod.id}: entidade inexistente "${slug}"`);
    }
    for (const sid of mod.screenIds) {
      if (!screenIds.has(sid)) issues.push(`module.${mod.id}: tela inexistente "${sid}"`);
    }
  }
  for (const scr of ir.screens) {
    unique(scr.blocks, `screen.${scr.id}.blocks`);
    if (scr.entitySlug && !entitySlugs.has(scr.entitySlug)) {
      issues.push(`screen.${scr.id}: entidade inexistente "${scr.entitySlug}"`);
    }
  }
  for (const flow of ir.flows) {
    unique(flow.capabilities, `flow.${flow.id}.capabilities`);
    checkCaps(flow.capabilities, `flow.${flow.id}`);
    if (flow.capabilities.some((c) => CAPABILITY_REGISTRY[c].serverEnforced) && !flow.serverEnforced) issues.push(`flow.${flow.id}: exige validação no servidor`);
    if (!screenIds.has(flow.fromScreen)) issues.push(`flow.${flow.id}: tela de origem "${flow.fromScreen}" inexistente`);
    if (flow.toScreen && !screenIds.has(flow.toScreen)) {
      issues.push(`flow.${flow.id}: tela de destino "${flow.toScreen}" inexistente`);
    }
  }
  for (const capId of ir.capabilities.resolved) {
    if (CAPABILITY_REGISTRY[capId].serverEnforced && !ir.capabilities.serverEnforced.includes(capId)) issues.push(`capabilities: validação no servidor omitida para "${capId}"`);
    for (const dep of CAPABILITY_REGISTRY[capId].requires) {
      if (!resolvedCaps.has(dep)) {
        issues.push(`capabilities: "${capId}" exige dependência ausente "${dep}"`);
      }
    }
  }
  const hasAccounts = resolvedCaps.has("auth.accounts");
  const requiresServerAuth = ir.capabilities.serverEnforced.length > 0;

  if (resolvedCaps.has("data.isolation") && !ir.permissions.tenantIsolation) issues.push("permissions: isolamento obrigatório omitido");
  if (ir.entities.length > 0 && !ir.permissions.privateRecordsByDefault) issues.push("permissions: registros privados por padrão obrigatórios");
  if (requiresServerAuth && !ir.permissions.serverAuthRequired) issues.push("permissions: autenticação/validação no servidor obrigatória");
  if (hasAccounts && !ir.permissions.tenantIsolation) issues.push("permissions: contas exigem isolamento por tenant");
  // O modo de permissões descreve a política da aplicação, não obriga a IR
  // a carregar simultaneamente todas as capacidades/papéis de autenticação.
  // Combinações híbridas e fixtures públicas podem declarar capacidades
  // sem serem rejeitadas por acoplamento entre esses campos.
  if (ir.permissions.mode === "public" && ir.permissions.roles.some((role) => role !== "public")) {
    issues.push("permissions: modo public não pode declarar papéis autenticados");
  }
  return issues.length ? { ok: false, issues } : { ok: true, ir };
}