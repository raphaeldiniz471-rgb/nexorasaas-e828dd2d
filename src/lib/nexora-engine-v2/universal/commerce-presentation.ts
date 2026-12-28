/**
 * Pure presentation projection for the validated compiled commerce contract.
 * This module exposes catalog facts for UI consumption; it never executes commerce
 * operations or grants financial authority.
 */
import type { CompiledCommerceContract } from "./compiled-commerce";

export const UNCATEGORIZED_CATEGORY_LABEL = "Sem categoria";
const UNCATEGORIZED_CATEGORY_BASE_ID = "__uncategorized__";

export interface CommercePresentationCategory {
  id: string;
  slug: string;
  name: string;
  parentId: string | null;
  productIds: string[];
  isUncategorized: boolean;
}

export interface CommercePresentationVariant {
  id: string;
  sku: string | null;
  attributes: Record<string, string>;
  priceCents: number | null;
}

export interface CommercePresentationProduct {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  image: string | null;
  /** Points to the declared category or the presentation-only neutral category. */
  categoryId: string;
  isUncategorized: boolean;
  active: boolean;
  priceCents: number | null;
  variants: CommercePresentationVariant[];
}

export interface CommercePresentationData {
  categories: CommercePresentationCategory[];
  products: CommercePresentationProduct[];
  uncategorizedCategoryId: string | null;
}

export interface CommercePresentationInput {
  commerce?: CompiledCommerceContract | null;
}

/**
 * Reads the compiled contract and creates detached, deterministic presentation data.
 * Missing contracts return null; no legacy catalog or inferred business facts are used.
 */
export function readCommercePresentation(
  data: CommercePresentationInput,
): CommercePresentationData | null {
  const commerce = data.commerce;
  if (!commerce) return null;

  const categories: CommercePresentationCategory[] = commerce.categories.map(category => ({
    id: category.id,
    slug: category.slug,
    name: category.name,
    parentId: category.parentId,
    productIds: [],
    isUncategorized: false,
  }));
  const categoryById = new Map(categories.map(category => [category.id, category]));
  const variantByProduct = new Map<string, CommercePresentationVariant[]>();

  for (const variant of commerce.variants) {
    const productVariants = variantByProduct.get(variant.productId) ?? [];
    productVariants.push({
      id: variant.id,
      sku: variant.sku,
      attributes: { ...variant.attributes },
      priceCents: variant.priceCents,
    });
    variantByProduct.set(variant.productId, productVariants);
  }

  const uncategorizedProducts = commerce.products.filter(product => product.categoryId === null);
  let uncategorizedCategoryId: string | null = null;
  if (uncategorizedProducts.length > 0) {
    uncategorizedCategoryId = UNCATEGORIZED_CATEGORY_BASE_ID;
    while (categoryById.has(uncategorizedCategoryId)) {
      uncategorizedCategoryId = `_${uncategorizedCategoryId}`;
    }
    const uncategorizedCategory: CommercePresentationCategory = {
      id: uncategorizedCategoryId,
      slug: "sem_categoria",
      name: UNCATEGORIZED_CATEGORY_LABEL,
      parentId: null,
      productIds: [],
      isUncategorized: true,
    };
    categories.push(uncategorizedCategory);
    categoryById.set(uncategorizedCategoryId, uncategorizedCategory);
  }

  const products: CommercePresentationProduct[] = commerce.products.map(product => {
    const isUncategorized = product.categoryId === null;
    const categoryId = product.categoryId ?? uncategorizedCategoryId!;
    categoryById.get(categoryId)?.productIds.push(product.id);

    // Only variants explicitly linked by both productId and variantIds are presented.
    const declaredVariantIds = new Set(product.variantIds);
    const variants = (variantByProduct.get(product.id) ?? [])
      .filter(variant => declaredVariantIds.has(variant.id))
      .map(variant => ({
        id: variant.id,
        sku: variant.sku,
        attributes: { ...variant.attributes },
        priceCents: variant.priceCents,
      }));

    return {
      id: product.id,
      slug: product.slug,
      title: product.name,
      description: product.description,
      image: product.image,
      categoryId,
      isUncategorized,
      active: product.active,
      priceCents: product.priceCents,
      variants,
    };
  });

  return { categories, products, uncategorizedCategoryId };
}
