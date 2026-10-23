/** Catálogo efetivo da loja: itens do prompt + edições/novos produtos do dono (nx_app_listings by_staff). Puro. */
export type OwnerListing = { name: string; price: string | null; base_key: string | null; hidden: boolean; by_staff: boolean };
export type BaseItem = { name: string; price: string | null };

export const priceNum = (p: string | null | undefined) => Number(String(p ?? "").replace(/[^0-9,]/g, "").replace(",", ".")) || 0;

/** Mapa nome → preço que o checkout aceita. Ocultos e nomes antigos de itens editados ficam fora. */
export function effectivePrices(base: BaseItem[], listings: OwnerListing[]): Map<string, number> {
  const items: Array<BaseItem & { hidden?: boolean }> = base.map((b) => ({ ...b }));
  const extra: Array<BaseItem & { hidden?: boolean }> = [];
  for (const l of listings) {
    if (!l.by_staff) continue;
    const b = l.base_key != null && l.base_key !== "" ? Number(l.base_key) : -1;
    const row = { name: l.name, price: l.price, hidden: l.hidden };
    if (b > -1) { if (items[b]) items[b] = row; } else extra.push(row);
  }
  return new Map(items.concat(extra).filter((i) => !i.hidden).map((i) => [i.name, priceNum(i.price)]));
}
