import { describe, expect, it } from "vitest";
import { detectColorIntent } from "../../color-intent";
import { applyCanonicalPalette, auditPaletteContrast, auditPaletteHtml, buildSemanticPalette, hexToOklch, resolveProjectPalette } from "../palette";
import { applyPromptToState, emptySiteState, resolveSitePalette } from "../index";
import { applyOps, detectThemeEdit, planDeterministic } from "../../site-chat-edit.server";

const HTML = `<html><head><style>:root{--bg:#000}</style></head><body><section class="hero"><h1>Navalha do Zé</h1><p>Texto</p></section></body></html>`;
const hue = (hex: string) => hexToOklch(hex).h;

describe("Design System — paleta canônica", () => {
  for (const [prompt, h] of [["site azul", 260], ["site verde", 145], ["site vermelho", 27], ["site roxo", 295]] as const) {
    it(`${prompt}: identidade completa, clara, legível`, () => {
      const i = detectColorIntent(prompt)!;
      expect(i.mood).toBe("light");
      const p = buildSemanticPalette(i.primary, i.mood);
      expect(Math.abs(hue(p.primary) - h)).toBeLessThan(25);
      expect(auditPaletteContrast(p)).toEqual([]);
      // fundo/superfície tingidos pela mesma matiz (não neutros aleatórios)
      expect(Math.abs(hue(p.surface) - hue(p.primary))).toBeLessThan(20);
    });
  }
  it("azul escuro = tom, não dark mode", () => {
    const i = detectColorIntent("quero um site azul escuro")!;
    expect(i.mood).toBe("light");
    expect(hexToOklch(i.primary).l).toBeLessThan(hexToOklch("#2563EB").l);
  });
  it("azul escuro com fundo preto respeita fundo", () => {
    const i = detectColorIntent("site azul escuro com fundo preto")!;
    expect(i.mood).toBe("dark");
    const p = buildSemanticPalette(i.primary, i.mood, { background: i.background });
    expect(p.bg).toBe("#000000");
    expect(auditPaletteContrast(p)).toEqual([]);
  });
  it("branco minimalista: claro e neutro", () => {
    const i = detectColorIntent("site branco minimalista")!;
    const p = buildSemanticPalette(i.primary, i.mood, { minimal: i.minimal });
    expect(p.mode).toBe("light");
    expect(hexToOklch(p.bg).l).toBeGreaterThan(0.95);
    expect(auditPaletteContrast(p)).toEqual([]);
  });
  it("cor do usuário vence o nicho", () => {
    const r = resolveProjectPalette({ userOverrides: { primary_color: "#2563EB" }, nicheFallback: { primary_color: "#C9A44A", theme_mode: "dark" } });
    expect(r.source).toBe("user");
    expect(r.palette.mode).toBe("dark"); // modo do nicho só quando o usuário não definiu
  });
  it("renderer: um bloco, sem !important, sem regra global de texto", () => {
    const p = buildSemanticPalette("#2563EB", "light");
    let html = applyCanonicalPalette(HTML.replace("</head>", "<style>body, h1, h2, h3, p, a, li, span{color:#2563EB !important;}</style></head>"), p);
    html = applyCanonicalPalette(html, p);
    expect(auditPaletteHtml(html, p)).toEqual([]);
  });
});

describe("Fluxo de estado: azul → verde → seção → regenerar", () => {
  it("persiste a identidade", () => {
    let st = applyPromptToState(emptySiteState(), "crie um site azul para a barbearia Navalha do Zé");
    expect(hue(resolveSitePalette(st).palette.primary)).toBeGreaterThan(230);
    const op = detectThemeEdit("mude o site para verde")!;
    expect(op.op).toBe("set_palette");
    const out = applyOps(applyCanonicalPalette(HTML, resolveSitePalette(st).palette), [op], { paletteLayer: { primary_color: "#2563EB" } });
    expect(out.html).toContain("Navalha do Zé");
    expect(out.html).not.toMatch(/span\{color/);
    st = applyPromptToState(st, "mude o site para verde");
    st = applyPromptToState(st, "adicione uma seção de depoimentos");
    st = applyPromptToState(st, "gere novamente");
    const p = resolveSitePalette(st, { niche: { primary_color: "#C9A44A", theme_mode: "dark" } }).palette;
    expect(Math.abs(hue(p.primary) - 145)).toBeLessThan(25);
  });
  it("cor global nunca vira cor de texto", () => {
    const ops = planDeterministic("deixe o site azul", HTML)!;
    expect(ops.some((o) => o.op === "set_palette")).toBe(true);
    expect(ops.some((o) => o.op === "add_css")).toBe(false);
  });
  it("fundo preto vira tema escuro", () => {
    const op = detectThemeEdit("coloque o fundo preto") as { layer: { theme_mode?: string; background_color?: string } };
    expect(op.layer.theme_mode).toBe("dark");
    expect(op.layer.background_color).toBe("#000000");
  });
});
