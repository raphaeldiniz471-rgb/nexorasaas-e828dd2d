/** Typed, declarative commerce contracts for UniversalIR. These describe a store;
 * they do not replace the native commerce runtime or grant payment authority. */
import { z } from "zod";

const key = z.string().regex(/^[a-z][a-z0-9_]{0,63}$/);
const cents = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);

export const commerceStoreSchema = z.object({
  id: key,
  slug: key,
  name: z.string().min(1).max(120),
  currency: z.literal("BRL"),
  locale: z.literal("pt-BR"),
}).strict();

export const commerceCategorySchema = z.object({
  id: key,
  slug: key,
  name: z.string().min(1).max(80),
  parentId: key.nullable(),
}).strict();

export const commerceProductSchema = z.object({
  id: key,
  slug: key,
  name: z.string().min(1).max(160),
  description: z.string().max(1000).nullable(),
  categoryId: key.nullable(),
  priceCents: cents.nullable(),
  image: z.string().url().max(2000).nullable().default(null),
  variantIds: z.array(key),
  inventoryTracked: z.boolean(),
  active: z.boolean(),
}).strict();

export const commerceProductVariantSchema = z.object({
  id: key,
  productId: key,
  sku: z.string().max(80).nullable(),
  attributes: z.record(z.string(), z.string().max(80)),
  priceCents: cents.nullable(),
}).strict();

export const commerceInventorySchema = z.object({
  productId: key,
  variantId: key.nullable(),
  tracked: z.boolean(),
  initialQuantity: z.number().int().nonnegative().nullable(),
  lowStockThreshold: z.number().int().nonnegative().nullable(),
}).strict();

export const commerceCartSchema = z.object({
  fields: z.array(z.enum(["productId", "variantId", "quantity", "unitPriceCents", "lineTotalCents", "subtotalCents", "discountCents", "shippingCents", "totalCents"])).min(1),
  maxLines: z.number().int().min(1).max(200),
  maxQuantityPerLine: z.number().int().min(1).max(99),
  guestAllowed: z.boolean(),
  totalsAuthority: z.literal("server"),
}).strict();

export const commerceShippingMethodSchema = z.object({
  id: z.enum(["pac", "sedex", "fixed", "pickup", "free"]),
  label: z.string().min(1).max(40),
  feeCents: cents.nullable(),
}).strict();

export const commerceShippingQuoteSchema = z.object({
  fields: z.array(z.enum(["methodId", "regionUf", "amountCents", "estimatedDays", "expiresAt"])).min(1),
  methods: z.array(commerceShippingMethodSchema).max(5).default([]),
  enabled: z.boolean(),
  strategy: z.enum(["regional_uf", "fixed", "external_provider", "none"]),
  calculationAuthority: z.literal("server"),
  fixedFeeCents: cents.nullable(),
  freeShippingThresholdCents: cents.nullable(),
  supportedRegions: z.array(z.string().regex(/^[A-Z]{2}$/)),
}).strict();

export const commerceCouponSchema = z.object({
  code: z.string().trim().toUpperCase().min(3).max(32).regex(/^[A-Z0-9]+$/),
  kind: z.enum(["percentage", "fixed"]),
  value: z.number().positive().finite(),
  minimumOrderCents: cents.nullable(),
  maximumDiscountCents: cents.nullable(),
  usageLimit: z.number().int().positive().max(1_000_000).nullable(),
}).strict().superRefine((coupon, ctx) => {
  if (coupon.kind === "percentage" && (!Number.isInteger(coupon.value) || coupon.value < 1 || coupon.value > 100)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["value"], message: "Percentual deve ser um inteiro entre 1 e 100." });
  }
  if (coupon.kind === "fixed" && (!Number.isSafeInteger(coupon.value) || coupon.value < 1)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["value"], message: "Desconto fixo deve ser informado em centavos inteiros." });
  }
});

export const commerceOrderSchema = z.object({
  fields: z.array(z.enum(["id", "storeId", "buyerId", "buyerEmail", "items", "subtotalCents", "discountCents", "shippingCents", "totalCents", "couponCode", "status", "paymentStatus", "paymentReference", "createdAt"])).min(1),
  idStrategy: z.literal("server_generated"),
  statuses: z.array(z.enum(["pending_payment", "paid", "processing", "shipped", "delivered", "cancelled", "refunded"])).min(1),
  priceAuthority: z.literal("server"),
  paymentConfirmation: z.enum(["verified_gateway", "manual"]),
  stockCommit: z.literal("server_transaction"),
}).strict();

export const commerceContractSchema = z.object({
  capabilities: z.object({
    catalog: z.boolean(),
    cart: z.boolean(),
    inventory: z.boolean(),
    shipping: z.boolean(),
    payment: z.boolean(),
    coupons: z.boolean(),
  }).strict(),
  store: commerceStoreSchema,
  categories: z.array(commerceCategorySchema).max(100),
  products: z.array(commerceProductSchema).max(200),
  variants: z.array(commerceProductVariantSchema).max(1000),
  inventory: z.array(commerceInventorySchema).max(1200),
  cart: commerceCartSchema,
  shipping: commerceShippingQuoteSchema,
  coupons: z.array(commerceCouponSchema).max(50),
  order: commerceOrderSchema,
}).strict();

export type CommerceStore = z.infer<typeof commerceStoreSchema>;
export type CommerceCategory = z.infer<typeof commerceCategorySchema>;
export type CommerceProduct = z.infer<typeof commerceProductSchema>;
export type CommerceProductVariant = z.infer<typeof commerceProductVariantSchema>;
export type CommerceInventory = z.infer<typeof commerceInventorySchema>;
export type CommerceCart = z.infer<typeof commerceCartSchema>;
export type CommerceShippingMethod = z.infer<typeof commerceShippingMethodSchema>;
export type CommerceShippingQuote = z.infer<typeof commerceShippingQuoteSchema>;
export type CommerceCoupon = z.infer<typeof commerceCouponSchema>;
export type CommerceOrder = z.infer<typeof commerceOrderSchema>;
export type CommerceContract = z.infer<typeof commerceContractSchema>;

/** Referential integrity for stable commerce identities inside one UniversalIR. */
export function validateCommerceContract(raw: unknown): { ok: true; contract: CommerceContract } | { ok: false; issues: string[] } {
  const parsed = commerceContractSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, issues: parsed.error.issues.map(i => `commerce.${i.path.join(".")}: ${i.message}`) };
  const contract = parsed.data;
  const issues: string[] = [];
  const unique = (values: string[], path: string) => {
    if (new Set(values).size !== values.length) issues.push(`commerce.${path}: identificadores duplicados`);
  };
  unique(contract.categories.map(x => x.id), "categories.id");
  unique(contract.categories.map(x => x.slug), "categories.slug");
  unique(contract.products.map(x => x.id), "products.id");
  unique(contract.products.map(x => x.slug), "products.slug");
  unique(contract.variants.map(x => x.id), "variants.id");
  unique(contract.inventory.map(x => `${x.productId}:${x.variantId ?? "base"}`), "inventory.product_variant");
  unique(contract.shipping.methods.map(x => x.id), "shipping.methods.id");
  unique(contract.coupons.map(x => x.code), "coupons.code");
  unique(contract.variants.map(x => x.sku ?? "").filter(Boolean), "variants.sku");
  const categoryById = new Map(contract.categories.map(category => [category.id, category]));
  const categoryIds = new Set(categoryById.keys());
  for (const category of contract.categories) {
    const visited = new Set([category.id]);
    let parentId = category.parentId;
    while (parentId) {
      if (visited.has(parentId)) {
        issues.push(`commerce.categories.${category.id}: ciclo na hierarquia de categorias`);
        break;
      }
      visited.add(parentId);
      parentId = categoryById.get(parentId)?.parentId ?? null;
    }
  }
  const productIds = new Set(contract.products.map(x => x.id));
  const variantIds = new Set(contract.variants.map(x => x.id));
  for (const category of contract.categories) if (category.parentId && !categoryIds.has(category.parentId)) issues.push(`commerce.categories.${category.id}: categoria pai inexistente`);
  for (const product of contract.products) {
    if (product.categoryId && !categoryIds.has(product.categoryId)) issues.push(`commerce.products.${product.id}: categoria inexistente`);
    for (const variantId of product.variantIds) {
      const variant = contract.variants.find(x => x.id === variantId);
      if (!variant) issues.push(`commerce.products.${product.id}: variação inexistente "${variantId}"`);
      else if (variant.productId !== product.id) issues.push(`commerce.products.${product.id}: variação "${variantId}" pertence a outro produto`);
    }
  }
  for (const variant of contract.variants) {
    const product = contract.products.find(x => x.id === variant.productId);
    if (!product) issues.push(`commerce.variants.${variant.id}: produto inexistente`);
    else if (!product.variantIds.includes(variant.id)) issues.push(`commerce.variants.${variant.id}: vínculo ausente no produto`);
  }
  for (const coupon of contract.coupons) if (coupon.kind === "percentage" && coupon.value > 100) issues.push(`commerce.coupons.${coupon.code}: percentual acima de 100`);
  for (const stock of contract.inventory) {
    if (!productIds.has(stock.productId)) issues.push(`commerce.inventory.${stock.productId}: produto inexistente`);
    if (stock.variantId && !variantIds.has(stock.variantId)) issues.push(`commerce.inventory.${stock.productId}: variação inexistente`);
    if (stock.variantId && contract.variants.find(x => x.id === stock.variantId)?.productId !== stock.productId) issues.push(`commerce.inventory.${stock.productId}: variação pertence a outro produto`);
  }
  return issues.length ? { ok: false, issues } : { ok: true, contract };
}
