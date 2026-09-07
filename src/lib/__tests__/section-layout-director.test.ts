import { describe, it, expect } from "vitest";
import { LayoutRhythm, LAYOUT_FAMILY } from "@/lib/website-section-layouts.server";
import { buildSectionHtml, type SiteContext } from "@/lib/website-semantic-fallback.server";

function ctxFor(brand: string, niche = "barbearia"): SiteContext {
  return {
    brand,
    niche,
    businessType: niche,
    pageType: "home",
    images: [],
    palette: { bg: "#111", surface: "#181818", text: "#fff", muted: "#aaa", accent: "#c9a227", accent2: "#8b6f1f" },
    font: "Inter",
    rhythm: new LayoutRhythm(`${brand}|${niche}`),
  };
}

describe("Section Layout Director", () => {
  it("é determinístico: mesmo projeto gera a mesma geometria", () => {
    const a = buildSectionHtml("services", ctxFor("Studio Alfa"), 2);
    const b = buildSectionHtml("services", ctxFor("Studio Alfa"), 2);
    expect(a).toBe(b);
  });

  it("projetos diferentes do mesmo nicho não convergem para o mesmo layout", () => {
    const brands = ["Studio Alfa", "Barbearia Beta", "Casa Gama", "Corte Delta", "Navalha Epsilon"];
    const geometries = new Set(
      brands.map((b) => {
        const html = buildSectionHtml("services", ctxFor(b), 2);
        return /nx-list|nx-erows|nx-bento|nx-cards/.exec(html)?.[0] ?? "";
      }),
    );
    expect(geometries.size).toBeGreaterThan(1);
  });

  it("ritmo vertical: seções consecutivas nunca repetem a família de layout", () => {
    const rhythm = new LayoutRhythm("seed-ritmo");
    const kinds = ["services", "benefits", "process", "pricing", "team", "contact"];
    let prev: string | null = null;
    kinds.forEach((k, i) => {
      const family = LAYOUT_FAMILY[rhythm.pick(k, i)];
      expect(family).not.toBe(prev);
      prev = family;
    });
  });
});
