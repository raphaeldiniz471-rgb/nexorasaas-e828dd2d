import { appAccent, renderAppV2, type AppItem } from "../../apps";
import { wantsLightTheme } from "../../intent";
import type { V2Input } from "../../index";
import { compileCommerceContract } from "../compiled-commerce";
import type { UniversalIR } from "../../ir/schema";
import type { UniversalContract, UniversalCreation } from "../../universal-engine";

const stages = ["universal:ir", "universal:content", "universal:compile", "universal:commerce", "gate"];
const validImage = (value: string | null | undefined): value is string =>
  typeof value === "string" && /^https:\/\/[^\s"'<>]+$/i.test(value);
const formatBrl = (cents: number): string =>
  `R$ ${(cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const formatManifestBrl = (cents: number): string =>
  `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;
const inferStoreCategory = (name: string): string | null => {
  const value = name.trim().toLocaleLowerCase("pt-BR");
  const rules: Array<[RegExp, string]> = [
    [/(?:^|[^\p{L}\p{N}])(?:terno|costume)(?=$|[^\p{L}\p{N}])/iu, "Ternos"],
    [/(?:^|[^\p{L}\p{N}])(?:blazer|paletó)(?=$|[^\p{L}\p{N}])/iu, "Blazers"],
    [/(?:^|[^\p{L}\p{N}])colete(?=$|[^\p{L}\p{N}])/iu, "Coletes"],
    [/(?:^|[^\p{L}\p{N}])gravata(?=$|[^\p{L}\p{N}])/iu, "Gravatas"],
    [/(?:^|[^\p{L}\p{N}])camisa social(?=$|[^\p{L}\p{N}])/iu, "Camisas sociais"],
    [/(?:^|[^\p{L}\p{N}])(?:camisa|camiseta)(?=$|[^\p{L}\p{N}])/iu, "Camisas"],
    [/(?:^|[^\p{L}\p{N}])calças?(?=$|[^\p{L}\p{N}])/iu, "Calças"],
    [/(?:^|[^\p{L}\p{N}])(?:short|bermuda)(?=$|[^\p{L}\p{N}])/iu, "Shorts e bermudas"],
    [/(?:^|[^\p{L}\p{N}])(?:tênis|tenis|sneaker)(?=$|[^\p{L}\p{N}])/iu, "Tênis"],
    [/(?:^|[^\p{L}\p{N}])(?:bota|coturno)(?=$|[^\p{L}\p{N}])/iu, "Botas"],
    [/(?:^|[^\p{L}\p{N}])(?:chinelo|sandália|sandalia)(?=$|[^\p{L}\p{N}])/iu, "Chinelos e sandálias"],
    [/(?:^|[^\p{L}\p{N}])(?:sapato|sapatênis|sapatenis)(?=$|[^\p{L}\p{N}])/iu, "Sapatos"],
    [/(?:^|[^\p{L}\p{N}])vestido(?=$|[^\p{L}\p{N}])/iu, "Vestidos"],
    [/(?:^|[^\p{L}\p{N}])(?:jaqueta|moletom)(?=$|[^\p{L}\p{N}])/iu, "Jaquetas e moletons"],
    [/(?:^|[^\p{L}\p{N}])perfume(?=$|[^\p{L}\p{N}])/iu, "Perfumes"],
    [/(?:^|[^\p{L}\p{N}])(?:creme|sérum|serum|hidratante|máscara facial|mascara facial)(?=$|[^\p{L}\p{N}])/iu, "Skincare"],
    [/(?:^|[^\p{L}\p{N}])(?:batom|maquiagem|base facial)(?=$|[^\p{L}\p{N}])/iu, "Maquiagem"],
    [/(?:^|[^\p{L}\p{N}])(?:relógio|relogio)(?=$|[^\p{L}\p{N}])/iu, "Relógios"],
    [/(?:^|[^\p{L}\p{N}])(?:óculos|oculos)(?=$|[^\p{L}\p{N}])/iu, "Óculos"],
    [/(?:^|[^\p{L}\p{N}])(?:bolsa|mochila)(?=$|[^\p{L}\p{N}])/iu, "Bolsas e mochilas"],
    [/(?:^|[^\p{L}\p{N}])(?:fone|headphone)(?=$|[^\p{L}\p{N}])/iu, "Áudio"],
  ];
  return rules.find(([pattern]) => pattern.test(value))?.[1] ?? null;
};
const suggestedVariantAttributes = (category: string | null): string[] => {
  if (!category) return [];
  return /tênis|botas|sapatos|calças|camisas|vestidos|jaquetas|moletons|shorts/i.test(category)
    ? ["Tamanho", "Cor"] : [];
};

/** Compila a vitrine nativa usando somente os dados comerciais declarados no IR. */
export function compileUniversalStore(
  ir: UniversalIR,
  input: V2Input,
  contract: UniversalContract,
): UniversalCreation {
  const source = ir.commerce;
  if (!source) return { ok: false, reason: "INVALID_UNIVERSAL_COMMERCE: contrato comercial ausente.", stages, contract };
  const activeProducts = source.products.filter((product) => product.active);
  if (!activeProducts.length) return { ok: false, reason: "NEEDS_PRODUCTS", stages: ["universal:ir"], contract };

  const imageByName = new Map(
    Object.entries(input.itemImages ?? {})
      .filter(([name, url]) => !!name.trim() && validImage(url))
      .map(([name, url]) => [name.trim().toLowerCase(), url] as const),
  );
  const commerceWithImages = {
    ...source,
    products: source.products.map((product) => ({
      ...product,
      image: product.image ?? imageByName.get(product.name.trim().toLowerCase()) ?? null,
    })),
  };
  const compiled = compileCommerceContract(commerceWithImages);
  if (!compiled.ok) {
    return { ok: false, reason: `INVALID_UNIVERSAL_COMMERCE: ${compiled.issues.slice(0, 8).join("; ")}`, stages, contract };
  }

  const categoryById = new Map(source.categories.map((category) => [category.id, category.name]));
  const variantById = new Map(source.variants.map((variant) => [variant.id, variant]));
  const products: AppItem[] = activeProducts.map((product) => {
    const options = product.variantIds.flatMap((id) => {
      const variant = variantById.get(id);
      if (!variant) return [];
      return [{
        id: variant.id,
        label: Object.entries(variant.attributes).map(([key, value]) => `${key}: ${value}`).join(" · "),
        price: variant.priceCents == null ? null : formatBrl(variant.priceCents),
      }];
    });
    const image = commerceWithImages.products.find((candidate) => candidate.id === product.id)?.image;
    return {
      name: product.name,
      description: product.description,
      price: product.priceCents == null ? null : formatBrl(product.priceCents),
      image: validImage(image) ? image : null,
      category: (product.categoryId ? categoryById.get(product.categoryId) : null) ?? inferStoreCategory(product.name),
      ...(options.length ? { variantOptions: options } : {}),
    };
  });

  const rawWhatsapp = ir.facts.whatsapp ?? "";
  const whatsappDigits = rawWhatsapp.replace(/\D/g, "");
  const wa = rawWhatsapp
    ? /^https:\/\//i.test(rawWhatsapp)
      ? rawWhatsapp
      : whatsappDigits ? `https://wa.me/${whatsappDigits}` : ""
    : "";
  const threshold = source.shipping.enabled ? source.shipping.freeShippingThresholdCents : null;
  const hero = input.visuals?.hero ?? input.images?.find(validImage) ?? input.userImages?.find(validImage);
  const visuals = { ...(input.visuals ?? {}), ...(hero ? { hero } : {}) };
  const prompt = input.prompt;
  const html = renderAppV2({
    kind: "store",
    brand: source.store.name || ir.meta.brand,
    lead: ir.meta.tagline ?? "",
    items: products,
    wa,
    cloud: input.cloud ?? null,
    visuals,
    prompt,
    freeShippingThresholdCents: threshold,
  });

  const matches = [...html.matchAll(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/g)];
  if (matches.length !== 1 || !matches[0]?.[1]) {
    return { ok: false, reason: "INVALID_UNIVERSAL_COMMERCE: manifesto #nx-data ausente ou ambíguo.", stages, contract };
  }

  try {
    const current = JSON.parse(matches[0][1]) as Record<string, unknown>;
    const manifestItems = products.map((product, index) => {
      const sourceProduct = activeProducts[index];
      const variants = (sourceProduct?.variantIds ?? []).flatMap((id) => {
        const variant = variantById.get(id);
        if (!variant) return [];
        return [{
          id: variant.id,
          label: Object.entries(variant.attributes).map(([key, value]) => `${key}: ${value}`).join(" · "),
          price: variant.priceCents == null ? null : formatManifestBrl(variant.priceCents),
        }];
      });
      const declaredCategory = sourceProduct?.categoryId
        ? categoryById.get(sourceProduct.categoryId) ?? null
        : null;
      const inferredCategory = declaredCategory ? null : inferStoreCategory(sourceProduct?.name ?? product.name);
      return {
        id: sourceProduct?.id,
        name: product.name,
        price: sourceProduct?.priceCents == null ? null : formatManifestBrl(sourceProduct.priceCents),
        description: product.description,
        image: product.image ?? null,
        category: product.category ?? null,
        enrichment: {
          source: declaredCategory ? "declared" : inferredCategory ? "name_inference" : "none",
          tags: product.category ? [product.category] : [],
          suggestedVariantAttributes: suggestedVariantAttributes(product.category ?? null),
          requiresSellerConfirmation: Boolean(inferredCategory),
        },
        variants,
        variantOptions: variants,
      };
    });
    const accent = appAccent(prompt);
    const currentData = current.data && typeof current.data === "object"
      ? current.data as Record<string, unknown>
      : {};
    const manifest = {
      ...current,
      kind: "store",
      items: manifestItems,
      runtimeItems: products,
      cloud: input.cloud ?? null,
      commerce: compiled.commerce,
      data: { ...currentData, commerce: compiled.commerce, catalog: manifestItems },
      universalProject: {
        version: ir.version,
        stage: "compiled_preview",
        design: null,
        tokens: { mode: wantsLightTheme(prompt) ? "light" : "dark", primary: accent.base },
        warnings: [],
        screens: [{
          id: "home",
          path: "/",
          access: "public",
          fileName: "index.html",
          protected: false,
          devicePreview: true,
          html,
        }],
      },
    };
    const serialized = JSON.stringify(manifest).replace(/</g, "\\u003c");
    if (serialized.length > 2_000_000) {
      return { ok: false, reason: "UNIVERSAL_COMMERCE_PACKAGE_TOO_LARGE", stages, contract };
    }
    const tag = matches[0][0];
    const output = html.replace(tag, () => `<script type="application/json" id="nx-data">${serialized}</script>`)
      .replace('<div class="app" data-app="store">', '<div class="app" data-app="store" data-runtime="nx-universal-runtime">');
    if (output.length > 2_000_000 || Buffer.byteLength(output, "utf-8") > 2_000_000) {
      return { ok: false, reason: "UNIVERSAL_COMMERCE_PACKAGE_TOO_LARGE", stages, contract };
    }
    return { ok: true, html: output, stages, repaired: [], contract };
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : "INVALID_UNIVERSAL_COMMERCE_MANIFEST", stages, contract };
  }
}
