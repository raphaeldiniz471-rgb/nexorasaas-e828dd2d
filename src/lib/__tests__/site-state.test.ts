import { describe, it, expect } from "vitest";
import { applyPromptToState, emptySiteState, effectiveBrand, recordAiState, resolveField, hydrateTreeFromHtml } from "../site-state";
import { resolveBrandName } from "../site-brand-engine.server";

describe("Site State", () => {
  it("A: preserva Navalha do Zé em todas as gerações", () => {
    let s = applyPromptToState(emptySiteState(), "Crie um site para a barbearia Navalha do Zé.");
    expect(effectiveBrand(s)).toEqual({ name: "Navalha do Zé", locked: true });
    s = recordAiState(s, { brand_name: "Barbearia Pro" });
    s = applyPromptToState(s, "Gere novamente.");
    expect(effectiveBrand(s).name).toBe("Navalha do Zé");
    expect(resolveBrandName("Navalha do Zé", "barbearia", "x", true)).toBe("Navalha do Zé");
  });
  it("B/C/D: cor entra no estado, seção nova respeita estado, regenerar mantém", () => {
    let s = applyPromptToState(emptySiteState(), "Crie um site para minha empresa azul.");
    expect(resolveField(s, "primary_color")?.locked).toBe(true);
    s = recordAiState(s, { primary_color: "#B8860B" }, "<section id=hero><h1>Oi</h1></section><footer>f</footer>");
    s = applyPromptToState(s, "Adicione uma seção de contato.");
    expect(resolveField(s, "sections")?.value).toContain("contact");
    s = applyPromptToState(s, "Gere novamente.");
    expect(resolveField(s, "primary_color")?.value).toBe("#2563EB");
  });
  it("E: IDs estáveis por seção/nó", () => {
    const t = hydrateTreeFromHtml('<section id="hero"><h1>T</h1><p>D</p><a>Ir</a></section><section class="sobre"><h2>S</h2></section>');
    expect(t.map((x) => x.id)).toEqual(["hero", "about"]);
    expect(t[0]!.nodes.map((n) => n.id)).toEqual(["hero.title", "hero.description", "hero.primaryCta"]);
  });
});
