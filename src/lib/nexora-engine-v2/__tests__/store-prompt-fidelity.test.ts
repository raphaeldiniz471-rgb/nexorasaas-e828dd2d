import { describe, it, expect } from "vitest";
import { runEngineV2 } from "../index";
import { appAccent, appButtonLabels, pickListItems } from "../apps";

const JL = "Cria uma loja de roupa chamada Jl moda, ela deve ter botão de compra na cor preta, use a imagem anexada no banner e use nele o slogan Jl modas mais que roupas e uma tendência e tbm cria as roupas nas faixa dos 200 reais roupa 1: 200 roupa 2: 190 roupa 3: 150";
const data = (h: string) => JSON.parse(h.match(/id="nx-data">(.*?)<\/script>/)![1]);

describe("fidelidade do prompt da loja", () => {
  it("botão preto pedido vira preto com texto branco", () => {
    expect(appAccent(JL)).toMatchObject({ base: "#0a0b0e", ink: "#ffffff" });
  });
  it("cor hex junto do botão é respeitada", () => {
    expect(appAccent("loja com botão #ff5500").base).toBe("#ff5500");
  });
  it("casaco preto sem citar botão não rouba a cor azul pedida", () => {
    expect(appAccent("loja de casaco preto com tema azul").base).toBe("#3b82f6");
  });
  it("nome do botão escrito pelo dono", () => {
    expect(appButtonLabels('loja com botão de compra com o nome "Eu quero"').buy).toBe("Eu quero");
  });
  it("roupa 1: 200 em linha corrida vira 3 produtos com preço", () => {
    expect(pickListItems(JL).map((x) => x.price)).toEqual(["R$ 200,00", "R$ 190,00", "R$ 150,00"]);
  });
  it("nome com minúscula e slogan sem aspas não engolem o prompt", () => {
    const d = data((runEngineV2({ prompt: JL }) as { html: string }).html);
    expect(d.brand).toBe("JL Moda");
    expect(d.lead).toBe("Jl modas mais que roupas e uma tendência");
  });
});
