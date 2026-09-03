import { describe, expect, it } from "vitest";
import { segmentProjectPrompt, identitySegment, looksLikeRequirement } from "../prompt-segmentation";
import { extractBrandName } from "../architecture-resolver.server";
import { extractUserAssetUrls, formatUserAssetsBlock } from "../user-assets";

describe("prompt segmentation", () => {
  it("separa identidade de exigências em prompt corrido", () => {
    const seg = segmentProjectPrompt("Barbearia Bella Vista com agendamento online e loja de produtos");
    expect(seg.identity).toContain("Barbearia Bella Vista");
    expect(seg.requirements.join(" ")).toMatch(/agendamento/);
  });

  it("não transforma exigência em nome", () => {
    expect(extractBrandName("quero um site de barbearia moderno com agendamento")).toBeNull();
    expect(looksLikeRequirement("site moderno")).toBe(true);
  });

  it("respeita nome explícito entre aspas mesmo depois das exigências", () => {
    expect(extractBrandName('site com agendamento chamado "Studio Aurora"')).toMatch(/Studio Aurora/i);
  });

  it("identidade nunca inclui o bloco de exigências", () => {
    expect(identitySegment("Clínica Vida. Precisa de blog e contato")).toBe("Clínica Vida");
  });
});

describe("anexos do usuário", () => {
  it("propaga URLs anexadas pelo prompt", () => {
    const block = formatUserAssetsBlock(["https://cdn.test/a.png", "https://cdn.test/b.jpg"]);
    const urls = extractUserAssetUrls(`Site de barbearia${block}`);
    expect(urls).toEqual(["https://cdn.test/a.png", "https://cdn.test/b.jpg"]);
  });
});
