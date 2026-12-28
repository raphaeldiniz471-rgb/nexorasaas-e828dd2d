import { describe, it, expect } from "vitest";
import { normalizeMeter, arcPath, clampStep, pickGeometry } from "./synthesis";
import { promptMeters } from "./plan-native";
import { guardPlan } from "./plan-guard";
import { composeApp } from "./compose";
import { BLOCKS_JS } from "./runtime";
const f = { tabs: ["Início"], fields: [{ key: "title", label: "Registro", type: "text" }] };
describe("Fase 3 — mostradores sob medida", () => {
  it("aceita escala coerente e recusa invertida/sem rótulo", () => {
    expect(normalizeMeter({ label: "Dor", min: 0, max: 10, unit: "", step: 1 })).toEqual({ label: "Dor", min: 0, max: 10, unit: "", step: 1 });
    expect(normalizeMeter({ label: "Dor", min: 10, max: 0 })).toBeNull();
    expect(normalizeMeter({ min: 0, max: 10 })).toBeNull();
  });
  it("limita a 400 passos e remove caracteres perigosos", () => {
    const m = normalizeMeter({ label: '<b>"x"</b>', min: 0, max: 10000, step: 1 })!;
    expect((m.max - m.min) / m.step).toBeLessThanOrEqual(400);
    expect(m.label).not.toMatch(/[<>"]/);
  });
  it("arredonda pelo passo e trava nos limites", () => {
    const m = normalizeMeter({ label: "Sono", min: 0, max: 12, step: 0.5 })!;
    expect(clampStep(m, 7.3)).toBe(7.5);
    expect(clampStep(m, 99)).toBe(12);
  });
  it("arco é um path SVG válido", () => {
    expect(arcPath(100, 100, 84, 0.5)).toMatch(/^M [\d. -]+ A 84 84 0 0 1 [\d. -]+$/);
    expect(arcPath(100, 100, 84, 1)).toContain(" 0 1 1 ");
  });
  it("planta da IA: mostrador sem escala é descartado; com escala vira encaixe", () => {
    const p = guardPlan({ screens: [{ tab: "Início", blocks: [{ type: "meter", variant: "arc", meter: { label: "Humor", min: 0, max: 10 } }, { type: "meter", variant: "dial" }] }] }, f);
    expect(p.screens[0].blocks).toHaveLength(1);
    const h = composeApp(p).screens[0];
    expect(h).toContain('data-blk="meter"');
    expect(h).toContain('data-mx="10"');
  });
  it("runtime continua JS válido", () => expect(() => new Function(BLOCKS_JS)).not.toThrow());
  it("geometria vem da intenção", () => {
    expect(pickGeometry("Velocidade", "km/h")).toBe("arc");
    expect(pickGeometry("Frequência cardíaca", "bpm")).toBe("pill");
    expect(pickGeometry("Recuperação", "%")).toBe("battery");
    expect(pickGeometry("Estresse", "")).toBe("zen");
    expect(pickGeometry("Passos", "")).toBe("bento");
  });
  it("leitor do prompt: velocímetro segue tacômetro, medidor clínico vira pílula", () => {
    const b = promptMeters("velocímetro de velocidade de 0 a 60 km/h e medidor de frequência cardíaca de 40 a 100 bpm");
    expect(b.map((x) => x.variant)).toEqual(["arc", "pill"]);
  });
});

describe("plan-guard aplica geometria", () => {
  const scr = (variant?: string) => ({ screens: [{ tab: "Início", blocks: [{ type: "meter", variant, meter: { label: "Frequência cardíaca", min: 40, max: 200, unit: "bpm" } }] }] });
  const inp = { tabs: ["Início"], fields: [] } as any;
  it("forma ausente vira geometria da medida", () => {
    expect(guardPlan(scr(), inp).screens[0].blocks[0].variant).toBe("pill");
  });
  it("forma válida da IA é respeitada", () => {
    expect(guardPlan(scr("ruler"), inp).screens[0].blocks[0].variant).toBe("ruler");
  });
  it("arco da IA para medida clínica vira pílula; estresse vira zen", () => {
    expect(guardPlan(scr("arc"), inp).screens[0].blocks[0].variant).toBe("pill");
    const z = guardPlan({ screens: [{ tab: "Início", blocks: [{ type: "meter", variant: "arc", meter: { label: "Estresse", min: 0, max: 10 } }] }] }, inp);
    expect(z.screens[0].blocks[0].variant).toBe("zen");
  });
  it("arco da IA para velocidade é mantido", () => {
    const v = guardPlan({ screens: [{ tab: "Início", blocks: [{ type: "meter", variant: "arc", meter: { label: "Velocidade", min: 0, max: 60, unit: "km/h" } }] }] }, inp);
    expect(v.screens[0].blocks[0].variant).toBe("arc");
  });
  it("bento: arrasto só no controle, não no card", () => {
    expect(BLOCKS_JS).not.toContain('<div class="rl" data-mdrag="x"><svg viewBox="0 0 300 72"');
    expect(BLOCKS_JS).toContain('<svg data-mdrag="x" viewBox="0 0 300 28"');
  });
});
