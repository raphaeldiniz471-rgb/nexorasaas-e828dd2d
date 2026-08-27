import { describe, expect, it } from "vitest";
import { applyOps, planDeterministic } from "./site-chat-edit.server";

const HTML = `<html><head><title>Café Aurora</title></head><body><header><h1>Café Aurora</h1></header><section><p>Bem-vindo ao Café Aurora.</p><img src="https://x/a.jpg" alt="loja" /></section><footer><p>Café Aurora © 2026</p></footer></body></html>`;

describe("editor por chat — edição completa", () => {
  it("renomeia o projeto/marca no site", () => {
    const ops = planDeterministic('mude o nome do site para "Aurora Coffee House"', HTML, { name: "Café Aurora" });
    expect(ops?.[0]?.op).toBe("rename_brand");
    const out = applyOps(HTML, ops!, { name: "Café Aurora" });
    expect(out.applied).toBe(1);
    expect(out.html).toContain("Aurora Coffee House");
    expect(out.html).not.toContain(">Café Aurora<");
  });

  it("adiciona um parágrafo novo", () => {
    const ops = planDeterministic('adicione um parágrafo com o texto "Servimos café especial desde 2019"', HTML);
    expect(ops?.[0]?.op).toBe("add_text");
    const out = applyOps(HTML, ops!);
    expect(out.applied).toBe(1);
    expect(out.html).toContain("Servimos café especial desde 2019");
  });

  it("adiciona um botão com link", () => {
    const ops = planDeterministic('adicione um botão "Reservar mesa" com link https://wa.me/5521999999999', HTML);
    const out = applyOps(HTML, ops!);
    expect(out.html).toContain("Reservar mesa");
    expect(out.html).toContain("wa.me/5521999999999");
  });

  it("adiciona uma imagem do banco nativo", () => {
    const ops = planDeterministic("adicione uma foto no final da página", HTML);
    expect(ops?.some((o) => o.op === "add_image")).toBe(true);
    const out = applyOps(HTML, ops!, { images: ["https://cdn/nova.jpg"] });
    expect(out.applied).toBeGreaterThan(0);
    expect(out.html).toContain("https://cdn/nova.jpg");
  });

  it("continua trocando imagens existentes", () => {
    const ops = planDeterministic("troque a imagem do site", HTML);
    expect(ops?.some((o) => o.op === "replace_image")).toBe(true);
    const out = applyOps(HTML, ops!, { images: ["https://cdn/outra.jpg"] });
    expect(out.html).toContain("https://cdn/outra.jpg");
  });
});
