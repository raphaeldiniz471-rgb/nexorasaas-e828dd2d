// Suíte de regressão integral do AI Builder: identidade, cores, contraste, zigzag, diversidade,
// isolamento do nicho, edição cirúrgica, persistência e regeneração — sobre o Site State único.
import { describe, expect, it } from "vitest";
import { applyPromptToState, emptySiteState, normalizeSiteState, resolveSitePalette, type SiteState } from "../index";
import { auditPaletteContrast, buildSemanticPalette, contrastRatio, hexToOklch } from "../palette";
import { assignSplitOrientation, auditLayoutHtml } from "../layout";
import { applyMutation, classifyMutation, regressionGuard } from "../mutations";
import { applyResponsiveComposition } from "../../site-responsive-composition";

const hue = (s: SiteState) => hexToOklch(resolveSitePalette(s).palette.primary).h;
const isBlue = (h: number) => h > 220 && h < 280;
const isGreen = (h: number) => h > 120 && h < 175;

function seeded(): SiteState {
  const s = applyPromptToState(emptySiteState(), "Crie um site para a barbearia Navalha do Zé.");
  s.tree = [
    { id: "hero", type: "hero", order: 0, nodes: [
      { id: "hero.brand", kind: "text", value: "Navalha do Zé" },
      { id: "hero.title", kind: "text", value: "Corte clássico" },
      { id: "hero.subtitle", kind: "text", value: "Tradição" },
      { id: "hero.media", kind: "media", value: "img1.jpg" },
    ] },
    { id: "about", type: "about", order: 1, nodes: [{ id: "about.title", kind: "text", value: "Sobre" }] },
    { id: "contact", type: "contact", order: 2, nodes: [] },
  ];
  return s;
}
const regen = (st: SiteState) => ({ ...st, tree: st.tree.map((x) => ({ ...x, nodes: x.nodes.map((n) => ({ ...n, value: "IA:" + n.value })) })) });
const step = (s: SiteState, p: string) => {
  const m = classifyMutation(p);
  expect(m, p).not.toBeNull();
  const out = applyMutation(s, m!, regen).state;
  if (m!.intent !== "GLOBAL_REGENERATION") expect(regressionGuard(s, out, m!), p).toEqual([]);
  return out;
};

describe("identidade", () => {
  it("Navalha do Zé permanece em criação, edição e regeneração", () => {
    let s = seeded();
    expect(s.user_explicit_overrides.brand_name).toBe("Navalha do Zé");
    s = step(s, 'Mude o título para "Nova Era".');
    s = step(s, "Mude o site para azul.");
    s = step(s, "Gere novamente.");
    expect(s.user_explicit_overrides.brand_name).toBe("Navalha do Zé");
    expect(s.tree[0]!.nodes.find((n) => n.id === "hero.brand")!.value).toBe("Navalha do Zé");
  });
});

describe("cores e contraste", () => {
  it("azul → verde troca só tokens", () => {
    let s = applyPromptToState(seeded(), "Quero um site azul.");
    expect(isBlue(hue(s))).toBe(true);
    const tree = JSON.stringify(s.tree);
    s = step(s, "Mude para verde.");
    expect(isGreen(hue(s))).toBe(true);
    expect(JSON.stringify(s.tree)).toBe(tree);
    s = step(s, "Gere novamente.");
    expect(isGreen(hue(s))).toBe(true);
  });
  it("todos os pares semânticos passam WCAG em vários matizes e modos", () => {
    for (const c of ["#2563EB", "#16A34A", "#DC2626", "#EAB308", "#9333EA", "#F97316", "#0EA5E9", "#111827", "#F9FAFB"])
      for (const mode of ["light", "dark"] as const) {
        const p = buildSemanticPalette(c, mode);
        expect(auditPaletteContrast(p), `${c} ${mode}`).toEqual([]);
        expect(contrastRatio(p.text, p.bg)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(p.text, p.surface)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(p.textMuted, p.bg)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(p.primaryForeground, p.primary)).toBeGreaterThanOrEqual(4.5);
      }
  });
});

describe("isolamento do nicho", () => {
  it("nicho não sobrescreve cor, tema ou nome explícitos", () => {
    const s = applyPromptToState(emptySiteState(), 'Site para restaurante "Casa Verde", na cor azul, tema escuro.');
    const r = resolveSitePalette(s, { niche: { primary_color: "#DC2626", theme_mode: "light" } });
    expect(r.source).toBe("user");
    expect(isBlue(hexToOklch(r.palette.primary).h)).toBe(true);
    expect(r.palette.mode).toBe("dark");
  });
});

describe("zigzag e layout", () => {
  const split = (k: string) => `<section data-section="${k}" class="nx-block nx-split"><div class="nx-wrap nx-grid2"><div class="nx-col"><h2>${k}</h2><p>t</p></div><figure class="nx-figure"><img src="/a.jpg" alt=""></figure></div></section>`;
  const plain = (k: string) => `<section data-section="${k}" data-nx-section-kind="${k}"><div class="nx-wrap"><h2>${k}</h2></div></section>`;
  it("10 splits intercalados alternam só entre splits, idempotente e sem rtl", () => {
    const parts: string[] = [`<section data-section="hero"><div class="nx-wrap"><h1>M</h1></div></section>`];
    for (let i = 0; i < 10; i++) { parts.push(split("s" + i)); if (i % 3 === 1) parts.push(plain("p" + i)); }
    const out = applyResponsiveComposition(`<html><head></head><body><main>${parts.join("")}</main></body></html>`);
    const o = [...out.matchAll(/data-nx-split="(normal|reversed)"/g)].map((m) => m[1]);
    expect(o).toHaveLength(10);
    o.forEach((v, i) => expect(v).toBe(i % 2 ? "reversed" : "normal"));
    expect(auditLayoutHtml(out).issues).toEqual([]);
    expect(applyResponsiveComposition(out)).toBe(out);
  });
  it("diversidade de nichos: mesma regra estrutural", () => {
    for (const n of ["barbearia", "salão", "restaurante", "SaaS", "agência", "portfólio", "loja", "clínica", "advocacia", "oficina automotiva"]) {
      const flags = Array.from({ length: 7 }, (_, i) => ({ split: i % 2 === 0 || n.length % (i + 2) === 0 }));
      const or = assignSplitOrientation(flags).filter(Boolean);
      or.forEach((v, i) => expect(v, n).toBe(i % 2 ? "reversed" : "normal"));
    }
  });
});

describe("edição cirúrgica + persistência", () => {
  it("sequência completa preserva tudo e sobrevive a salvar/recarregar", () => {
    let s = seeded();
    for (const p of [
      'Mude o título para "Nova Era".', 'Mude a descrição para "Desde 1990".', "Troque a imagem do hero.",
      "Mude o site para verde.", 'Mude o nome para "Barbearia Prime".', "Adicione depoimentos.",
    ]) s = step(s, p);
    const media = s.tree[0]!.nodes.find((n) => n.id === "hero.media")!.value;
    s = normalizeSiteState(JSON.parse(JSON.stringify(s))); // salvar → carregar
    s = step(s, "Gere novamente.");
    s = normalizeSiteState(JSON.parse(JSON.stringify(s)));
    const node = (id: string) => s.tree[0]!.nodes.find((n) => n.id === id)!.value;
    expect(node("hero.title")).toBe("Nova Era");
    expect(node("hero.brand")).toBe("Barbearia Prime");
    expect(node("hero.media")).toBe(media);
    expect(s.user_explicit_overrides.brand_name).toBe("Barbearia Prime");
    expect(isGreen(hue(s))).toBe(true);
    expect(s.tree.map((x) => x.id)).toContain("testimonials");
  });
});
