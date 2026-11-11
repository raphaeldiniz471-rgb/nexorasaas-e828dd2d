import { describe, it, expect } from "vitest";
import { guardPlan } from "./plan-guard";
import { nativePlan, intentOf } from "./plan-native";
import { composeApp } from "./compose";
import { buildChameleonSpec, renderChameleonApp } from "../chameleon";

const fin = { tabs: ["Início", "Categorias", "Histórico", "Perfil"], fields: [{ key: "title", label: "Descrição", type: "text" }, { key: "amount", label: "Valor (R$)", type: "number" }] };
describe("montador por planta", () => {
  it("intenção vem dos dados, não de palavra solta", () => {
    expect(intentOf(fin)).toBe("money");
    expect(intentOf({ tabs: [], fields: [{ key: "sets", label: "Séries", type: "number" }] })).toBe("workout");
  });
  it("planta inválida da IA é reparada pela reserva", () => {
    const p = guardPlan({ screens: [{ tab: "Início", blocks: [{ type: "foguete", variant: "x" }] }] }, fin);
    expect(p.screens[0].blocks.length).toBeGreaterThan(0);
    expect(p.screens[0].blocks.every((b) => b.type !== ("foguete" as never))).toBe(true);
  });
  it("planta válida da IA é respeitada, forma inválida vira a padrão", () => {
    const p = guardPlan({ screens: [{ tab: "inicio", goal: "Saldo", blocks: [{ type: "chart", variant: "pizza" }, { type: "timeline", variant: "flat" }] }] }, fin);
    expect(p.screens[0].blocks).toEqual([{ type: "chart", variant: "ring" }, { type: "timeline", variant: "flat" }]);
  });
  it("capa só na primeira posição", () => {
    const p = guardPlan({ screens: [{ tab: "Início", blocks: [{ type: "kpi", variant: "row" }, { type: "hero", variant: "photo" }] }] }, fin);
    expect(p.screens[0].blocks.map((b) => b.type)).toEqual(["kpi"]);
  });
  it("planos diferentes geram telas diferentes", () => {
    const a = composeApp(guardPlan({ screens: [{ tab: "Início", blocks: [{ type: "chart", variant: "bars" }] }] }, fin));
    const b = composeApp(guardPlan({ screens: [{ tab: "Início", blocks: [{ type: "carousel", variant: "photo" }] }] }, fin));
    expect(a.screens[0]).not.toBe(b.screens[0]);
  });
  it("toda aba declarada recebe conteúdo", () => {
    expect(nativePlan(fin).screens.every((s) => s.blocks.length > 0)).toBe(true);
  });
  it("app montado sem cores fixas e em menos de 10ms", () => {
    const spec = buildChameleonSpec("App FinFlow para controlar gastos", "FinFlow");
    const t = performance.now(); const html = renderChameleonApp(spec); const ms = performance.now() - t;
    expect(html).not.toMatch(/\.up\{color:#|\.dw\{color:#|\.dl\{background:#|i\.ov\{background:#/);
    expect(html).toContain('data-blk="chart"');
    expect(ms).toBeLessThan(10);
  });
});
