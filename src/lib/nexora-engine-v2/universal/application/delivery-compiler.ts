import { renderBlueprintApp, type AppBlueprint } from "../../app-blueprint";
import type { AppItem } from "../../apps";
import type { V2Input } from "../../index";
import type { UniversalIR } from "../../ir/schema";
import type { UniversalContract, UniversalCreation } from "../../universal-engine";

export function isDeliveryApplication(ir: UniversalIR): boolean {
  return ir.application?.lane === "delivery";
}

const formatBrl = (cents: number): string =>
  `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;

const validImage = (value: string | null | undefined): value is string =>
  typeof value === "string" && /^https:\/\/[^\s"'<>]+$/i.test(value);

/** Compila o contrato IR validado pelo runtime nativo já existente. */
export function compileUniversalDelivery(
  ir: UniversalIR,
  input: V2Input,
  contract: UniversalContract,
): UniversalCreation {
  const application = ir.application;
  if (application?.lane !== "delivery" || !ir.commerce) {
    return { ok: false, reason: "INVALID_DELIVERY_CONTRACT", stages: ["universal:ir"], contract };
  }
  const delivery = application.delivery;
  if (!delivery.items.length) {
    return { ok: false, reason: "NEEDS_PRODUCTS", stages: ["universal:ir"], contract };
  }

  const items: AppItem[] = delivery.items.map((item) => ({
    name: item.name,
    description: item.description,
    category: item.category,
    image: item.image,
    price: item.priceBrl ?? (item.priceCents != null ? formatBrl(item.priceCents) : null),
  }));
  const bp: AppBlueprint = {
    appName: ir.meta.brand,
    appType: "delivery",
    tagline: null,
    items,
    addons: delivery.addons.map((addon) => ({ name: addon.name, price: addon.priceCents / 100 })),
    deliveryFee: delivery.deliveryFeeCents != null ? delivery.deliveryFeeCents / 100 : null,
    freeDeliveryOver: delivery.freeDeliveryOverCents != null ? delivery.freeDeliveryOverCents / 100 : null,
    payments: delivery.payments,
    trackingSteps: delivery.trackingSteps,
    hasAdmin: delivery.hasAdmin,
    source: "native",
  };

  const itemImages = Object.fromEntries(
    Object.entries(input.itemImages ?? {})
      .filter(([name, url]) => !!name.trim() && validImage(url))
      .map(([name, url]) => [name.trim(), url]),
  );
  const appId = input.cloud?.app
    ?? (input.projectName && input.projectName !== "Novo projeto" ? input.projectName : ir.meta.brand);
  const rendered = renderBlueprintApp(bp, {
    prompt: input.prompt,
    itemImages,
    appId,
    cloud: input.cloud,
  });

  const matches = [...rendered.matchAll(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/g)];
  if (matches.length !== 1 || !matches[0]?.[1]) {
    return { ok: false, reason: "INVALID_DELIVERY_MANIFEST", stages: ["universal:ir", "universal:application", "universal:delivery"], contract };
  }

  try {
    const current = JSON.parse(matches[0][1]) as Record<string, unknown>;
    const currentItems = Array.isArray(current.items) ? current.items as Array<Record<string, unknown>> : [];
    const preservedItems = currentItems.map((item, index) => ({
      ...item,
      price: delivery.items[index]?.priceBrl == null && delivery.items[index]?.priceCents == null ? null : item.price,
    }));
    const manifest = {
      ...current,
      items: preservedItems,
      universalDelivery: {
        lane: "delivery",
        primaryKind: ir.meta.primaryKind,
        pixKeyPresent: Boolean(delivery.pixKey),
      },
    };
    const serialized = JSON.stringify(manifest).replace(/</g, "\\u003c");
    JSON.parse(serialized);
    const html = rendered.replace(matches[0][0], () =>
      `<script type="application/json" id="nx-data">${serialized}</script>`,
    );
    return { ok: true, html, stages: ["universal:ir", "universal:application", "universal:delivery", "gate"], repaired: [], contract };
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : "INVALID_DELIVERY_MANIFEST", stages: ["universal:ir", "universal:application", "universal:delivery"], contract };
  }
}
