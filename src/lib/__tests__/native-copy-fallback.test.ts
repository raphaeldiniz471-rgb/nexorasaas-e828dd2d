import { describe, it, expect } from "vitest";
import { buildSemanticSiteHtml, buildSectionHtml } from "../website-semantic-fallback.server";

const ctx = {
  brand: "Casa do Sabor",
  niche: "padaria",
  businessType: "padaria",
  pageType: "home",
  images: [],
  palette: { bg: "#fff", surface: "#f5f5f5", text: "#111", muted: "#555", accent: "#c00", accent2: "#900" },
  font: "Inter",
  sectionCopy: {
    services: { title: "Serviços", lead: "Conheça os pães artesanais da Casa do Sabor.", closing: "Fale pelo WhatsApp para confirmar." },
  },
} as unknown as Parameters<typeof buildSectionHtml>[1];

describe("copy nativa nas seções", () => {
  it("insere abertura e fechamento escritos pelo motor nativo", () => {
    const html = buildSectionHtml("services", ctx, 1);
    expect(html).toContain("Conheça os pães artesanais da Casa do Sabor.");
    expect(html).toContain("Fale pelo WhatsApp para confirmar.");
  });

  it("não duplica a copy quando renderiza de novo", () => {
    const html = buildSectionHtml("services", ctx, 1);
    const count = html.split("Conheça os pães artesanais").length - 1;
    expect(count).toBe(1);
  });

  it("funciona sem copy nativa disponível", () => {
    const html = buildSectionHtml("benefits", ctx, 2);
    expect(html).toContain('data-section="benefits"');
  });

  it("não duplica serviços e valores em duas áreas extensas", () => {
    const html = buildSemanticSiteHtml({
      ...ctx,
      sectionItems: {
        services: [
          { h: "Corte", p: "Corte com acabamento.", price: "R$ 40" },
          { h: "Barba", p: "Barba alinhada.", price: "R$ 35" },
          { h: "Sobrancelha", p: "Acabamento discreto.", price: "R$ 20" },
        ],
      },
      plannedSections: ["hero", "services", "pricing", "faq", "contact"],
    });

    expect((html.match(/id="servicos"/g) ?? []).length).toBe(1);
    expect(html).not.toContain('data-section="pricing"');
    expect(html).toContain("R$ 40");
  });
});
