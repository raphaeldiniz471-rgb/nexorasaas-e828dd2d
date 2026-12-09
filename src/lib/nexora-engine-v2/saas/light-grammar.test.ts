import { describe, expect, it } from "vitest";
import { DEPTH_CHECKS, depthAudit, lightGrammarCss, lightScene, lightSeed } from "./light-grammar";
import { compileVisualCss, visualTokens } from "./visual-compiler";
import { SAAS_AUTHORITY } from "./authority";

describe("gramática de luz e profundidade", () => {
  it("mesmo pedido gera a mesma cena; pedidos diferentes não repetem a cena", () => {
    const prompts = ["SaaS para barbearia com agenda", "SaaS de frota e entregas", "SaaS para clínica odontológica", "CRM de imobiliária", "Gestão de academia", "Controle de estoque de farmácia"];
    const scenes = prompts.map((p) => JSON.stringify(lightScene(lightSeed(p))));
    expect(JSON.stringify(lightScene(lightSeed(prompts[0] ?? "")))).toBe(scenes[0]);
    expect(new Set(scenes).size).toBeGreaterThanOrEqual(5);
  });
  it("a cena fica dentro de limites legíveis e a tela vira para o lado da luz", () => {
    for (let i = 0; i < 500; i++) {
      const s = lightScene(lightSeed("pedido " + i));
      expect(Math.abs(s.tiltY)).toBeGreaterThanOrEqual(5); expect(Math.abs(s.tiltY)).toBeLessThanOrEqual(11);
      expect(s.tiltX).toBeGreaterThanOrEqual(3); expect(s.tiltX).toBeLessThanOrEqual(8);
      expect(s.perspective).toBeGreaterThanOrEqual(1100); expect(s.perspective).toBeLessThanOrEqual(1700);
      expect(s.side === "right" ? s.tiltY < 0 && s.x > 50 : s.tiltY > 0 && s.x < 50).toBe(true);
    }
  });
  it("o CSS compilado passa em todas as dimensões de acabamento, sem cor fixa de marca", () => {
    const css = compileVisualCss(visualTokens("SaaS para barbearia, cor dourada")).css;
    expect(depthAudit(css)).toEqual([]);
    expect(lightGrammarCss(7)).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
  it("a inclinação 3D só vale em tela larga", () => {
    const css = lightGrammarCss(lightSeed("x"));
    expect(css.indexOf("rotateY")).toBeGreaterThan(css.indexOf("@media(min-width:861px)"));
  });
  it("CSS chapado é reprovado em todas as dimensões", () => {
    expect(depthAudit(".a{background:#fff;border:2px solid #ccc}")).toHaveLength(DEPTH_CHECKS.length);
  });
  it("a IA recebe a mesma lista que o núcleo confere", () => {
    for (const c of DEPTH_CHECKS) expect(SAAS_AUTHORITY).toContain(c.label);
  });
});
