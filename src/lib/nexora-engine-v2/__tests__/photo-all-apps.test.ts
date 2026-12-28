import { describe, it, expect } from "vitest";
import { tabPhotoSubjects } from "../prompt-tabs";
describe("fotos nos cards para qualquer app", () => {
  it("app sem a palavra Aba ainda pede foto de cada serviço com preço", () => {
    const s = tabPhotoSubjects("Crie um aplicativo para a Barbearia Don.\nCorte Degradê - R$ 65,00\nBarba Terapia - R$ 45,00");
    expect(s.items).toEqual(["Corte Degradê", "Barba Terapia"]);
  });
  it("app com abas escritas continua igual", () => {
    const s = tabPhotoSubjects("Aplicativo da Barbearia Don.\nAba Serviços:\nCorte - R$ 50\nAba Barbeiros:\nJoão");
    expect(s.items).toEqual(["Corte"]);
    expect(s.team).toEqual(["João"]);
  });
});
