import { describe, expect, it } from "vitest";
import { emptySiteState, type SiteState } from "./index";
import { applyMutation, classifyMutation, regressionGuard } from "./mutations";

function base(): SiteState {
  const s = emptySiteState();
  s.tree = [
    { id: "hero", type: "hero", order: 0, nodes: [
      { id: "hero.brand", kind: "text", value: "Navalha do Zé" },
      { id: "hero.title", kind: "text", value: "Corte clássico" },
      { id: "hero.media", kind: "media", value: "img1.jpg" },
    ] },
    { id: "about", type: "about", order: 1, nodes: [{ id: "about.title", kind: "text", value: "Sobre" }] },
    { id: "contact", type: "contact", order: 2, nodes: [] },
  ];
  return s;
}
const run = (s: SiteState, p: string) => {
  const m = classifyMutation(p);
  expect(m).not.toBeNull();
  return { m: m!, ...applyMutation(s, m!, (st) => ({ ...st, tree: st.tree.map((x) => ({ ...x, nodes: x.nodes.map((n) => ({ ...n, value: "IA:" + n.value })) })) })) };
};

describe("motor de mutações semânticas", () => {
  it("A) título muda só hero.title", () => {
    const { m, state } = run(base(), 'Mude o título para "Nova Era".');
    expect(m.intent).toBe("MUTATE_NODE_TEXT");
    expect(m.target).toBe("hero.title");
    expect(state.tree[0]!.nodes.find((n) => n.id === "hero.title")!.value).toBe("Nova Era");
    expect(state.tree[0]!.nodes.find((n) => n.id === "hero.media")!.value).toBe("img1.jpg");
    expect(state.user_explicit_overrides.primary_color).toBeUndefined();
  });
  it("B) cor vira MUTATE_TOKENS", () => {
    const { m, state } = run(base(), "Mude o site para verde.");
    expect(m.intent).toBe("MUTATE_TOKENS");
    expect(state.user_explicit_overrides.primary_color).toBeTruthy();
    expect(JSON.stringify(state.tree)).toBe(JSON.stringify(base().tree));
  });
  it("C) imagem do hero muda só hero.media", () => {
    const { m, state } = run(base(), "Troque a imagem do hero.");
    expect(m.intent).toBe("MUTATE_NODE_ATTR");
    expect(state.tree[0]!.nodes.find((n) => n.id === "hero.media")!.value).not.toBe("img1.jpg");
    expect(state.tree[0]!.nodes.find((n) => n.id === "hero.title")!.value).toBe("Corte clássico");
  });
  it("D) nome muda identidade", () => {
    const { m, state } = run(base(), 'Mude o nome para "Barbearia Prime".');
    expect(m.intent).toBe("MUTATE_BRAND_NAME");
    expect(state.user_explicit_overrides.brand_name).toBe("Barbearia Prime");
    expect(state.tree[0]!.nodes.find((n) => n.id === "hero.brand")!.value).toBe("Barbearia Prime");
  });
  it("E) adiciona depoimentos antes do contato", () => {
    const { m, state } = run(base(), "Adicione depoimentos.");
    expect(m.intent).toBe("APPEND_SECTION");
    expect(state.tree.map((s) => s.id)).toEqual(["hero", "about", "testimonials", "contact"]);
  });
  it("F) A+B+C+D+E + gere novamente preserva decisões", () => {
    let s = base();
    for (const p of ['Mude o título para "Nova Era".', "Mude o site para verde.", "Troque a imagem do hero.", 'Mude o nome para "Barbearia Prime".', "Adicione depoimentos."]) s = run(s, p).state;
    const media = s.tree[0]!.nodes.find((n) => n.id === "hero.media")!.value;
    const color = s.user_explicit_overrides.primary_color;
    const { m, state } = run(s, "Gere novamente.");
    expect(m.intent).toBe("GLOBAL_REGENERATION");
    const n = (id: string) => state.tree[0]!.nodes.find((x) => x.id === id)!.value;
    expect(n("hero.title")).toBe("Nova Era");
    expect(n("hero.media")).toBe(media);
    expect(n("hero.brand")).toBe("Barbearia Prime");
    expect(state.user_explicit_overrides.primary_color).toBe(color);
    expect(state.tree.map((x) => x.id)).toContain("testimonials");
  });
  it("Regression Guard detecta alteração fora do alvo", () => {
    const a = base(); const b = base();
    b.tree[1]!.nodes[0]!.value = "X";
    b.tree[0]!.nodes[1]!.value = "Novo";
    expect(regressionGuard(a, b, { intent: "MUTATE_NODE_TEXT", target: "hero.title", operation: "set_text" })).toEqual(["about.title"]);
  });
});
