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

describe("intenção dos anexos", () => {
  it("usa a imagem como fundo do hero", async () => {
    const { applyUserAssetsToHtml, detectUserAssetRole } = await import("../user-assets");
    expect(detectUserAssetRole("usa essa imagem como fundo")).toBe("background");
    const html = applyUserAssetsToHtml(
      "<html><head></head><body><main><section><h1>Oi</h1></section></main></body></html>",
      "usa essa imagem como fundo",
      ["https://cdn.test/bg.jpg"],
    );
    expect(html).toContain("nexora-user-background");
    expect(html).toContain("https://cdn.test/bg.jpg");
  });

  it("substitui o fundo anterior quando um novo anexo é enviado", async () => {
    const { applyUserAssetsToHtml } = await import("../user-assets");
    const first = applyUserAssetsToHtml(
      "<html><head></head><body><main><section><h1>Oi</h1></section></main></body></html>",
      "use a imagem anexada como fundo",
      ["https://cdn.test/antigo.jpg"],
    );
    const second = applyUserAssetsToHtml(first, "troque o fundo pela imagem anexada", ["https://cdn.test/novo.jpg"]);
    expect(second).toContain("https://cdn.test/novo.jpg");
    expect(second).not.toContain("https://cdn.test/antigo.jpg");
    expect(second.match(/id="nexora-user-background"/g)).toHaveLength(1);
  });

  it("usa os anexos como as imagens do site", async () => {
    const { applyUserAssetsToHtml } = await import("../user-assets");
    const html = applyUserAssetsToHtml(
      '<main><img src="https://banco/a.jpg"><img src="https://banco/b.jpg"></main>',
      "use essas imagens como as imagens que ficarão no site",
      ["https://cdn.test/1.jpg", "https://cdn.test/2.jpg"],
    );
    expect(html).toContain("cdn.test/1.jpg");
    expect(html).toContain("cdn.test/2.jpg");
    expect(html).not.toContain("banco/a.jpg");
  });
});

describe("frase do prompt nunca vira nome", () => {
  it("rejeita o prompt inteiro como marca", async () => {
    const { looksLikePromptSentence } = await import("../prompt-segmentation");
    const { isGenericBrand, resolveBrandName } = await import("../site-brand-engine.server");
    const frase = "corte dos crias usa a imagem anexada com";
    expect(looksLikePromptSentence(frase)).toBe(true);
    expect(isGenericBrand(frase)).toBe(true);
    const brand = resolveBrandName(frase, "barbearia", "seed");
    expect(brand).not.toContain("imagem");
    expect(brand.length).toBeLessThan(40);
  });

  it("aceita nome real curto", async () => {
    const { isGenericBrand } = await import("../site-brand-engine.server");
    expect(isGenericBrand("Barbearia Bella Vista")).toBe(false);
  });

  it("entende as frases reais do usuário", async () => {
    const { detectUserAssetRole } = await import("../user-assets");
    expect(detectUserAssetRole("usa a imagem anexada como fundo")).toBe("background");
    expect(detectUserAssetRole("use essa imagem como as imagens que ficarão no site")).toBe("all-images");
  });
});

describe("nome declarado pelo usuário", () => {
  it("captura variações de declaração de nome", async () => {
    const { extractExplicitBrandName } = await import("../prompt-segmentation");
    expect(extractExplicitBrandName("site de barbearia, deve se chamar Corte Nobre")).toBe("Corte Nobre");
    expect(extractExplicitBrandName("o nome do site é Aurora Beleza com agendamento")).toBe("Aurora Beleza");
    expect(extractExplicitBrandName('quero um app chamado "Task Flow"')).toBe("Task Flow");
    expect(extractExplicitBrandName("crie um site de pizzaria")).toBeNull();
  });

  it("extractBrandName usa o nome declarado", () => {
    expect(extractBrandName("site de barbearia moderno, vai se chamar Lâmina de Ouro")).toMatch(/Lâmina de Ouro/i);
  });
});
