import { describe, it, expect } from "vitest";
import { tabPhotoSubjects } from "../prompt-tabs";
describe("tabPhotoSubjects", () => {
  it("separa serviços com preço e equipe, limitado a 8", () => {
    const p = "Aba Serviços\n- Corte Degradê - R$ 65,00\n- Barba Terapia - R$ 45,00\nAba Barbeiros\n- Marcos\n- Lucas\n- Pedro\n- João";
    const s = tabPhotoSubjects(p, 8);
    expect(s.items).toEqual(["Corte Degradê", "Barba Terapia"]);
    expect(s.team).toEqual(["Marcos", "Lucas", "Pedro"]);
  });
});
