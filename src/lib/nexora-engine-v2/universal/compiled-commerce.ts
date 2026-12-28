/** Compiled commerce contract: a validated, immutable projection of CommerceContract.
 * It describes policies and data only; it does not execute checkout or confirm payments.
 */
import { z } from "zod";
import { commerceContractSchema, validateCommerceContract, type CommerceContract } from "../ir/commerce";

export const COMPILED_COMMERCE_VERSION = "nexora.commerce.compiled.v1" as const;
export const MAX_COMMERCE_CART_LINES = 200;
export const MAX_COMMERCE_QUANTITY_PER_LINE = 99;
export const MAX_COMMERCE_CART_MULTIPLIER = MAX_COMMERCE_CART_LINES * MAX_COMMERCE_QUANTITY_PER_LINE;
export const MAX_SAFE_COMMERCE_UNIT_PRICE_CENTS = Math.floor(Number.MAX_SAFE_INTEGER / MAX_COMMERCE_CART_MULTIPLIER);

const compiledCommerceContractSchema = commerceContractSchema.extend({
  version: z.literal(COMPILED_COMMERCE_VERSION),
  financialLimits: z.object({
    maxCartLines: z.number().int().min(1).max(MAX_COMMERCE_CART_LINES),
    maxQuantityPerLine: z.number().int().min(1).max(MAX_COMMERCE_QUANTITY_PER_LINE),
    maxUnitPriceCents: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
    worstCaseCartTotalCents: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  }).strict(),
  paymentPolicy: z.object({
    confirmation: z.enum(["verified_gateway", "manual"]),
    authority: z.literal("server"),
    browserMayConfirm: z.literal(false),
  }).strict(),
}).strict();

export type CompiledCommerceContract = z.infer<typeof compiledCommerceContractSchema>;
export type CompileCommerceResult =
  | { ok: true; commerce: CompiledCommerceContract }
  | { ok: false; issues: string[] };

/** Compiles only from the already validated IR contract; no prompt/catalog re-extraction. */
export function compileCommerceContract(raw: CommerceContract): CompileCommerceResult {
  const checked = validateCommerceContract(raw);
  if (!checked.ok) return checked;
  const contract = checked.contract;
  const issues: string[] = [];

  for (const product of contract.products) {
    if (product.priceCents !== null &&
      (!Number.isSafeInteger(product.priceCents) || product.priceCents > MAX_SAFE_COMMERCE_UNIT_PRICE_CENTS)) {
      issues.push(`Preço fora do limite numérico seguro no produto ${product.id}.`);
    }
  }
  for (const variant of contract.variants) {
    if (variant.priceCents !== null &&
      (!Number.isSafeInteger(variant.priceCents) || variant.priceCents > MAX_SAFE_COMMERCE_UNIT_PRICE_CENTS)) {
      issues.push(`Preço fora do limite numérico seguro na variação ${variant.id}.`);
    }
  }
  if (issues.length) return { ok: false, issues };

  const maxUnitPriceCents = Math.max(
    contract.products.reduce((max, product) =>
      product.priceCents === null ? max : Math.max(max, product.priceCents), 0),
    contract.variants.reduce((max, variant) =>
      variant.priceCents === null ? max : Math.max(max, variant.priceCents), 0),
  );
  const worstCaseCartTotalCents = maxUnitPriceCents * contract.cart.maxLines * contract.cart.maxQuantityPerLine;
  if (!Number.isSafeInteger(worstCaseCartTotalCents)) {
    return { ok: false, issues: ["Total máximo teórico do carrinho excede o limite numérico seguro."] };
  }

  const compiled = compiledCommerceContractSchema.safeParse({
    ...contract,
    shipping: {
      ...contract.shipping,
      methods: contract.shipping.methods.map(method => ({ ...method })),
    },
    coupons: contract.coupons.map(coupon => ({ ...coupon })),
    version: COMPILED_COMMERCE_VERSION,
    financialLimits: {
      maxCartLines: contract.cart.maxLines,
      maxQuantityPerLine: contract.cart.maxQuantityPerLine,
      maxUnitPriceCents: MAX_SAFE_COMMERCE_UNIT_PRICE_CENTS,
      worstCaseCartTotalCents,
    },
    paymentPolicy: {
      confirmation: contract.order.paymentConfirmation,
      authority: "server",
      browserMayConfirm: false,
    },
  });
  if (!compiled.success) {
    return { ok: false, issues: compiled.error.issues.map(issue => `compiledCommerce.${issue.path.join(".")}: ${issue.message}`) };
  }
  return { ok: true, commerce: compiled.data };
}
