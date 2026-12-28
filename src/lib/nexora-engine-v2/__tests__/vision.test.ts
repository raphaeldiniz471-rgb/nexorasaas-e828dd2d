import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import jpeg from "jpeg-js";
import { analyzeLayoutImage, decodeImage } from "../vision";
import { runEngineV2 } from "../index";

const W = 400, H = 800;
/** Monta imagem sintética: faixa escura no topo, menu branco, abertura com "foto" (ruído) e corpo claro. */
function synth(kind: "full" | "split-left" | "plain"): Uint8Array {
  const data = Buffer.alloc(W * H * 4);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let c = [250, 250, 250];
    if (y < 40) c = [15, 42, 68];
    else if (y < 100) c = [255, 255, 255];
    else if (y < 500) {
      const photo = kind === "full" || (kind === "split-left" && x < W / 2);
      if (photo) { const v = rnd() * 160; c = [v, v * 0.9, v * 0.8]; }
      if (kind === "full" && y > 280 && y < 300 && x > 150 && x < 250) c = [255, 255, 255];
      if (kind !== "plain" && y > 420 && y < 460 && x > 160 && x < 240) c = [40, 170, 60];
    }
    data.set([c[0], c[1], c[2], 255], (y * W + x) * 4);
  }
  return new Uint8Array(jpeg.encode({ data, width: W, height: H }, 92).data);
}

const PROMPT = `Site para o escritório Contabilidade Demonstração.
Título: "SOLUÇÕES CONTÁBEIS DO TAMANHO DA SUA EMPRESA"
Serviços: Abertura de empresa, Imposto de renda, Folha de pagamento.
Endereço: Rua das Flores, 100, Centro, São Paulo - SP
E-mail: contato@demo.com.br
WhatsApp (11) 99999-9999`;

describe("Leitor visual V2", () => {
  it("rejeita bytes inválidos sem lançar", () => {
    expect(analyzeLayoutImage(new Uint8Array([1, 2, 3]))).toBeNull();
    expect(decodeImage(new Uint8Array(10))).toBeNull();
  });
  it("detecta faixa superior + abertura com foto de fundo total", () => {
    const bp = analyzeLayoutImage(synth("full"))!;
    expect(bp.topbar.present).toBe(true);
    expect(bp.hero.kind).toBe("full-bleed");
    expect(bp.hero.align).toBe("center");
  });
  it("detecta abertura dividida com foto à esquerda", () => {
    const bp = analyzeLayoutImage(synth("split-left"))!;
    expect(bp.hero.kind).toBe("split");
    expect(bp.hero.mediaSide).toBe("left");
  });
  it("extrai a cor de destaque verde dos botões", () => {
    const bp = analyzeLayoutImage(synth("full"))!;
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(bp.palette.accent.slice(i, i + 2), 16));
    expect(g).toBeGreaterThan(r + 60);
    expect(g).toBeGreaterThan(b + 60);
  });
  it("lê a imagem real de referência (contabilidade)", () => {
    const bytes = new Uint8Array(readFileSync(join(__dirname, "fixtures/contab.jpg")));
    const bp = analyzeLayoutImage(bytes)!;
    console.log("[blueprint real]", JSON.stringify(bp));
    expect(bp).not.toBeNull();
    expect(bp.hero.kind).toBe("full-bleed");
  });
  it("motor aplica o blueprint: cores, abertura e faixa", () => {
    const r = runEngineV2({ prompt: PROMPT, images: ["https://example.com/a.jpg"], referenceImage: synth("full") });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.stages).toContain("vision");
    const saved = JSON.parse(r.html.match(/id="nx-data">([\s\S]*?)<\/script>/)?.[1] ?? "{}");
    expect(saved.site.accent).toBe(analyzeLayoutImage(synth("full"))?.palette.accent);
    expect(saved.o.design.palette).toEqual({ bg: analyzeLayoutImage(synth("full"))?.palette.bg, fg: analyzeLayoutImage(synth("full"))?.palette.fg });
    expect(r.stages).toContain("site:free");
  });
  it("motor monta abertura dividida quando a referência é dividida", () => {
    const r = runEngineV2({ prompt: PROMPT, images: ["https://example.com/a.jpg"], referenceImage: synth("split-left") });
    expect(r.ok).toBe(true);
    if (r.ok) expect(JSON.parse(r.html.match(/id="nx-data">([\s\S]*?)<\/script>/)?.[1] ?? "{}").site.hero).toBe("split");
  });
});
