import { describe, it, expect } from "vitest";
import { effectivePrices } from "../catalog-overrides";
import { renderAppV2 } from "../apps";

const base = [{ name: "Terno Slim", price: "R$ 200,00" }, { name: "Terno Grafite", price: "R$ 190,00" }];
const L = (o: Partial<{ name: string; price: string; base_key: string | null; hidden: boolean; by_staff: boolean }>) =>
  ({ name: "X", price: "R$ 1,00", base_key: null, hidden: false, by_staff: true, ...o });

describe("painel do lojista — catálogo efetivo cobrado", () => {
  it("edição do dono troca nome e preço do item original", () => {
    const m = effectivePrices(base, [L({ name: "Terno Slim Pro", price: "R$ 250,00", base_key: "0" })]);
    expect(m.get("Terno Slim Pro")).toBe(250);
    expect(m.has("Terno Slim")).toBe(false);
    expect(m.get("Terno Grafite")).toBe(190);
  });
  it("produto oculto não pode ser comprado", () => {
    const m = effectivePrices(base, [L({ name: "Terno Grafite", price: "R$ 190,00", base_key: "1", hidden: true })]);
    expect(m.has("Terno Grafite")).toBe(false);
  });
  it("produto novo do dono entra com o preço dele; anúncio de não-dono é ignorado", () => {
    const m = effectivePrices(base, [L({ name: "Gravata", price: "R$ 1.200,50" }), L({ name: "Falso", price: "R$ 0,01", by_staff: false })]);
    expect(m.get("Gravata")).toBe(1200.5);
    expect(m.has("Falso")).toBe(false);
  });
  it("runtime da loja traz métricas, gestão de produtos e continua válido", () => {
    const h = renderAppV2({ kind: "store", brand: "X", items: [{ name: "A", price: "R$ 10", description: null }], wa: "", cloud: { url: "u", key: "k", app: "1" } });
    const js = h.split("<script>")[1].split("</script>")[0];
    expect(() => new Function(js)).not.toThrow();
    for (const k of ["nx_app_views", "storeDash", "prodAdmin", "Acessos à loja", "Adicionar produto"]) expect(js).toContain(k);
  });
});
